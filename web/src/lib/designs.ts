import "server-only";
import { sql } from "./db";
import type { BoardItem } from "./queries";

/**
 * Design trends: a "design" is a garment plus one style attribute read from the product name,
 * e.g. baggy + jeans, flared + jeans, faux suede + jacket, lace trim + cami.
 * We compare the last 7 collection days with the 7 before, across every retailer, so a local brand can see
 * which designs are spreading abroad before deciding what to sample.
 */

const PKR = sql`CASE s.currency WHEN 'GBP' THEN 372 WHEN 'USD' THEN 281 ELSE 1 END`;
const STYLE_TYPES = ["fit", "fabric", "print", "detail"];
// attributes that describe almost everything and say nothing about the design
const BLAND = ["long sleeve", "short sleeve", "buttoned", "collar", "tie detail", "elasticated", "print", "jersey", "cotton", "zip", "fitted", "mid rise"];

export type DesignKey = { type: string; style: string; garment: string };
export const designSlug = (d: DesignKey) => [d.type, d.style, d.garment].map((x) => encodeURIComponent(x.replace(/\s+/g, "_"))).join("~");
export function parseDesignSlug(s: string): DesignKey | null {
  const parts = decodeURIComponent(s).split("~").map((x) => decodeURIComponent(x).replace(/_/g, " "));
  if (parts.length !== 3 || !STYLE_TYPES.includes(parts[0])) return null;
  return { type: parts[0], style: parts[1], garment: parts[2] };
}
export const designName = (d: { style: string; garment: string }) => `${d.style} ${d.garment}`;
export const plural = (g: string) => (/(s|jeans|trousers)$/.test(g) ? g : /(ss|sh|ch|x)$/.test(g) ? g + "es" : g + "s");
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export type DesignRow = DesignKey & {
  top_recent: number; top_before: number; new_recent: number; garment_recent: number;
  retailers: number; brands: string[]; regions: string[]; products: number; median_pkr: number | null;
  share: number; share_before: number; of_garment: number; growth: number | null; status: Status; score: number;
};
export type Status = "Rising" | "New wave" | "Proven" | "Cooling" | "Steady";

const WINDOWS = sql`
  days AS (SELECT snapshot_date AS d, row_number() OVER (ORDER BY snapshot_date DESC) AS rn
           FROM (SELECT DISTINCT snapshot_date FROM snapshots) x ORDER BY 1 DESC LIMIT 14),
  base AS (
    SELECT s.snapshot_date AS d, (days.rn <= 7) AS recent, s.product_id, s.list_type, s.rank, b.name AS brand, b.region,
      coalesce(s.sale_price, s.price) * ${PKR} AS pkr
    FROM snapshots s JOIN days ON days.d = s.snapshot_date
    JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active),
  des AS (
    SELECT g.product_id, g.tag_value AS garment, t.tag_type AS type, t.tag_value AS style
    FROM product_tags g JOIN product_tags t ON t.product_id = g.product_id AND t.tag_type IN ('fit', 'fabric', 'print', 'detail')
    WHERE g.tag_type = 'garment' AND position(t.tag_value IN g.tag_value) = 0 AND position(g.tag_value IN t.tag_value) = 0
      AND t.tag_value <> ALL(${BLAND}))`;

/** Every design seen on at least 3 products in the last week, with momentum and spread. */
export async function designList(): Promise<DesignRow[]> {
  const rows = await sql<RawRow[]>`
    WITH ${WINDOWS},
    tot AS (SELECT count(*) FILTER (WHERE recent AND list_type <> 'new_in') AS r, count(*) FILTER (WHERE NOT recent AND list_type <> 'new_in') AS b FROM base),
    gar AS (
      SELECT g.tag_value AS garment, count(*) AS n FROM base JOIN product_tags g ON g.product_id = base.product_id AND g.tag_type = 'garment'
      WHERE recent AND list_type <> 'new_in' GROUP BY 1)
    SELECT des.type, des.style, des.garment,
      count(*) FILTER (WHERE recent AND list_type <> 'new_in')::int AS top_recent,
      count(*) FILTER (WHERE NOT recent AND list_type <> 'new_in')::int AS top_before,
      count(*) FILTER (WHERE recent AND list_type = 'new_in')::int AS new_recent,
      coalesce(max(gar.n), 0)::int AS garment_recent,
      count(DISTINCT brand) FILTER (WHERE recent)::int AS retailers,
      coalesce(array_agg(DISTINCT brand) FILTER (WHERE recent), '{}') AS brands,
      coalesce(array_agg(DISTINCT region) FILTER (WHERE recent), '{}') AS regions,
      count(DISTINCT base.product_id) FILTER (WHERE recent)::int AS products,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY pkr) FILTER (WHERE recent AND pkr > 0))::float AS median_pkr,
      (SELECT r FROM tot)::int AS tot_r, (SELECT b FROM tot)::int AS tot_b
    FROM base JOIN des USING (product_id) LEFT JOIN gar ON gar.garment = des.garment
    GROUP BY 1, 2, 3
    HAVING count(DISTINCT base.product_id) FILTER (WHERE recent) >= 3`;
  return score([...rows]);
}

type RawRow = Omit<DesignRow, "share" | "share_before" | "of_garment" | "growth" | "status" | "score"> & { tot_r: number; tot_b: number };

function score(rows: RawRow[]): DesignRow[] {
  const out = rows.map((r) => {
    const share = r.tot_r ? (100 * r.top_recent) / r.tot_r : 0;
    const before = r.tot_b ? (100 * r.top_before) / r.tot_b : 0;
    const growth = before > 0 ? (share - before) / before : null;
    const of_garment = r.garment_recent ? (100 * r.top_recent) / r.garment_recent : 0;
    let status: Status = "Steady";
    if (before === 0 && share > 0) status = "New wave";
    else if (growth != null && growth >= 0.2) status = "Rising";
    else if (growth != null && growth <= -0.15) status = "Cooling";
    else if (r.top_recent >= 10 && r.retailers >= 2 && (growth == null || growth > -0.08)) status = "Proven";
    return { ...r, share: round(share, 2), share_before: round(before, 2), of_garment: round(of_garment, 1), growth: growth == null ? null : round(growth * 100, 0), status, score: 0 };
  });
  const maxShare = Math.max(0.01, ...out.map((r) => r.share));
  const maxRet = Math.max(1, ...out.map((r) => r.retailers));
  for (const r of out) {
    const g = r.status === "New wave" ? 1 : r.growth == null ? 0.5 : Math.max(0, Math.min(1, (r.growth / 100 + 1) / 2));
    r.score = Math.round(40 * Math.sqrt(r.share / maxShare) + 30 * g + 20 * (r.retailers / maxRet) + 10 * (r.regions.length > 1 ? 1 : 0));
  }
  return out.sort((a, b) => b.score - a.score);
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

const MATCH = (d: DesignKey) => sql`
  JOIN product_tags dg ON dg.product_id = s.product_id AND dg.tag_type = 'garment' AND dg.tag_value = ${d.garment}
  JOIN product_tags ds ON ds.product_id = s.product_id AND ds.tag_type = ${d.type} AND ds.tag_value = ${d.style}`;

/** Daily share of each city's bestseller places taken by this design, smoothed over 7 days. */
export async function designSeries(d: DesignKey) {
  return sql<{ d: string; v: string; share: number }[]>`
    WITH tot AS (
      SELECT s.snapshot_date AS d, b.region, count(*) AS n FROM snapshots s JOIN products p ON p.id = s.product_id
      JOIN brands b ON b.id = p.brand_id AND b.active WHERE s.list_type <> 'new_in' GROUP BY 1, 2),
    hit AS (
      SELECT s.snapshot_date AS d, b.region, count(*) AS n FROM snapshots s ${MATCH(d)}
      JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.list_type <> 'new_in' GROUP BY 1, 2),
    j AS (SELECT tot.d, tot.region, 100.0 * coalesce(hit.n, 0) / tot.n AS sh FROM tot LEFT JOIN hit USING (d, region))
    SELECT d::text, CASE region WHEN 'UK' THEN 'London' ELSE 'New York' END AS v,
      round(avg(sh) OVER (PARTITION BY region ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2)::float AS share
    FROM j ORDER BY 1, 2`;
}

/** Within the garment: how each competing style's share moves (e.g. baggy vs skinny vs flared jeans), smoothed. */
export async function styleRace(garment: string, type: string, top = 6) {
  return sql<{ d: string; v: string; share: number }[]>`
    WITH g AS (
      SELECT s.snapshot_date AS d, s.product_id FROM snapshots s JOIN products p ON p.id = s.product_id
      JOIN brands b ON b.id = p.brand_id AND b.active
      JOIN product_tags dg ON dg.product_id = s.product_id AND dg.tag_type = 'garment' AND dg.tag_value = ${garment}
      WHERE s.list_type <> 'new_in'),
    tot AS (SELECT d, count(*) AS n FROM g GROUP BY d),
    st AS (SELECT g.d, t.tag_value AS v, count(*) AS n FROM g JOIN product_tags t ON t.product_id = g.product_id AND t.tag_type = ${type}
           WHERE t.tag_value <> ALL(${BLAND}) GROUP BY 1, 2),
    topv AS (SELECT v FROM st GROUP BY v ORDER BY sum(n) DESC LIMIT ${top}),
    grid AS (SELECT tot.d, topv.v, tot.n FROM tot CROSS JOIN topv),
    j AS (SELECT grid.d, grid.v, 100.0 * coalesce(st.n, 0) / grid.n AS sh FROM grid LEFT JOIN st USING (d, v))
    SELECT d::text, v, round(avg(sh) OVER (PARTITION BY v ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1)::float AS share
    FROM j ORDER BY 1, 2`;
}

/** Last 7 days: who carries the design and how hard they push it. */
export async function designByRetailer(d: DesignKey) {
  return sql<{ brand: string; region: string; top: number; new_in: number; share: number; best_rank: number | null }[]>`
    WITH days AS (SELECT DISTINCT snapshot_date FROM snapshots ORDER BY 1 DESC LIMIT 7),
    base AS (
      SELECT b.name AS brand, b.region, s.list_type, s.rank, s.product_id FROM snapshots s
      JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
      WHERE s.snapshot_date IN (SELECT snapshot_date FROM days)),
    hit AS (SELECT base.* FROM base
      JOIN product_tags dg ON dg.product_id = base.product_id AND dg.tag_type = 'garment' AND dg.tag_value = ${d.garment}
      JOIN product_tags ds ON ds.product_id = base.product_id AND ds.tag_type = ${d.type} AND ds.tag_value = ${d.style})
    SELECT b.brand, b.region,
      count(h.*) FILTER (WHERE h.list_type <> 'new_in')::int AS top,
      count(h.*) FILTER (WHERE h.list_type = 'new_in')::int AS new_in,
      round(100.0 * count(h.*) FILTER (WHERE h.list_type <> 'new_in') / nullif((SELECT count(*) FROM base x WHERE x.brand = b.brand AND x.list_type <> 'new_in'), 0), 2)::float AS share,
      min(h.rank) FILTER (WHERE h.list_type <> 'new_in') AS best_rank
    FROM (SELECT DISTINCT brand, region FROM base) b LEFT JOIN hit h ON h.brand = b.brand
    GROUP BY 1, 2 ORDER BY top DESC, new_in DESC`;
}

/** What else goes with the design: colours, fabrics, details, fits on its products last week. */
export async function designMix(d: DesignKey, tagType: string, limit = 6) {
  return sql<{ v: string; share: number }[]>`
    WITH days AS (SELECT DISTINCT snapshot_date FROM snapshots ORDER BY 1 DESC LIMIT 7),
    prod AS (SELECT DISTINCT s.product_id FROM snapshots s ${MATCH(d)} WHERE s.snapshot_date IN (SELECT snapshot_date FROM days))
    SELECT t.tag_value AS v, round(100.0 * count(*) / (SELECT count(*) FROM prod), 0)::float AS share
    FROM prod JOIN ${tagType === "colour" ? sql`v_product_tags` : sql`product_tags`} t ON t.product_id = prod.product_id AND t.tag_type = ${tagType}
    WHERE NOT (t.tag_type = ${d.type} AND t.tag_value = ${d.style}) AND t.tag_value <> ALL(${BLAND})
      AND position(t.tag_value IN ${d.garment}) = 0
    GROUP BY 1 ORDER BY count(*) DESC LIMIT ${limit}`;
}

export async function designPrice(d: DesignKey) {
  const [r] = await sql<{ p25: number | null; p50: number | null; p75: number | null; on_sale: number | null }[]>`
    WITH days AS (SELECT DISTINCT snapshot_date FROM snapshots ORDER BY 1 DESC LIMIT 7)
    SELECT (percentile_cont(0.25) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price) * ${PKR}))::float AS p25,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price) * ${PKR}))::float AS p50,
      (percentile_cont(0.75) WITHIN GROUP (ORDER BY coalesce(s.sale_price, s.price) * ${PKR}))::float AS p75,
      round(100.0 * count(*) FILTER (WHERE s.sale_price < s.price) / nullif(count(*), 0), 0)::float AS on_sale
    FROM snapshots s ${MATCH(d)} WHERE s.snapshot_date IN (SELECT snapshot_date FROM days) AND s.price > 0`;
  return r;
}

/** Products that carry the design, best placed first, one row per product. */
export async function designProducts(d: DesignKey, limit = 12) {
  return sql<BoardItem[]>`
    WITH days AS (SELECT DISTINCT snapshot_date FROM snapshots ORDER BY 1 DESC LIMIT 7),
    pick AS (
      SELECT DISTINCT ON (s.product_id) s.* FROM snapshots s ${MATCH(d)}
      WHERE s.snapshot_date IN (SELECT snapshot_date FROM days)
      ORDER BY s.product_id, (s.list_type = 'new_in'), s.snapshot_date DESC, s.rank)
    SELECT p.id AS product_id, b.name AS brand, b.region, p.name, p.category, p.color, p.url, p.image_url,
      s.list_type, s.gender, s.rank, NULL::int AS prev_rank, s.price, s.sale_price, s.currency,
      s.purchases_shown, s.sizes_total, s.sizes_in_stock, p.first_seen::text,
      (SELECT count(DISTINCT x.snapshot_date)::int FROM snapshots x WHERE x.product_id = p.id) AS days_on_list
    FROM pick s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    ORDER BY (s.list_type = 'new_in'), s.rank
    LIMIT ${limit}`;
}

export const STATUS_STYLE: Record<Status, string> = {
  Rising: "bg-rise text-paper",
  "New wave": "bg-dye text-paper",
  Proven: "bg-ink text-paper",
  Cooling: "bg-paper-2 text-fall",
  Steady: "bg-paper-2 text-ink-2",
};
export const STATUS_NOTE: Record<Status, string> = {
  Rising: "taking more bestseller places than a week ago",
  "New wave": "absent last week, now on the lists",
  Proven: "holding a large share at several retailers",
  Cooling: "losing bestseller places",
  Steady: "holding its place",
};

export const cities = (regions: string[]) => regions.map((r) => (r === "UK" ? "London" : "New York")).sort();
