"""Times the queries the dashboard home page runs, and shows anything blocking the database."""
import time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from db.connection import get_conn

out = open(Path(__file__).resolve().parent / "data" / "logs" / "diag.txt", "w", encoding="utf-8")
def log(*a):
    print(*a); print(*a, file=out); out.flush()

with get_conn(autocommit=True) as c:
    c.execute("SET statement_timeout = '60s'")
    log("== activity (other sessions)")
    for r in c.execute("""SELECT pid, state, wait_event_type, wait_event, now()-query_start AS age, left(query,90)
                          FROM pg_stat_activity WHERE datname='trendscraper' AND pid<>pg_backend_pid()"""):
        log(" ", r)
    latest = c.execute("SELECT max(snapshot_date) FROM snapshots").fetchone()[0]
    log("latest date:", latest)
    tests = {
      "counts": "SELECT (SELECT count(*) FROM products),(SELECT count(*) FROM snapshots),(SELECT count(*) FROM product_tags)",
      "v_product_tags colour": "SELECT count(*) FROM v_product_tags WHERE tag_type='colour'",
      "v_tag_daily colour latest": "SELECT count(*) FROM v_tag_daily WHERE tag_type='colour' AND snapshot_date = %(d)s",
      "colourSortItems": """SELECT count(*) FROM snapshots s JOIN products p ON p.id=s.product_id JOIN brands b ON b.id=p.brand_id AND b.active
                            JOIN v_product_tags t ON t.product_id=p.id AND t.tag_type='colour'
                            WHERE s.snapshot_date=%(d)s AND s.list_type='bestseller'""",
    }
    for name, q in tests.items():
        t = time.time()
        try:
            r = c.execute(q, {"d": latest}).fetchone()
            log(f"{name}: {time.time()-t:.2f}s -> {r}")
        except Exception as e:
            log(f"{name}: FAILED after {time.time()-t:.1f}s: {e}")
log("done")
