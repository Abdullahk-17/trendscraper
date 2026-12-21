-- Trendrail: queries for the viva. Select one query and press F5 (Execute) in pgAdmin.

-- 1. What is in the database: rows per table
SELECT 'brands' AS table_name, count(*) FROM brands UNION ALL
SELECT 'products', count(*) FROM products UNION ALL
SELECT 'snapshots', count(*) FROM snapshots UNION ALL
SELECT 'product_tags', count(*) FROM product_tags UNION ALL
SELECT 'scrape_runs', count(*) FROM scrape_runs;

-- 2. The retailers
SELECT * FROM brands ORDER BY id;

-- 3. Data collected per retailer
SELECT b.name, b.region, count(DISTINCT s.snapshot_date) AS days, count(*) AS list_entries, count(DISTINCT s.product_id) AS products
FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id
GROUP BY b.name, b.region ORDER BY list_entries DESC;

-- 4. The last day's top 10 at each retailer
SELECT b.name AS retailer, s.gender, s.rank, p.name, s.price, s.sale_price, s.currency
FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id
WHERE s.snapshot_date = (SELECT max(snapshot_date) FROM snapshots) AND s.list_type = 'bestseller' AND s.rank <= 10
ORDER BY b.name, s.gender, s.rank;

-- 5. One product followed day by day (the American Eagle corduroy cargo pant)
SELECT s.snapshot_date, s.list_type, s.gender, s.rank, s.price, s.sale_price, s.sizes_in_stock, s.sizes_total
FROM snapshots s JOIN products p ON p.id = s.product_id
WHERE p.name ILIKE '%Cozy Corduroy Cargo%' ORDER BY s.snapshot_date;

-- 6. The tags of that product (from its name and its photo)
SELECT t.tag_type, t.tag_value, t.source FROM product_tags t JOIN products p ON p.id = t.product_id
WHERE p.name ILIKE '%Cozy Corduroy Cargo%' ORDER BY t.tag_type;

-- 7. Colour share of bestsellers, UK vs US (the paper's headline finding)
SELECT t.tag_value AS colour,
  round(100.0 * count(*) FILTER (WHERE b.region = 'UK') / sum(count(*) FILTER (WHERE b.region = 'UK')) OVER (), 1) AS uk_pct,
  round(100.0 * count(*) FILTER (WHERE b.region = 'US') / sum(count(*) FILTER (WHERE b.region = 'US')) OVER (), 1) AS us_pct
FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active
JOIN v_product_tags t ON t.product_id = p.id AND t.tag_type = 'colour'
WHERE s.list_type = 'bestseller' GROUP BY t.tag_value ORDER BY uk_pct DESC NULLS LAST LIMIT 8;

-- 8. The scrape log: every run, ok or failed
SELECT r.id, b.name, r.started_at, r.finished_at, r.status, r.items_found, left(r.error, 80) AS error
FROM scrape_runs r JOIN brands b ON b.id = r.brand_id ORDER BY r.id DESC LIMIT 20;
