"""
Live scraping demo for the viva: runs ONE retailer now, shows what it collected, saves it to PostgreSQL
exactly like the daily run, then asks whether to keep today's rows (default: remove them, so the
dashboard's "latest day" stays a full five-retailer day).
"""
import os, sys, time
from scrapers import base, zara, asos
from db.connection import get_conn

AUTO = "--auto" in sys.argv          # test mode: Zara, no questions, demo rows removed
ask = (lambda prompt, default="": default) if AUTO else (lambda prompt, default="": input(prompt))

print("=" * 70)
print("  TRENDRAIL - live scraping demo")
print("=" * 70)
print("  1  Zara (London)  - reads the store's own product data directly (about 1-2 min)")
print("  2  ASOS (London)  - opens a real Chrome window and reads the page (a few minutes)")
choice = ask("\nPick 1 or 2 and press Enter [1]: ").strip() or "1"
mod = asos if choice == "2" else zara
if mod is asos:
    os.environ["SHOW_BROWSER"] = "1"          # make the Chrome window visible for the audience

print(f"\n>>> Step 1: visiting {mod.BRAND} ({mod.REGION}) and reading its bestseller and new-in lists\n")
base.ensure_schema()
brand_id, run_id = base.start_run(mod.BRAND, mod.REGION)
t0 = time.time()
try:
    items = mod.scrape()
except Exception as e:
    base.finish_run(run_id, "failed", 0, f"{type(e).__name__}: {e}")
    print(f"\n[X] The scrape failed: {type(e).__name__}: {e}")
    print("    (Usually the internet or the store's site. The failure is logged in scrape_runs.)")
    ask("\nPress Enter to close."); sys.exit(1)

print(f"\n>>> Step 2: {len(items)} list entries collected in {time.time() - t0:.0f} seconds. The top of each list:\n")
seen = {}
for it in items:
    k = (it.list_type, it.gender)
    seen.setdefault(k, [])
    if len(seen[k]) < 5:
        seen[k].append(it)
for (lt, g), rows in seen.items():
    print(f"  {g.upper()} - {lt}")
    for it in rows:
        price = f"{it.currency or ''} {it.sale_price or it.price or ''}".strip()
        print(f"    #{it.rank:<4} {it.name[:52]:<52} {price:>12}   {it.color or ''}")
    print()

print(">>> Step 3: saving to PostgreSQL (products once, today's rank and price in snapshots)")
n = base.save_items(brand_id, items)
base.finish_run(run_id, "ok", n)
with get_conn() as c:
    rows = c.execute("""SELECT count(*) FROM snapshots s JOIN products p ON p.id = s.product_id
                        WHERE p.brand_id = %s AND s.snapshot_date = CURRENT_DATE""", (brand_id,)).fetchone()[0]
    total = c.execute("SELECT count(*) FROM snapshots").fetchone()[0]
print(f"    saved {rows} snapshot rows for {mod.BRAND} today ({n} list entries; a product listed twice is stored once). The whole table now has {total:,} rows.")
print("\n    To see them in pgAdmin, run:")
print(f"    SELECT p.name, s.list_type, s.gender, s.rank, s.price, s.currency, s.scraped_at")
print(f"    FROM snapshots s JOIN products p ON p.id = s.product_id")
print(f"    WHERE p.brand_id = {brand_id} AND s.snapshot_date = CURRENT_DATE ORDER BY s.list_type, s.gender, s.rank;")
print(f"\n    And the run log:  SELECT * FROM scrape_runs ORDER BY id DESC LIMIT 5;")

ans = ask("\nKeep today's demo rows in the database? Keeping them makes today a one-store day on the dashboard. [y/N]: ").strip().lower()
if ans != "y":
    with get_conn() as c:
        c.execute("""DELETE FROM snapshots s USING products p WHERE s.product_id = p.id AND p.brand_id = %s
                     AND s.snapshot_date = CURRENT_DATE""", (brand_id,))
        c.execute("""DELETE FROM products p WHERE p.brand_id = %s AND p.first_seen = CURRENT_DATE
                     AND NOT EXISTS (SELECT 1 FROM snapshots s WHERE s.product_id = p.id)""", (brand_id,))
        c.execute("DELETE FROM scrape_runs WHERE id = %s", (run_id,))
        c.commit()
    print("    Removed today's demo rows. The dashboard is unchanged.")
else:
    print("    Kept. (Run the other stores too, or the dashboard will show only this store for today.)")
ask("\nDone. Press Enter to close.")
