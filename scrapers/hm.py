"""
H&M UK scraper.
H&M listing pages are server-rendered (Next.js). All product data for a page sits in the
<script id="__NEXT_DATA__"> JSON block: 36 products per page, ?page=N for more.
The default sort on "view all" is H&M's popularity ranking, so we use it as the bestseller list.
Each product includes stock per size, which gives a sell-through signal over time.
"""
from __future__ import annotations

import json
import math

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "H&M", "UK"
BASE = "https://www2.hm.com"
MAX_PER_LIST = 200
PAGE_SIZE = 36

LISTS = [
    ("bestseller", "women", "/en_gb/ladies/shop-by-product/view-all.html"),
    ("bestseller", "men",   "/en_gb/men/shop-by-product/view-all.html"),
    ("new_in",     "women", "/en_gb/ladies/new-arrivals/view-all.html"),
    ("new_in",     "men",   "/en_gb/men/new-arrivals/view-all.html"),
]



def _page(page_obj, path: str, page: int) -> list[dict]:
    url = f"{BASE}{path}" + (f"?page={page}" if page > 1 else "")
    page_obj.goto(url, wait_until="domcontentloaded", timeout=45000)
    try:
        # H&M first serves a bot-check page that reloads itself; wait for the real page
        page_obj.wait_for_selector("script#__NEXT_DATA__", state="attached", timeout=45000)
    except Exception as e:
        _save_debug(page_obj, "hm")
        raise RuntimeError(f"No product data on {url} (bot check did not clear: {type(e).__name__})")
    raw = None
    for _ in range(3):   # the page may still be reloading right after the bot check
        try:
            raw = page_obj.evaluate("document.getElementById('__NEXT_DATA__')?.textContent")
            if raw:
                break
        except Exception:
            pass
        page_obj.wait_for_timeout(2000)
    if not raw:
        raise RuntimeError(f"No product data on {url} (page did not finish loading)")
    data = json.loads(raw)
    listing = (data["props"]["pageProps"].get("plpProps") or {}) \
        .get("productListingSectionProps", {}).get("productListingData", {})
    return listing.get("hits", [])


def _save_debug(page_obj, name: str) -> None:
    """Save a screenshot + HTML of what the browser was showing, for diagnosing blocks."""
    from pathlib import Path
    d = Path(__file__).resolve().parent.parent / "data" / "debug"
    d.mkdir(parents=True, exist_ok=True)
    try:
        page_obj.screenshot(path=str(d / f"{name}.png"))
        (d / f"{name}.html").write_text(page_obj.content(), encoding="utf-8")
    except Exception:
        pass


def _price(hit: dict) -> tuple[float | None, float | None]:
    regular = sale = None
    for p in hit.get("prices") or []:
        if p.get("priceType") == "whitePrice":
            regular = p.get("price")
        elif p.get("priceType") == "redPrice":      # red = markdown; yellow = member-only, ignored
            sale = p.get("price")
    return regular, sale


def _category(raw: str | None) -> str | None:
    # "ladies_jacketscoats_jackets" -> "Jackets"
    if not raw:
        return None
    return raw.split("_")[-1].replace("-", " ").title()


def _to_item(hit: dict, rank: int, list_type: str, gender: str) -> Item:
    regular, sale = _price(hit)
    sizes = hit.get("sizes") or []
    in_stock_sizes = sum(1 for s in sizes if (s.get("stock") or 0) > 0)
    return Item(
        external_id=str(hit["articleCode"]),
        name=hit.get("title", "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=regular,
        sale_price=sale,
        currency="GBP",
        category=_category(hit.get("category")),
        color=(hit.get("productColor") or {}).get("colorName"),
        url=BASE + hit["pdpUrl"] if hit.get("pdpUrl", "").startswith("/") else hit.get("pdpUrl"),
        image_url=hit.get("imageProductSrc") or hit.get("imageModelSrc"),
        in_stock=in_stock_sizes > 0 if sizes else None,
        sizes_total=len(sizes) or None,
        sizes_in_stock=in_stock_sizes if sizes else None,
    )


def scrape() -> list[Item]:
    with real_browser() as page_obj:
        page_obj.goto(f"{BASE}/en_gb/index.html", wait_until="domcontentloaded", timeout=45000)
        polite_pause(3, 5)
        return _scrape_lists(page_obj)


def _scrape_lists(s) -> list[Item]:
    items: list[Item] = []
    for list_type, gender, path in LISTS:
        hits: list[dict] = []
        for page in range(1, math.ceil(MAX_PER_LIST / PAGE_SIZE) + 1):
            polite_pause()
            batch = _page(s, path, page)
            if not batch:
                break
            hits += batch
        hits = hits[:MAX_PER_LIST]
        items += [_to_item(h, i + 1, list_type, gender) for i, h in enumerate(hits)]
        print(f"  {gender:<6} {list_type:<11} {len(hits):>4} products")
    return items
