"""
Run the scrapers and save today's snapshot to Postgres.
    python run.py            -> all brands
    python run.py zara       -> one brand
Every run is also written to data/logs/<date>.log. Brands that fail are retried once at the end.
"""
import datetime
import sys
import time
import traceback
from pathlib import Path

from scrapers import abercrombie, american_eagle, asos, base, bershka, urban_outfitters, zara

SCRAPERS = {
    "zara": zara,
    "bershka": bershka,
    "asos": asos,
    "abercrombie": abercrombie,
    "uo": urban_outfitters,
    "ae": american_eagle,
}

LOG_DIR = Path(__file__).resolve().parent / "data" / "logs"


class Tee:
    """Print to the console and append to today's log file at the same time."""
    def __init__(self, *streams):
        self.streams = streams

    def write(self, s):
        for st in self.streams:
            try:
                st.write(s)
                st.flush()
            except Exception:
                pass

    def flush(self):
        for st in self.streams:
            try:
                st.flush()
            except Exception:
                pass


def run_one(name: str) -> bool:
    mod = SCRAPERS[name]
    print(f"\n=== {mod.BRAND} ({mod.REGION}) ===")
    brand_id, run_id = base.start_run(mod.BRAND, mod.REGION)
    t0 = time.time()
    try:
        items = mod.scrape()
        if not items:
            raise RuntimeError("scraper returned no products")
        n = base.save_items(brand_id, items)
        base.finish_run(run_id, "ok", n)
        print(f"  saved {n} rows in {time.time() - t0:.0f}s")
        return True
    except Exception as e:
        base.finish_run(run_id, "failed", 0, f"{type(e).__name__}: {e}")
        print(f"  FAILED: {type(e).__name__}: {e}")
        traceback.print_exc(file=sys.stdout)
        return False


def keep_awake(on: bool) -> None:
    """Stop Windows from sleeping while the scrape runs (no effect on other systems)."""
    try:
        import ctypes
        ES_CONTINUOUS, ES_SYSTEM_REQUIRED = 0x80000000, 0x00000001
        ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED if on else 0))
    except Exception:
        pass


def log_schedule() -> None:
    try:
        import subprocess
        out = subprocess.run(["schtasks", "/Query", "/TN", "Trendscraper daily", "/FO", "LIST", "/V"],
                             capture_output=True, text=True, timeout=20).stdout
        keep = [l.strip() for l in out.splitlines()
                if l.split(":")[0].strip() in ("Status", "Next Run Time", "Last Run Time", "Last Result", "Task To Run")]
        print("\nSchedule: " + (" | ".join(keep) if keep else "NOT FOUND - run schedule_daily"))
    except Exception as e:
        print(f"\nSchedule: could not check ({type(e).__name__})")


def main(names: list[str]) -> int:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    log = open(LOG_DIR / f"{datetime.date.today()}.log", "a", encoding="utf-8")
    sys.stdout = sys.stderr = Tee(sys.__stdout__, log)
    print(f"\n##### Run started {datetime.datetime.now():%Y-%m-%d %H:%M} #####")

    keep_awake(True)
    targets = [n.lower() for n in names] or list(SCRAPERS)
    base.ensure_schema()
    failed = [n for n in targets if not run_one(n)]
    if failed:
        print(f"\nRetrying after a short break: {', '.join(failed)}")
        time.sleep(60)
        failed = [n for n in failed if not run_one(n)]

    print("\n=== Tagging new products ===")
    try:
        import tag
        tag.main([])
    except Exception as e:
        print(f"  tagging FAILED: {type(e).__name__}: {e}")
        traceback.print_exc(file=sys.stdout)

    log_schedule()
    keep_awake(False)
    ok = len(targets) - len(failed)
    print(f"\nDone: {ok}/{len(targets)} brands saved." + (f" Still failing: {', '.join(failed)}" if failed else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
