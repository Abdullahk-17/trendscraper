"""Exit 0 if the saved .env credentials can reach the trendscraper database, else 1."""
import sys
try:
    from db.connection import get_conn
    with get_conn(connect_timeout=5) as c:
        c.execute("SELECT 1")
    print("  database connection OK")
    sys.exit(0)
except Exception as e:
    print(f"  database not reachable with saved settings: {type(e).__name__}")
    sys.exit(1)
