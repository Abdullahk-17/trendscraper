import "server-only";
import { sql } from "./db";

/** Live evidence for the /pipeline walkthrough: every number on that page comes from these queries. */

export async function tableCounts() {
  const [r] = await sql<{ brands: number; products: number; snapshots: number; product_tags: number; scrape_runs: number; subs: number | null }[]>`
    SELECT
      (SELECT count(*)::int FROM brands WHERE active) AS brands,
      (SELECT count(*)::int FROM products) AS products,
      (SELECT count(*)::int FROM snapshots) AS snapshots,
      (SELECT count(*)::int FROM product_tags) AS product_tags,
      (SELECT count(*)::int FROM scrape_runs) AS scrape_runs,
      (SELECT count(*)::int FROM subscriptions WHERE to_regclass('subscriptions') IS NOT NULL) AS subs`.catch(async () => {
    return sql<{ brands: number; products: number; snapshots: number; product_tags: number; scrape_runs: number; subs: number | null }[]>`
      SELECT (SELECT count(*)::int FROM brands WHERE active) AS brands, (SELECT count(*)::int FROM products) AS products,
        (SELECT count(*)::int FROM snapshots) AS snapshots, (SELECT count(*)::int FROM product_tags) AS product_tags,
        (SELECT count(*)::int FROM scrape_runs) AS scrape_runs, NULL::int AS subs`;
  });
  return r;
}

export async function runSummary() {
  return sql<{ brand: string; region: string; ok: number; failed: number; days: number; last_status: string | null; last_items: number | null }[]>`
    SELECT b.name AS brand, b.region,
      count(*) FILTER (WHERE r.status = 'ok')::int AS ok,
      count(*) FILTER (WHERE r.status = 'failed')::int AS failed,
      (SELECT count(DISTINCT s.snapshot_date)::int FROM snapshots s JOIN products p ON p.id = s.product_id WHERE p.brand_id = b.id) AS days,
      (SELECT status FROM scrape_runs x WHERE x.brand_id = b.id ORDER BY started_at DESC LIMIT 1) AS last_status,
      (SELECT items_found FROM scrape_runs x WHERE x.brand_id = b.id AND x.status = 'ok' ORDER BY started_at DESC LIMIT 1) AS last_items
    FROM brands b LEFT JOIN scrape_runs r ON r.brand_id = b.id
    WHERE b.active GROUP BY b.id ORDER BY b.region DESC, b.name`;
}

export async function recentRuns(limit = 10) {
  return sql<{ brand: string; started: string; secs: number | null; status: string; items: number | null; error: string | null }[]>`
    SELECT b.name AS brand, r.started_at::text AS started,
      extract(epoch FROM (r.finished_at - r.started_at))::int AS secs, r.status, r.items_found AS items,
      left(regexp_replace(coalesce(r.error, ''), '\\s+', ' ', 'g'), 90) AS error
    FROM scrape_runs r JOIN brands b ON b.id = r.brand_id AND b.active
    WHERE r.started_at::date = (SELECT max(started_at::date) FROM scrape_runs WHERE status = 'ok')
    ORDER BY r.started_at DESC LIMIT ${limit}`;
}

export async function dailyVolume() {
  return sql<{ day: string; uk: number; us: number }[]>`
    SELECT s.snapshot_date::text AS day,
      count(*) FILTER (WHERE b.region = 'UK')::int AS uk,
      count(*) FILTER (WHERE b.region = 'US')::int AS us
    FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    GROUP BY 1 ORDER BY 1`;
}

export async function sampleRecord() {
  const [r] = await sql`
    SELECT b.name AS brand, s.snapshot_date::text AS snapshot_date, s.list_type, s.gender, s.rank,
      p.external_id, p.name, s.price, s.sale_price, s.currency, s.sizes_total, s.sizes_in_stock, s.purchases_shown,
      p.image_url, p.id AS product_id, p.color, p.category
    FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    WHERE s.snapshot_date = (SELECT max(snapshot_date) FROM snapshots) AND s.list_type = 'bestseller' AND s.rank <= 3
    ORDER BY (p.image_url IS NOT NULL) DESC, (s.sale_price IS NOT NULL) DESC, s.purchases_shown IS NOT NULL DESC, s.rank LIMIT 1`;
  return r as Record<string, unknown> & { product_id: number; image_url: string | null; color: string | null; category: string | null };
}

export async function tagsFor(productId: number) {
  return sql<{ tag_type: string; tag_value: string; source: string }[]>`
    SELECT tag_type, tag_value, source FROM product_tags WHERE product_id = ${productId} ORDER BY tag_type`;
}

export async function cleaningStats() {
  const [r] = await sql<{ snapshots: number; products: number; multi_day: number; with_sale: number; with_price: number; with_image: number }[]>`
    SELECT (SELECT count(*)::int FROM snapshots) AS snapshots,
      (SELECT count(*)::int FROM products) AS products,
      (SELECT count(*)::int FROM (SELECT product_id FROM snapshots GROUP BY 1 HAVING count(DISTINCT snapshot_date) > 1) x) AS multi_day,
      (SELECT count(*)::int FROM snapshots WHERE sale_price IS NOT NULL) AS with_sale,
      (SELECT count(*)::int FROM snapshots WHERE price IS NOT NULL) AS with_price,
      (SELECT count(*)::int FROM products WHERE image_url IS NOT NULL) AS with_image`;
  return r;
}

export async function tagCoverage() {
  return sql<{ tag_type: string; products: number; pct: number }[]>`
    SELECT t.tag_type, count(DISTINCT t.product_id)::int AS products,
      round(100.0 * count(DISTINCT t.product_id) / nullif((SELECT count(*) FROM products p JOIN brands b ON b.id = p.brand_id AND b.active), 0), 1)::float AS pct
    FROM v_product_tags t JOIN products p ON p.id = t.product_id JOIN brands b ON b.id = p.brand_id AND b.active
    WHERE t.tag_type IN ('colour', 'garment', 'group', 'fabric', 'fit', 'print', 'detail')
    GROUP BY 1 ORDER BY pct DESC`;
}

export async function viewSample() {
  return sql<{ snapshot_date: string; region: string; brand: string; gender: string; tag_value: string; n: number; list_size: number; rank_weight: number }[]>`
    SELECT snapshot_date::text, region, brand, gender, tag_value, n::int, list_size::int, round(rank_weight::numeric, 4)::float AS rank_weight
    FROM v_tag_daily
    WHERE snapshot_date = (SELECT max(snapshot_date) FROM snapshots) AND tag_type = 'colour' AND list_type = 'bestseller'
    ORDER BY n DESC LIMIT 6`;
}
