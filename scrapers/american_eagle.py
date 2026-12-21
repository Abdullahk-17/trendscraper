"""
American Eagle (US) scraper.
AE renders product tiles straight into the page (div[data-product-id]); there is no clean JSON feed.
Bestseller pages are short curated lists (~30 items). Tiles can show "Trending! N sold", stored
as purchases_shown. Akamai protects the site, so pages load in a real browser.
"""
from __future__ import annotations

import re

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "American Eagle", "US"
BASE = "https://www.ae.com"

LISTS = [
    ("bestseller", "women", "/us/en/c/women/bestsellers/brg_dyn_kk6r6txkiw"),
    ("bestseller", "men",   "/us/en/c/men/bestsellers/brg_dyn_q2quyg3luh"),
    ("new_in",     "women", "/us/en/c/women/new-arrivals/brg_dyn_hqya6u718b"),
    ("new_in",     "men",   "/us/en/c/men/new-arrivals/brg_dyn_fiqvft6w17"),
]

EXTRACT_JS = """
() => [...document.querySelectorAll('div[data-product-id]')].map(t => {
  const a = t.querySelector('a[href*="/p/"]');
  const img = t.querySelector('img');
  const prices = t.querySelector('[data-test-product-prices]');
  const list = t.querySelector('[data-test-list-price]');
  return {
    id: t.getAttribute('data-product-id'),
    url: a ? a.getAttribute('href') : null,
    name: img ? img.getAttribute('alt') : null,
    img: img ? img.getAttribute('src') : null,
    pricesText: prices ? prices.innerText : t.innerText,
    listText: list ? list.innerText : null,
    text: t.innerText,
  };
})
"""


def _money_all(text: str | None) -> list[float]:
    return [float(x.replace(",", "")) for x in re.findall(r"\$([\d,]+(?:\.\d+)?)", text or "")]


def _to_item(p: dict, rank: int, list_type: str, gender: str) -> Item:
    amounts = _money_all(p.get("pricesText"))
    list_price = (_money_all(p.get("listText")) or [None])[0]
    current = amounts[0] if amounts else None
    on_sale = list_price is not None and current is not None and current < list_price
    sold = re.search(r"([\d,]+)\s+sold", p.get("text") or "", re.I)
    img = p.get("img") or ""
    if img.startswith("//"):
        img = "https:" + img
    img = img or None
    # colour code is the last part of the id (0115_7656_970 -> 970); AE puts the colour name only on the product page
    return Item(
        external_id=p["id"],
        name=(p.get("name") or "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=list_price if on_sale else current,
        sale_price=current if on_sale else None,
        currency="USD",
        url=BASE + p["url"] if p.get("url", "").startswith("/") else p.get("url"),
        image_url=img,
        in_stock=True,
        purchases_shown=int(sold.group(1).replace(",", "")) if sold else None,
    )


def scrape() -> list[Item]:
    items: list[Item] = []
    with real_browser() as page:
        for list_type, gender, path in LISTS:
            polite_pause()
            page.goto(f"{BASE}{path}", wait_until="domcontentloaded", timeout=60000)
            try:
                page.wait_for_selector("div[data-product-id]", timeout=40000)
            except Exception:
                raise RuntimeError(f"No products on {BASE}{path} (likely bot check)")
            for _ in range(6):                     # let lazy tiles render
                page.mouse.wheel(0, 2500)
                page.wait_for_timeout(700)
            raw = page.evaluate(EXTRACT_JS)
            seen, prods = set(), []
            for p in raw:
                if p.get("id") and p.get("name") and p["id"] not in seen:
                    seen.add(p["id"]); prods.append(p)
            items += [_to_item(p, i + 1, list_type, gender) for i, p in enumerate(prods)]
            print(f"  {gender:<6} {list_type:<11} {len(prods):>4} products")
    return items
