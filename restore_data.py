"""Load the CSV files from data/export/db into this laptop's Trendrail database (run setup.bat first)."""
from pathlib import Path
from db.connection import get_conn

TABLES = ["brands", "products", "snapshots", "product_tags", "scrape_runs"]
SRC = Path(__file__).resolve().parent / "data" / "export" / "db"

with get_conn() as conn, conn.cursor() as cur:
    cur.execute("TRUNCATE product_tags, snapshots, scrape_runs, products, brands RESTART IDENTITY CASCADE")
    for t in TABLES:
        path = SRC / f"{t}.csv"
        cols = path.open(encoding="utf-8").readline().strip()
        with open(path, "rb") as f, cur.copy(f"COPY {t} ({cols}) FROM STDIN WITH (FORMAT csv, HEADER true)") as cp:
            while chunk := f.read(1 << 20):
                cp.write(chunk)
        print(f"  {t:<14} {cur.execute(f'SELECT count(*) FROM {t}').fetchone()[0]:>8,} rows loaded")
    for t in ["brands", "products", "snapshots", "scrape_runs"]:
        cur.execute(f"SELECT setval(pg_get_serial_sequence('{t}', 'id'), coalesce((SELECT max(id) FROM {t}), 1))")
    conn.commit()
print("Done. Start the website with start_dashboard.bat")
