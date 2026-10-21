"""Quick health check: what's in the database, per brand and list, and how the last runs went."""
from db.connection import get_conn

with get_conn() as c:
    print("\n=== Last run per brand ===")
    for name, region, status, items, started, err in c.execute("""
        SELECT DISTINCT ON (b.id) b.name, b.region, r.status, r.items_found,
               to_char(r.started_at AT TIME ZONE 'Asia/Karachi', 'DD Mon HH24:MI'), left(r.error, 90)
        FROM brands b LEFT JOIN scrape_runs r ON r.brand_id = b.id
        WHERE b.active ORDER BY b.id, r.started_at DESC"""):
        line = f"  {name:<22}{region:<4}{(status or 'never run'):<10}{items or 0:>5} rows   {started or ''}"
        print(line + (f"\n      error: {err}" if err else ""))

    print("\n=== Rows saved per day ===")
    for d, brand, lt, g, n in c.execute("""
        SELECT s.snapshot_date, b.name, s.list_type, s.gender, count(*)
        FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id
        GROUP BY 1,2,3,4 ORDER BY 1 DESC, 2, 3, 4"""):
        print(f"  {d}  {brand:<22}{lt:<11}{g:<6}{n:>5}")

    total_p = c.execute("SELECT count(*) FROM products").fetchone()[0]
    total_s = c.execute("SELECT count(*) FROM snapshots").fetchone()[0]
    print(f"\nTotal: {total_p} unique products, {total_s} snapshot rows\n")
