import "server-only";
import { sql } from "./db";
import type { BoardItem } from "./queries";

/**
 * Brand, category and product analysis for the dashboard.
 * "Top lists" = every list except new-in (bestsellers, and the featured order for retailers that publish that instead).
 */

const PKR_CASE = sql`CASE s.currency WHEN 'GBP' THEN 372 WHEN 'USD' THEN 281 ELSE 1 END`;

export const slug = (s: string) => encodeURIComponent(s.toLowerCase().replace(/&/g, "and").replace(/\s+/g, "-"));

export type BrandCard = {
  name: string; region: string; products: number; entries_today: number;
  top_garment: string | null; top_garment_share: number | null; top_colour: string | null;
  median_pkr: number | null; on_sale_pct: number | null; days: number;
};

export async function brandCards() {
  return sql<BrandCard[]>`
    WITH latest AS (SELECT max(snapshot_date) AS d FROM snapshots),
    today AS (
      SELECT b.id AS brand_id, s.product_id, s.price, s.sale_price, s.currency
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.snapshot_date = (SELECT d FROM latest) AND s.list_type <> 'new_in'),
    g AS (
      SELECT t.brand_id, pt.tag_value, count(*) AS n,
        row_number() OVER (PARTITION BY t.brand_id ORDER BY count(*) DESC) AS rn
      FROM today t JOIN product_tags pt ON pt.product_id = t.product_id AND pt.tag_type = 'garment' GROUP BY 1, 2),
    c AS (
      SELECT t.brand_id, vt.tag_value, row_number() OVER (PARTITION BY t.brand_id ORDER BY count(*) DESC) AS rn
      FROM today t JOIN v_product_tags vt ON vt.product_id = t.product_id AND vt.tag_type = 'colour' GROUP BY 1, 2)
    SELECT b.name, b.region,
      (SELECT count(*)::int FROM products p WHERE p.brand_id = b.id) AS products,
      (SELECT count(*)::int FROM today t WHERE t.brand_id = b.id) AS entries_today,
      (SELECT tag_value FROM g WHERE g.brand_id = b.id AND rn = 1) AS top_garment,
      (SELECT round(100.0 * g.n / nullif((SELECT count(*) FROM today t WHERE t.brand_id = b.id), 0), 1)::float FROM g WHERE g.brand_id = b.id AND rn = 1) AS top_garment_share,
      (SELECT tag_value FROM c WHERE c.brand_id = b.id AND rn = 1) AS top_colour,
      (SELECT (percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price) * ${PKR_CASE}))::float
         FROM today s WHERE s.brand_id = b.id AND s.price > 0) AS median_pkr,
      (SELECT round(100.0 * count(*) FILTER (WHERE s.sale_price < s.price) / nullif(count(*), 0), 1)::float
         FROM today s WHERE s.brand_id = b.id AND s.price > 0) AS on_sale_pct,
      (SELECT count(DISTINCT s.snapshot_date)::int FROM snapshots s JOIN products p ON p.id = s.product_id WHERE p.brand_id = b.id) AS days
    FROM brands b WHERE b.active ORDER BY b.region DESC, b.name`;
}

export async function brandByName(name: string) {
  const rows = await sql<{ id: number; name: string; region: string }[]>`SELECT id, name, region FROM brands WHERE active`;
  return rows.find((b) => slug(b.name) === slug(decodeURIComponent(name))) ?? null;
}

export type SeriesRow = { d: string; v: string; share: number };

/** Daily share (%) of a brand's top-list entries carrying each of its most common tag values. */
export async function brandTagSeries(brandId: number, tagType: string, top = 5) {
  return sql<SeriesRow[]>`
    WITH base AS (
      SELECT s.snapshot_date AS d, s.product_id FROM snapshots s JOIN products p ON p.id = s.product_id
      WHERE p.brand_id = ${brandId} AND s.list_type <> 'new_in'),
    tot AS (SELECT d, count(*) AS n FROM base GROUP BY d),
    tg AS (
      SELECT base.d, t.tag_value AS v, count(*) AS n FROM base
      JOIN ${tagType === "colour" ? sql`v_product_tags` : sql`product_tags`} t ON t.product_id = base.product_id AND t.tag_type = ${tagType}
      GROUP BY 1, 2),
    topv AS (SELECT v FROM tg GROUP BY v ORDER BY sum(n) DESC LIMIT ${top})
    SELECT tg.d::text AS d, tg.v, round(100.0 * tg.n / tot.n, 1)::float AS share
    FROM tg JOIN tot USING (d) WHERE tg.v IN (SELECT v FROM topv) ORDER BY 1, 2`;
}

/** Today's share vs a week ago for a brand, for one tag type. */
export async function brandTagNow(brandId: number, tagType: string, limit = 8) {
  return sql<{ v: string; now: number; before: number | null }[]>`
    WITH dd AS (
      SELECT max(snapshot_date) AS latest,
        (SELECT max(snapshot_date) FROM snapshots WHERE snapshot_date <= (SELECT max(snapshot_date) FROM snapshots) - 7) AS cmp
      FROM snapshots),
    base AS (
      SELECT s.snapshot_date AS d, s.product_id FROM snapshots s JOIN products p ON p.id = s.product_id
      WHERE p.brand_id = ${brandId} AND s.list_type <> 'new_in' AND s.snapshot_date IN ((SELECT latest FROM dd), (SELECT cmp FROM dd))),
    tot AS (SELECT d, count(*) AS n FROM base GROUP BY d),
    tg AS (
      SELECT base.d, t.tag_value AS v, count(*) AS n FROM base
      JOIN ${tagType === "colour" ? sql`v_product_tags` : sql`product_tags`} t ON t.product_id = base.product_id AND t.tag_type = ${tagType}
      GROUP BY 1, 2)
    SELECT v,
      coalesce(round(100.0 * max(tg.n) FILTER (WHERE tg.d = (SELECT latest FROM dd)) / nullif((SELECT n FROM tot WHERE d = (SELECT latest FROM dd)), 0), 1), 0)::float AS now,
      round(100.0 * max(tg.n) FILTER (WHERE tg.d = (SELECT cmp FROM dd)) / nullif((SELECT n FROM tot WHERE d = (SELECT cmp FROM dd)), 0), 1)::float AS before
    FROM tg GROUP BY v ORDER BY now DESC LIMIT ${limit}`;
}

/** Daily median price in rupees and share of items on sale, for one brand or for one category across brands. */
export async function priceSeries(opts: { brandId?: number; garment?: string }) {
  return sql<{ d: string; median_pkr: number; on_sale: number; n: number }[]>`
    SELECT s.snapshot_date::text AS d,
      round((percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price) * ${PKR_CASE}))::numeric, -1)::float AS median_pkr,
      round(100.0 * count(*) FILTER (WHERE s.sale_price < s.price) / count(*), 1)::float AS on_sale,
      count(*)::int AS n
    FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    ${opts.garment ? sql`JOIN product_tags g ON g.product_id = p.id AND g.tag_type = 'garment' AND g.tag_value = ${opts.garment}` : sql``}
    WHERE s.list_type <> 'new_in' AND s.price > 0
      ${opts.brandId ? sql`AND b.id = ${opts.brandId}` : sql``}
    GROUP BY 1 HAVING count(*) >= 3 ORDER BY 1`;
}

export type CategoryRow = { garment: string; share_now: number; share_before: number | null; brands: number; median_pkr: number | null; items: number };

/** Every garment on today's top lists: share, change on the week, how many retailers carry it, typical price. */
export async function categoryList() {
  return sql<CategoryRow[]>`
    WITH dd AS (
      SELECT max(snapshot_date) AS latest,
        (SELECT max(snapshot_date) FROM snapshots WHERE snapshot_date <= (SELECT max(snapshot_date) FROM snapshots) - 7) AS cmp
      FROM snapshots),
    base AS (
      SELECT s.snapshot_date AS d, s.product_id, p.brand_id, coalesce(s.sale_price, s.price) * ${PKR_CASE} AS pkr
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.list_type <> 'new_in' AND s.snapshot_date IN ((SELECT latest FROM dd), (SELECT cmp FROM dd))),
    tot AS (SELECT d, count(*) AS n FROM base GROUP BY d)
    SELECT g.tag_value AS garment,
      round(100.0 * count(*) FILTER (WHERE base.d = (SELECT latest FROM dd)) / (SELECT n FROM tot WHERE d = (SELECT latest FROM dd)), 1)::float AS share_now,
      round(100.0 * count(*) FILTER (WHERE base.d = (SELECT cmp FROM dd)) / nullif((SELECT n FROM tot WHERE d = (SELECT cmp FROM dd)), 0), 1)::float AS share_before,
      count(DISTINCT base.brand_id) FILTER (WHERE base.d = (SELECT latest FROM dd))::int AS brands,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY base.pkr) FILTER (WHERE base.d = (SELECT latest FROM dd) AND base.pkr > 0))::float AS median_pkr,
      count(*) FILTER (WHERE base.d = (SELECT latest FROM dd))::int AS items
    FROM base JOIN product_tags g ON g.product_id = base.product_id AND g.tag_type = 'garment'
    GROUP BY 1
    HAVING count(*) FILTER (WHERE base.d = (SELECT latest FROM dd)) >= 3
    ORDER BY share_now DESC`;
}

/** For one garment: each retailer's daily share of its own top lists. */
export async function categoryBrandSeries(garment: string) {
  return sql<SeriesRow[]>`
    WITH base AS (
      SELECT s.snapshot_date AS d, s.product_id, b.name AS brand FROM snapshots s
      JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.list_type <> 'new_in'),
    tot AS (SELECT d, brand, count(*) AS n FROM base GROUP BY 1, 2),
    tg AS (
      SELECT base.d, base.brand, count(*) AS n FROM base
      JOIN product_tags g ON g.product_id = base.product_id AND g.tag_type = 'garment' AND g.tag_value = ${garment}
      GROUP BY 1, 2)
    SELECT tot.d::text AS d, tot.brand AS v, round(100.0 * coalesce(tg.n, 0) / tot.n, 1)::float AS share
    FROM tot LEFT JOIN tg USING (d, brand) ORDER BY 1, 2`;
}

/** For one garment, today: how each retailer uses it. */
export async function categoryByBrand(garment: string) {
  return sql<{ brand: string; region: string; items: number; share: number; median_pkr: number | null; top_colour: string | null; best_rank: number | null }[]>`
    WITH latest AS (SELECT max(snapshot_date) AS d FROM snapshots),
    base AS (
      SELECT b.name AS brand, b.region, s.product_id, s.rank, coalesce(s.sale_price, s.price) * ${PKR_CASE} AS pkr
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.snapshot_date = (SELECT d FROM latest) AND s.list_type <> 'new_in'),
    hit AS (SELECT base.* FROM base JOIN product_tags g ON g.product_id = base.product_id AND g.tag_type = 'garment' AND g.tag_value = ${garment})
    SELECT t.brand, t.region,
      (SELECT count(*)::int FROM hit WHERE hit.brand = t.brand) AS items,
      round(100.0 * (SELECT count(*) FROM hit WHERE hit.brand = t.brand) / count(*), 1)::float AS share,
      (SELECT (percentile_cont(0.5) WITHIN GROUP (ORDER BY pkr))::float FROM hit WHERE hit.brand = t.brand AND pkr > 0) AS median_pkr,
      (SELECT vt.tag_value FROM hit JOIN v_product_tags vt ON vt.product_id = hit.product_id AND vt.tag_type = 'colour'
         WHERE hit.brand = t.brand GROUP BY 1 ORDER BY count(*) DESC LIMIT 1) AS top_colour,
      (SELECT min(rank) FROM hit WHERE hit.brand = t.brand) AS best_rank
    FROM base t GROUP BY t.brand, t.region ORDER BY share DESC`;
}

/** Within one garment, the mix of another tag (colour, fit, fabric) over the last 7 collection days. */
export async function categoryMix(garment: string, tagType: string, limit = 8) {
  return sql<{ v: string; share: number; n: number }[]>`
    WITH days AS (SELECT DISTINCT snapshot_date FROM snapshots ORDER BY 1 DESC LIMIT 7),
    hit AS (
      SELECT s.product_id FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      JOIN product_tags g ON g.product_id = p.id AND g.tag_type = 'garment' AND g.tag_value = ${garment}
      WHERE s.list_type <> 'new_in' AND s.snapshot_date IN (SELECT snapshot_date FROM days))
    SELECT t.tag_value AS v, count(*)::int AS n, round(100.0 * count(*) / (SELECT count(*) FROM hit), 1)::float AS share
    FROM hit JOIN ${tagType === "colour" ? sql`v_product_tags` : sql`product_tags`} t ON t.product_id = hit.product_id AND t.tag_type = ${tagType}
    GROUP BY 1 ORDER BY n DESC LIMIT ${limit}`;
}

/** Today's top-list products for a brand and/or a garment. */
export async function topProducts(opts: { brandId?: number; garment?: string; limit?: number }) {
  return sql<BoardItem[]>`
    SELECT DISTINCT ON (s.rank, p.id) p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, NULL::int AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text,
      (SELECT count(DISTINCT x.snapshot_date)::int FROM snapshots x WHERE x.product_id = p.id) AS days_on_list
    FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    ${opts.garment ? sql`JOIN product_tags g ON g.product_id = p.id AND g.tag_type = 'garment' AND g.tag_value = ${opts.garment}` : sql``}
    WHERE s.snapshot_date = (SELECT max(snapshot_date) FROM snapshots) AND s.list_type <> 'new_in'
      ${opts.brandId ? sql`AND b.id = ${opts.brandId}` : sql``}
    ORDER BY s.rank, p.id
    LIMIT ${opts.limit ?? 12}`;
}

/** Pivot SeriesRow[] into chart rows {date, [v]: share}. */
export function pivot(rows: SeriesRow[]) {
  const by = new Map<string, Record<string, string | number>>();
  const keys = new Set<string>();
  for (const r of rows) {
    const label = new Date(r.d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const row = by.get(r.d) ?? { date: label };
    row[r.v] = r.share;
    by.set(r.d, row);
    keys.add(r.v);
  }
  return { data: [...by.values()], series: [...keys] };
}
