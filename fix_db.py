"""Applies the faster colour view, stops any dashboard queries stuck on the old one, and times the result."""
import time, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from db.connection import get_conn

with get_conn(autocommit=True) as c:
    n = c.execute("""SELECT count(pg_cancel_backend(pid)) FROM pg_stat_activity
                     WHERE datname = 'trendscraper' AND pid <> pg_backend_pid()
                       AND state = 'active' AND now() - query_start > interval '20 seconds'""").fetchone()[0]
    print("stopped stuck queries:", n)
    c.execute((ROOT / "db" / "schema.sql").read_text(encoding="utf-8"))
    print("schema applied")
    latest = c.execute("SELECT max(snapshot_date) FROM snapshots").fetchone()[0]
    for name, q in {
        "colour view": "SELECT count(*) FROM v_product_tags WHERE tag_type='colour'",
        "tag trends (colour, today)": "SELECT count(*) FROM v_tag_daily WHERE tag_type='colour' AND snapshot_date=%(d)s",
        "colour sort": """SELECT count(*) FROM snapshots s JOIN products p ON p.id=s.product_id JOIN brands b ON b.id=p.brand_id AND b.active
                          JOIN v_product_tags t ON t.product_id=p.id AND t.tag_type='colour'
                          WHERE s.snapshot_date=%(d)s AND s.list_type='bestseller'""",
    }.items():
        t = time.time(); r = c.execute(q, {"d": latest}).fetchone()
        print(f"{name}: {time.time()-t:.2f}s  ({r[0]} rows)")
print("\nDONE - now refresh the dashboard page in Chrome.")
