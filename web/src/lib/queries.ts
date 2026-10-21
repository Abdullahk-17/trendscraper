import "server-only";
import { sql } from "./db";

export type Gender = "women" | "men";
export type ListType = "bestseller" | "new_in" | "featured";

export type BoardItem = {
  product_id: number;
  brand: string;
  region: string;
  name: string;
  category: string | null;
  color: string | null;
  url: string | null;
  image_url: string | null;
  list_type: ListType;
  gender: Gender;
  rank: number;
  prev_rank: number | null;
  price: number | null;
  sale_price: number | null;
  currency: string | null;
  purchases_shown: number | null;
  sizes_total: number | null;
  sizes_in_stock: number | null;
  first_seen: string;
  days_on_list: number;
};

/** Most recent day with data, and the comparison day (~7 days earlier, or the oldest we have). */
export async function dates() {
  const [row] = await sql<{ latest: string | null; compare: string | null; first: string | null; days: number }[]>`
    WITH d AS (SELECT DISTINCT snapshot_date FROM snapshots)
    SELECT
      (SELECT max(snapshot_date)::text FROM d) AS latest,
      (SELECT max(snapshot_date)::text FROM d
         WHERE snapshot_date <= (SELECT max(snapshot_date) FROM d) - 7) AS compare,
      (SELECT min(snapshot_date)::text FROM d) AS first,
      (SELECT count(*)::int FROM d) AS days`;
  return row;
}

export async function stats() {
  const [row] = await sql<{ products: number; snapshots: number; brands: number; days: number; lists: number }[]>`
    SELECT
      (SELECT count(*)::int FROM products) AS products,
      (SELECT count(*)::int FROM snapshots) AS snapshots,
      (SELECT count(*)::int FROM brands WHERE active) AS brands,
      (SELECT count(DISTINCT snapshot_date)::int FROM snapshots) AS days,
      (SELECT count(DISTINCT (b.id, s.list_type, s.gender))::int
         FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id) AS lists`;
  return row;
}

export async function brands() {
  return sql<{ id: number; name: string; region: string; last_status: string | null; last_run: string | null }[]>`
    SELECT b.id, b.name, b.region,
      (SELECT status FROM scrape_runs r WHERE r.brand_id = b.id ORDER BY started_at DESC LIMIT 1) AS last_status,
      (SELECT started_at::text FROM scrape_runs r WHERE r.brand_id = b.id ORDER BY started_at DESC LIMIT 1) AS last_run
    FROM brands b WHERE b.active ORDER BY b.region DESC, b.name`;
}

/** A ranked list for the latest day, with rank a week earlier for the movement arrow. */
export async function board(opts: { brand?: string; gender?: Gender; listType?: ListType; limit?: number }) {
  const d = await dates();
  if (!d.latest) return [];
  const { brand, gender, listType = "bestseller", limit = 60 } = opts;
  return sql<BoardItem[]>`
    SELECT p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, prev.rank AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text,
      (SELECT count(*)::int FROM snapshots x
         WHERE x.product_id = p.id AND x.list_type = s.list_type AND x.gender = s.gender) AS days_on_list
    FROM snapshots s
    JOIN products p ON p.id = s.product_id
    JOIN brands b ON b.id = p.brand_id
    LEFT JOIN snapshots prev ON prev.product_id = s.product_id AND prev.list_type = s.list_type
      AND prev.gender = s.gender AND prev.snapshot_date = ${d.compare}::date
    WHERE s.snapshot_date = ${d.latest}::date
      AND s.list_type = ${listType}
      ${gender ? sql`AND s.gender = ${gender}` : sql``}
      ${brand ? sql`AND b.name = ${brand}` : sql``}
    ORDER BY ${brand ? sql`s.rank` : sql`s.rank, b.name`}
    LIMIT ${limit}`;
}

/** Today's top few bestsellers for every brand: the landing page strip and the 3D rail. */
export async function topPerBrand(perBrand = 4) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<BoardItem[]>`
    SELECT * FROM (
      SELECT p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
        s.list_type, s.gender, s.rank, NULL::int AS prev_rank, s.price, s.sale_price, s.currency,
        s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text, 0 AS days_on_list,
        row_number() OVER (PARTITION BY b.id ORDER BY
          CASE s.list_type WHEN 'bestseller' THEN 0 WHEN 'featured' THEN 1 ELSE 2 END, s.rank, s.gender) AS rn
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id
      WHERE s.snapshot_date = ${d.latest}::date AND b.active
    ) t WHERE rn <= ${perBrand}
    ORDER BY rn, brand`;
}

/** Biggest climbers on bestseller lists between the comparison day and today. */
export async function rising(limit = 24, gender?: Gender) {
  const d = await dates();
  if (!d.latest || !d.compare) return [];
  return sql<(BoardItem & { climb: number })[]>`
    SELECT p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, prev.rank AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text, 0 AS days_on_list,
      (prev.rank - s.rank) AS climb
    FROM snapshots s
    JOIN snapshots prev ON prev.product_id = s.product_id AND prev.list_type = s.list_type
      AND prev.gender = s.gender AND prev.snapshot_date = ${d.compare}::date
    JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id
    WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller'
      ${gender ? sql`AND s.gender = ${gender}` : sql``}
      AND prev.rank - s.rank > 0
    ORDER BY (prev.rank - s.rank)::float / prev.rank DESC, s.rank
    LIMIT ${limit}`;
}

/** Products that have stayed in a bestseller top 20 on many separate days. */
export async function proven(limit = 24, minDays = 7) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<(BoardItem & { top20_days: number; best_rank: number })[]>`
    WITH t AS (
      SELECT product_id, list_type, gender, count(*)::int AS top20_days, min(rank) AS best_rank
      FROM snapshots WHERE list_type = 'bestseller' AND rank <= 20
      GROUP BY 1,2,3 HAVING count(*) >= ${minDays}
    )
    SELECT p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, NULL::int AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text, t.top20_days AS days_on_list,
      t.top20_days, t.best_rank
    FROM t
    JOIN snapshots s ON s.product_id = t.product_id AND s.list_type = t.list_type AND s.gender = t.gender
      AND s.snapshot_date = ${d.latest}::date
    JOIN products p ON p.id = t.product_id JOIN brands b ON b.id = p.brand_id
    ORDER BY t.top20_days DESC, s.rank
    LIMIT ${limit}`;
}

/** Colour share among today's bestsellers vs the comparison day. */
export async function colorShift(gender?: Gender) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<{ color: string; now: number; before: number | null }[]>`
    WITH cur AS (
      SELECT initcap(CASE WHEN lower(split_part(coalesce(p.color,'Unknown'), ' ', 1)) IN ('light','dark','pale','mid','deep','washed','off')
                     AND split_part(p.color, ' ', 2) <> '' THEN split_part(p.color, ' ', 2)
                   ELSE split_part(coalesce(p.color,'Unknown'), ' ', 1) END) AS color, count(*)::float AS n
      FROM snapshots s JOIN products p ON p.id = s.product_id
      WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller'
        ${gender ? sql`AND s.gender = ${gender}` : sql``}
      GROUP BY 1),
    prv AS (
      SELECT initcap(CASE WHEN lower(split_part(coalesce(p.color,'Unknown'), ' ', 1)) IN ('light','dark','pale','mid','deep','washed','off')
                     AND split_part(p.color, ' ', 2) <> '' THEN split_part(p.color, ' ', 2)
                   ELSE split_part(coalesce(p.color,'Unknown'), ' ', 1) END) AS color, count(*)::float AS n
      FROM snapshots s JOIN products p ON p.id = s.product_id
      WHERE s.snapshot_date = ${d.compare}::date AND s.list_type = 'bestseller'
        ${gender ? sql`AND s.gender = ${gender}` : sql``}
      GROUP BY 1)
    SELECT cur.color,
      round((100 * cur.n / sum(cur.n) OVER ())::numeric, 1)::float AS now,
      round((100 * prv.n / nullif((SELECT sum(n) FROM prv), 0))::numeric, 1)::float AS before
    FROM cur LEFT JOIN prv USING (color)
    WHERE cur.color <> 'Unknown'
    ORDER BY now DESC LIMIT 10`;
}

export async function categoryMix(gender?: Gender) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<{ category: string; n: number }[]>`
    SELECT coalesce(p.category, 'Other') AS category, count(*)::int AS n
    FROM snapshots s JOIN products p ON p.id = s.product_id
    WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller' AND p.category IS NOT NULL
      ${gender ? sql`AND s.gender = ${gender}` : sql``}
    GROUP BY 1 ORDER BY 2 DESC LIMIT 8`;
}

export async function product(id: number) {
  const [p] = await sql<
    { id: number; brand: string; region: string; name: string; category: string | null; color: string | null;
      url: string | null; image_url: string | null; gender: string | null; first_seen: string; last_seen: string }[]
  >`SELECT p.id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url, p.gender,
      p.first_seen::text, p.last_seen::text
    FROM products p JOIN brands b ON b.id = p.brand_id WHERE p.id = ${id}`;
  if (!p) return null;
  const history = await sql<
    { date: string; list_type: string; gender: string; rank: number; price: number | null; sale_price: number | null;
      currency: string | null; purchases_shown: number | null; sizes_total: number | null; sizes_in_stock: number | null }[]
  >`SELECT snapshot_date::text AS date, list_type, gender, rank, price, sale_price, currency,
      purchases_shown, sizes_total, sizes_in_stock
    FROM snapshots WHERE product_id = ${id} ORDER BY snapshot_date`;
  return { ...p, history };
}
