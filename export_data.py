"""Copy every Trendrail table to CSV files in data/export/db, so the data can be moved to another laptop."""
from pathlib import Path
from db.connection import get_conn

TABLES = ["brands", "products", "snapshots", "product_tags", "scrape_runs"]
OUT = Path(__file__).resolve().parent / "data" / "export" / "db"
OUT.mkdir(parents=True, exist_ok=True)

with get_conn() as conn, conn.cursor() as cur:
    for t in TABLES:
        path = OUT / f"{t}.csv"
        with open(path, "wb") as f, cur.copy(f"COPY {t} TO STDOUT WITH (FORMAT csv, HEADER true)") as cp:
            for chunk in cp:
                f.write(chunk)
        n = cur.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
        print(f"  {t:<14} {n:>8,} rows -> {path.name}")
print("Done. Files are in", OUT)
