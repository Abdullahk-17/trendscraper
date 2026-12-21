"""Pulls the summary numbers used in the paper's Results section. Writes data/logs/paper_stats.txt"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from db.connection import get_conn

out = open(ROOT / "data" / "logs" / "paper_stats.txt", "w", encoding="utf-8")


def log(*a):
    print(*a)
    print(*a, file=out)
    out.flush()


def table(title, sql, params=None):
    log(f"\n== {title}")
    try:
        cur = c.execute(sql, params or {})
        cols = [d.name for d in cur.description]
        log(" | ".join(cols))
        for r in cur.fetchall():
            log(" | ".join("" if v is None else str(v) for v in r))
    except Exception as e:
        log("FAILED:", e)
        c.rollback()


ACTIVE = "JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active"

with get_conn() as c:
    table("coverage overall", f"""
      SELECT min(snapshot_date) AS first_day, max(snapshot_date) AS last_day,
             count(DISTINCT snapshot_date) AS days, count(*) AS snapshot_rows,
             count(DISTINCT s.product_id) AS products
      FROM snapshots s {ACTIVE}""")
    table("coverage per brand", f"""
      SELECT b.name, b.region, count(DISTINCT snapshot_date) AS days, count(*) AS rows,
             count(DISTINCT s.product_id) AS products,
             round(count(*)::numeric / count(DISTINCT snapshot_date)) AS rows_per_day
      FROM snapshots s {ACTIVE} GROUP BY 1,2 ORDER BY 2 DESC, 1""")
    table("scrape runs by brand and status", """
      SELECT b.name, r.status, count(*) FROM scrape_runs r JOIN brands b ON b.id = r.brand_id AND b.active
      GROUP BY 1,2 ORDER BY 1,2""")
    table("days per brand with saved data, among all days the system ran", f"""
      WITH d AS (SELECT DISTINCT snapshot_date FROM snapshots)
      SELECT b.name, count(DISTINCT s.snapshot_date) AS days_with_data, (SELECT count(*) FROM d) AS run_days
      FROM snapshots s {ACTIVE} GROUP BY 1 ORDER BY 2 DESC""")
    table("tag coverage (share of active products with at least one tag of each type)", """
      WITH ap AS (SELECT p.id FROM products p JOIN brands b ON b.id = p.brand_id AND b.active)
      SELECT t.tag_type, count(DISTINCT t.product_id) AS products,
             round(100.0 * count(DISTINCT t.product_id) / (SELECT count(*) FROM ap), 1) AS pct
      FROM v_product_tags t WHERE t.product_id IN (SELECT id FROM ap)
      GROUP BY 1 ORDER BY 3 DESC""")
    table("photo colour coverage", """
      SELECT count(*) FILTER (WHERE p.image_hex IS NOT NULL) AS with_photo_colour, count(*) AS total,
             round(100.0 * count(*) FILTER (WHERE p.image_hex IS NOT NULL) / count(*), 1) AS pct
      FROM products p JOIN brands b ON b.id = p.brand_id AND b.active""")

    BEST = f"FROM snapshots s {ACTIVE} JOIN v_product_tags t ON t.product_id = s.product_id WHERE s.list_type = 'bestseller'"
    for g in ("women", "men"):
        table(f"top garments on {g}'s bestseller lists, all days (share of bestseller rows)", f"""
          SELECT t.tag_value AS garment, count(*) AS rows,
                 round(100.0 * count(*) / (SELECT count(*) FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller' AND s.gender=%(g)s), 1) AS pct
          {BEST} AND t.tag_type = 'garment' AND s.gender = %(g)s
          GROUP BY 1 ORDER BY 2 DESC LIMIT 10""", {"g": g})
    table("top colours on bestseller lists, UK vs US (share within region)", f"""
      WITH x AS (SELECT b.region, t.tag_value AS colour, count(*) AS n {BEST} AND t.tag_type = 'colour' GROUP BY 1,2)
      SELECT colour,
             round(100.0 * sum(n) FILTER (WHERE region='UK') / (SELECT sum(n) FROM x WHERE region='UK'), 1) AS uk_pct,
             round(100.0 * sum(n) FILTER (WHERE region='US') / (SELECT sum(n) FROM x WHERE region='US'), 1) AS us_pct
      FROM x GROUP BY colour ORDER BY coalesce(sum(n) FILTER (WHERE region='UK'),0) + coalesce(sum(n) FILTER (WHERE region='US'),0) DESC LIMIT 10""")
    table("top fabrics on bestseller lists (share of bestseller rows)", f"""
      SELECT t.tag_value AS fabric, count(*) AS rows,
             round(100.0 * count(*) / (SELECT count(*) FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller'), 1) AS pct
      {BEST} AND t.tag_type = 'fabric' GROUP BY 1 ORDER BY 2 DESC LIMIT 8""")

    # change between the first and the last 7 collection days
    table("colour share on bestsellers: first 7 days vs last 7 days", f"""
      WITH days AS (SELECT DISTINCT snapshot_date d FROM snapshots ORDER BY 1),
           f AS (SELECT d FROM days ORDER BY d LIMIT 7), l AS (SELECT d FROM days ORDER BY d DESC LIMIT 7),
           x AS (SELECT CASE WHEN s.snapshot_date IN (SELECT d FROM f) THEN 'first' ELSE 'last' END AS period,
                        t.tag_value AS colour, count(*) AS n
                 {BEST} AND t.tag_type='colour' AND (s.snapshot_date IN (SELECT d FROM f) OR s.snapshot_date IN (SELECT d FROM l))
                 GROUP BY 1,2)
      SELECT colour,
             round(100.0 * sum(n) FILTER (WHERE period='first') / (SELECT sum(n) FROM x WHERE period='first'), 1) AS first7_pct,
             round(100.0 * sum(n) FILTER (WHERE period='last') / (SELECT sum(n) FROM x WHERE period='last'), 1) AS last7_pct
      FROM x GROUP BY colour ORDER BY coalesce(sum(n) FILTER (WHERE period='last'),0) DESC LIMIT 12""")
    table("garment share on bestsellers: first 7 days vs last 7 days (biggest movers)", f"""
      WITH days AS (SELECT DISTINCT snapshot_date d FROM snapshots ORDER BY 1),
           f AS (SELECT d FROM days ORDER BY d LIMIT 7), l AS (SELECT d FROM days ORDER BY d DESC LIMIT 7),
           x AS (SELECT CASE WHEN s.snapshot_date IN (SELECT d FROM f) THEN 'first' ELSE 'last' END AS period,
                        t.tag_value AS garment, count(*) AS n
                 {BEST} AND t.tag_type='garment' AND (s.snapshot_date IN (SELECT d FROM f) OR s.snapshot_date IN (SELECT d FROM l))
                 GROUP BY 1,2),
           y AS (SELECT garment,
             coalesce(100.0 * sum(n) FILTER (WHERE period='first') / (SELECT sum(n) FROM x WHERE period='first'),0) AS a,
             coalesce(100.0 * sum(n) FILTER (WHERE period='last') / (SELECT sum(n) FROM x WHERE period='last'),0) AS z
             FROM x GROUP BY garment)
      SELECT garment, round(a,1) AS first7_pct, round(z,1) AS last7_pct, round(z-a,1) AS change
      FROM y WHERE a + z >= 1 ORDER BY abs(z-a) DESC LIMIT 12""")
    table("first and last 7 days used", """
      WITH days AS (SELECT DISTINCT snapshot_date d FROM snapshots)
      SELECT (SELECT string_agg(d::text, ', ' ORDER BY d) FROM (SELECT d FROM days ORDER BY d LIMIT 7) a) AS first7,
             (SELECT string_agg(d::text, ', ' ORDER BY d) FROM (SELECT d FROM days ORDER BY d DESC LIMIT 7) b) AS last7""")

    table("persistence: days each bestseller product stayed on a list, per brand", f"""
      WITH pd AS (SELECT b.name, s.product_id, count(DISTINCT s.snapshot_date) AS days
                  FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller' GROUP BY 1,2),
           bd AS (SELECT b.name, count(DISTINCT s.snapshot_date) AS brand_days FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller' GROUP BY 1)
      SELECT pd.name, count(*) AS products, round(avg(days),1) AS avg_days,
             percentile_cont(0.5) WITHIN GROUP (ORDER BY days) AS median_days, max(days) AS max_days, max(bd.brand_days) AS brand_days,
             round(100.0 * count(*) FILTER (WHERE days >= 0.5 * bd.brand_days) / count(*), 1) AS pct_on_half_or_more
      FROM pd JOIN bd USING (name) GROUP BY 1 ORDER BY 1""")
    table("turnover: share of a day's bestsellers still on the list 7 collection days later", f"""
      WITH days AS (SELECT snapshot_date d, row_number() OVER (ORDER BY snapshot_date) i FROM (SELECT DISTINCT snapshot_date FROM snapshots) q),
           bs AS (SELECT b.name, s.snapshot_date d, s.product_id FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller')
      SELECT a.name, round(100.0 * count(c.product_id) / count(*), 1) AS pct_still_listed, count(DISTINCT a.d) AS start_days
      FROM bs a JOIN days da ON da.d = a.d JOIN days dz ON dz.i = da.i + 7
      LEFT JOIN bs c ON c.name = a.name AND c.d = dz.d AND c.product_id = a.product_id
      WHERE EXISTS (SELECT 1 FROM bs x WHERE x.name = a.name AND x.d = dz.d)
      GROUP BY 1 ORDER BY 1""")
    table("longest-running bestsellers", f"""
      SELECT b.name AS brand, p.name, count(DISTINCT s.snapshot_date) AS days, min(s.rank) AS best_rank
      FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller' GROUP BY 1,2 ORDER BY 3 DESC, 4 LIMIT 10""")
    table("prices per brand (bestsellers, last 7 days)", f"""
      WITH l AS (SELECT DISTINCT snapshot_date d FROM snapshots ORDER BY 1 DESC LIMIT 7)
      SELECT b.name, s.currency, count(*) AS rows,
             percentile_cont(0.5) WITHIN GROUP (ORDER BY s.price) AS median_price,
             round(100.0 * count(*) FILTER (WHERE s.sale_price IS NOT NULL AND s.sale_price < s.price) / count(*), 1) AS pct_on_sale
      FROM snapshots s {ACTIVE} WHERE s.list_type='bestseller' AND s.price > 0 AND s.snapshot_date IN (SELECT d FROM l)
      GROUP BY 1,2 ORDER BY 1""")
    table("markdown share per brand over time (first 7 vs last 7 days, all lists)", f"""
      WITH days AS (SELECT DISTINCT snapshot_date d FROM snapshots),
           f AS (SELECT d FROM days ORDER BY d LIMIT 7), l AS (SELECT d FROM days ORDER BY d DESC LIMIT 7)
      SELECT b.name,
        round(100.0 * count(*) FILTER (WHERE s.snapshot_date IN (SELECT d FROM f) AND s.sale_price < s.price) / nullif(count(*) FILTER (WHERE s.snapshot_date IN (SELECT d FROM f)),0), 1) AS first7_pct_on_sale,
        round(100.0 * count(*) FILTER (WHERE s.snapshot_date IN (SELECT d FROM l) AND s.sale_price < s.price) / nullif(count(*) FILTER (WHERE s.snapshot_date IN (SELECT d FROM l)),0), 1) AS last7_pct_on_sale
      FROM snapshots s {ACTIVE} WHERE s.price > 0 GROUP BY 1 ORDER BY 1""")
    table("Abercrombie items with most people purchased (latest day)", f"""
      SELECT p.name, s.gender, s.rank, s.purchases_shown FROM snapshots s {ACTIVE}
      WHERE b.name LIKE 'Abercrombie%%' AND s.purchases_shown IS NOT NULL
        AND s.snapshot_date = (SELECT max(snapshot_date) FROM snapshots s2 JOIN products p2 ON p2.id = s2.product_id JOIN brands b2 ON b2.id = p2.brand_id WHERE b2.name LIKE 'Abercrombie%%')
      ORDER BY s.purchases_shown DESC LIMIT 8""")
log("\nDONE")
