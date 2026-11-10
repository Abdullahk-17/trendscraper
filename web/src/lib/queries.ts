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
         FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active) AS lists`;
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
    JOIN brands b ON b.id = p.brand_id AND b.active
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
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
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
    JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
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
    JOIN products p ON p.id = t.product_id JOIN brands b ON b.id = p.brand_id AND b.active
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
    FROM products p JOIN brands b ON b.id = p.brand_id AND b.active WHERE p.id = ${id}`;
  if (!p) return null;
  const history = await sql<
    { date: string; list_type: string; gender: string; rank: number; price: number | null; sale_price: number | null;
      currency: string | null; purchases_shown: number | null; sizes_total: number | null; sizes_in_stock: number | null }[]
  >`SELECT snapshot_date::text AS date, list_type, gender, rank, price, sale_price, currency,
      purchases_shown, sizes_total, sizes_in_stock
    FROM snapshots WHERE product_id = ${id} ORDER BY snapshot_date`;
  return { ...p, history };
}

// ---------------------------------------------------------------- trend analysis (tags) ----

export type TagTrend = {
  tag_value: string;
  share_now: number;          // % of products on the selected lists today
  share_before: number | null;
  delta: number | null;       // percentage points vs the comparison day
  new_in_share: number | null; // % of new-in products with this tag: what brands are pushing
  uk_share: number | null;
  us_share: number | null;
  n_now: number;
};

/**
 * Share of each tag among bestsellers today vs a week ago, plus how much of new-in carries the tag.
 * Denominators are the full size of every list that day, so a tag missing from a list counts as 0 there.
 */
export async function tagTrends(opts: { tagType: string; gender?: Gender; region?: "UK" | "US"; limit?: number }) {
  const d = await dates();
  if (!d.latest) return [];
  const { tagType, gender, region, limit = 14 } = opts;
  const filt = (alias: string) => sql`
    ${gender ? sql`AND ${sql(alias)}.gender = ${gender}` : sql``}
    ${region ? sql`AND ${sql(alias)}.region = ${region}` : sql``}`;
  return sql<TagTrend[]>`
    WITH tot AS (
      SELECT s.snapshot_date, s.list_type, b.region, count(*)::float AS size
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.snapshot_date IN (${d.latest}::date, ${d.compare ?? d.latest}::date)
        ${gender ? sql`AND s.gender = ${gender}` : sql``}
        ${region ? sql`AND b.region = ${region}` : sql``}
      GROUP BY 1, 2, 3),
    tt AS (
      SELECT snapshot_date, list_type, sum(size) AS size FROM tot GROUP BY 1, 2),
    tr AS (
      SELECT snapshot_date, list_type, region, size FROM tot),
    agg AS (
      SELECT v.snapshot_date, v.list_type, v.region, v.tag_value, sum(v.n)::float AS n
      FROM v_tag_daily v
      WHERE v.tag_type = ${tagType} AND v.snapshot_date IN (${d.latest}::date, ${d.compare ?? d.latest}::date)
        ${filt("v")}
      GROUP BY 1, 2, 3, 4)
    SELECT a.tag_value,
      round((100 * sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'bestseller')
        / nullif((SELECT size FROM tt WHERE snapshot_date = ${d.latest}::date AND list_type = 'bestseller'), 0))::numeric, 1)::float AS share_now,
      ${d.compare
        ? sql`round((100 * coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.compare}::date AND a.list_type = 'bestseller'), 0)
            / nullif((SELECT size FROM tt WHERE snapshot_date = ${d.compare}::date AND list_type = 'bestseller'), 0))::numeric, 1)::float`
        : sql`NULL::float`} AS share_before,
      NULL::float AS delta,
      round((100 * coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'new_in'), 0)
        / nullif((SELECT size FROM tt WHERE snapshot_date = ${d.latest}::date AND list_type = 'new_in'), 0))::numeric, 1)::float AS new_in_share,
      round((100 * coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'bestseller' AND a.region = 'UK'), 0)
        / nullif((SELECT size FROM tr WHERE snapshot_date = ${d.latest}::date AND list_type = 'bestseller' AND region = 'UK'), 0))::numeric, 1)::float AS uk_share,
      round((100 * coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'bestseller' AND a.region = 'US'), 0)
        / nullif((SELECT size FROM tr WHERE snapshot_date = ${d.latest}::date AND list_type = 'bestseller' AND region = 'US'), 0))::numeric, 1)::float AS us_share,
      coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'bestseller'), 0)::int AS n_now
    FROM agg a
    GROUP BY a.tag_value
    HAVING coalesce(sum(a.n) FILTER (WHERE a.snapshot_date = ${d.latest}::date AND a.list_type = 'bestseller'), 0) >= 2
    ORDER BY share_now DESC NULLS LAST
    LIMIT ${limit}`.then((rows) =>
    rows.map((r) => ({ ...r, delta: r.share_before == null || !d.compare ? null : Math.round((r.share_now - r.share_before) * 10) / 10 })),
  );
}

/** Products on today's bestseller lists carrying a given tag (for "show me the brown items"). */
export async function productsWithTag(tagType: string, tagValue: string, gender?: Gender, limit = 18) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<BoardItem[]>`
    SELECT DISTINCT ON (s.rank, p.id) p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, NULL::int AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text, 0 AS days_on_list
    FROM snapshots s
    JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    JOIN v_product_tags t ON t.product_id = p.id AND t.tag_type = ${tagType} AND t.tag_value = ${tagValue}
    WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller'
      ${gender ? sql`AND s.gender = ${gender}` : sql``}
    ORDER BY s.rank, p.id
    LIMIT ${limit}`;
}

// ---------------------------------------------------------------- price intelligence ----

export type PriceRow = { label: string; brand: string; region: string; currency: string; n: number; p25: number; median: number; p75: number; median_pkr: number };

/** Price spread of today's bestsellers by product group and brand, with a rupee median for comparison. */
export async function priceBands(gender?: Gender) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<PriceRow[]>`
    SELECT g.tag_value AS label, b.name AS brand, b.region, s.currency, count(*)::int AS n,
      percentile_cont(0.25) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price))::float AS p25,
      percentile_cont(0.5)  WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price))::float AS median,
      percentile_cont(0.75) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price))::float AS p75,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price))
        * CASE s.currency WHEN 'GBP' THEN 372 WHEN 'USD' THEN 281 ELSE 1 END)::float AS median_pkr
    FROM snapshots s
    JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    JOIN product_tags g ON g.product_id = p.id AND g.tag_type = 'group'
    WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller' AND s.price IS NOT NULL
      ${gender ? sql`AND s.gender = ${gender}` : sql``}
    GROUP BY 1, 2, 3, 4
    HAVING count(*) >= 3
    ORDER BY 1, median_pkr`;
}

/** How much of each brand's bestseller list is on markdown today, and average discount. */
export async function markdowns() {
  const d = await dates();
  if (!d.latest) return [];
  return sql<{ brand: string; region: string; n: number; on_sale: number; pct: number; avg_discount: number | null }[]>`
    SELECT b.name AS brand, b.region, count(*)::int AS n,
      count(*) FILTER (WHERE s.sale_price < s.price)::int AS on_sale,
      round((100.0 * count(*) FILTER (WHERE s.sale_price < s.price) / count(*))::numeric, 1)::float AS pct,
      round((100 * avg(1 - s.sale_price / s.price) FILTER (WHERE s.sale_price < s.price))::numeric, 0)::float AS avg_discount
    FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller' AND s.price > 0
    GROUP BY 1, 2 ORDER BY pct DESC`;
}

/** Today's bestsellers with a colour family, for the colour-sort scene on the landing page. */
export async function colourSortItems(perBrand = 14) {
  const d = await dates();
  if (!d.latest) return [];
  return sql<{ product_id: number; image_url: string | null; color: string | null; category: string | null; colour: string }[]>`
    SELECT product_id, image_url, color, category, colour FROM (
      SELECT p.id AS product_id, p.image_url, p.color, p.category, t.tag_value AS colour,
        row_number() OVER (PARTITION BY b.id ORDER BY s.rank, s.gender) AS rn
      FROM snapshots s
      JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      JOIN v_product_tags t ON t.product_id = p.id AND t.tag_type = 'colour'
      WHERE s.snapshot_date = ${d.latest}::date AND s.list_type = 'bestseller'
    ) x WHERE rn <= ${perBrand}`;
}
