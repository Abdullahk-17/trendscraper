"""
ASOS UK scraper.
ASOS listing pages call a JSON search API:
  /api/product/search/v2/categories/<cid>?offset=0&limit=200&store=COM&currency=GBP&country=GB&lang=en-GB
We open asos.com in a real browser once (to pass the bot check) and call the API from inside the page.
"Selling Fast" lists are ASOS's own bestseller signal; each product also carries an isSellingFast flag.
Campaign list ids (the 5xxxx ones) can change; if a list comes back empty, re-check the id on the site.
"""
from __future__ import annotations

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "ASOS", "UK"
BASE = "https://www.asos.com"
MAX_PER_LIST = 200

LISTS = [
    ("bestseller", "women", 51126),   # New In: Selling Fast (women)
    ("bestseller", "men",   51137),   # New In: Selling Fast (men)
    ("featured",   "women", 51674),   # Your Most Hyped (women)
    ("new_in",     "women", 2623),    # New In: Clothing (women)
    ("new_in",     "men",   6993),    # New In: Clothing (men)
]

API = ("/api/product/search/v2/categories/{cid}?offset=0&limit={limit}"
       "&store=COM&lang=en-GB&currency=GBP&country=GB&sizeSchema=UK")


def _fetch(page, cid: int) -> dict:
    return page.evaluate(
        "async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }",
        API.format(cid=cid, limit=MAX_PER_LIST),
    )


def _to_item(p: dict, rank: int, list_type: str, gender: str) -> Item:
    price = p.get("price") or {}
    current = (price.get("current") or {}).get("value")
    previous = (price.get("previous") or {}).get("value") or (price.get("rrp") or {}).get("value")
    marked_down = bool(price.get("isMarkedDown")) and previous
    img = p.get("imageUrl")
    return Item(
        external_id=str(p["id"]),
        name=(p.get("name") or "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=previous if marked_down else current,
        sale_price=current if marked_down else None,
        currency=price.get("currency") or "GBP",
        category=None,                          # ASOS gives no category per item; tagging fills it later
        color=p.get("colour"),
        url=f"{BASE}/{p['url']}" if p.get("url") else None,
        image_url=f"https://{img}" if img and not img.startswith("http") else img,
        in_stock=True,
    )


def scrape() -> list[Item]:
    items: list[Item] = []
    with real_browser() as page:
        page.goto(f"{BASE}/", wait_until="domcontentloaded", timeout=45000)
        polite_pause(3, 5)
        for list_type, gender, cid in LISTS:
            polite_pause()
            data = _fetch(page, cid)
            prods = (data.get("products") or [])[:MAX_PER_LIST]
            items += [_to_item(p, i + 1, list_type, gender) for i, p in enumerate(prods)]
            label = data.get("categoryName") or "?"
            print(f"  {gender:<6} {list_type:<11} {len(prods):>4} products  ('{label}', cid {cid})")
            if not prods:
                print(f"         ^ empty: ASOS may have retired list {cid}")
    return items
