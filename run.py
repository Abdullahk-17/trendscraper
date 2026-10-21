"""
Run the scrapers and save today's snapshot to Postgres.
    python run.py            -> all brands
    python run.py zara       -> one brand
"""
import sys
import traceback

from scrapers import abercrombie, american_eagle, asos, base, bershka, urban_outfitters, zara

SCRAPERS = {
    "zara": zara,
    "bershka": bershka,
    "asos": asos,
    "abercrombie": abercrombie,
    "uo": urban_outfitters,
    "ae": american_eagle,
}


def main(names: list[str]) -> None:
    targets = names or list(SCRAPERS)
    base.ensure_schema()
    for name in targets:
        mod = SCRAPERS[name.lower()]
        print(f"\n=== {mod.BRAND} ({mod.REGION}) ===")
        brand_id, run_id = base.start_run(mod.BRAND, mod.REGION)
        try:
            items = mod.scrape()
            n = base.save_items(brand_id, items)
            base.finish_run(run_id, "ok", n)
            print(f"  saved {n} rows")
        except Exception as e:
            base.finish_run(run_id, "failed", 0, f"{type(e).__name__}: {e}")
            print(f"  FAILED: {type(e).__name__}: {e}")
            traceback.print_exc()
    print("\nDone.")


if __name__ == "__main__":
    main(sys.argv[1:])
