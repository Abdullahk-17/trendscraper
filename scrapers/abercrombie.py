"""
Abercrombie & Fitch scraper.
Category pages embed their data in window['APOLLO_STATE__catalog-mfe-web-service-CategoryPageFrontEnd-config'].
- ?sort=metricorderedunits is A&F's "Best Selling" sort = ranked by units ordered (real sales ranking)
- each product carries socialProofMessage, e.g. "431 people purchased"
- 90 products per page, &start=90 for the next page
From Pakistan the US store (/shop/us) redirects to the international store (/shop/wd, USD prices),
so we use /shop/wd directly. The range is essentially the same as the US site.
"""
from __future__ import annotations

import re

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "Abercrombie & Fitch", "US"
BASE = "https://www.abercrombie.com"
IMG = "https://img.abercrombie.com/is/image/anf/{}?policy=product-large"
MAX_PER_LIST = 180
PAGE_SIZE = 90

LISTS = [
    ("bestseller", "women", "/shop/wd/womens?sort=metricorderedunits"),
    ("bestseller", "men",   "/shop/wd/mens?sort=metricorderedunits"),
    ("new_in",     "women", "/shop/wd/womens-new-arrivals"),
    ("new_in",     "men",   "/shop/wd/mens-new-arrivals"),
]

EXTRACT_JS = """
() => {
  const key = Object.keys(window).find(k => k.startsWith('APOLLO_STATE__catalog-mfe-web-service-CategoryPageFrontEnd'));
  if (!key) return null;
  const st = window[key].CACHE, rq = st.ROOT_QUERY;
  const ck = Object.keys(rq).find(k => k.startsWith('category('));
  if (!ck) return null;
  const cat = rq[ck];
  const pk = Object.keys(cat).find(k => k.startsWith('products('));
  return (cat[pk] || []).map(r => {
    const p = st[r.__ref] || {};
    const sw = p.swatchList && p.swatchList[0] ? st[p.swatchList[0].__ref] : null;
    return {
      id: p.id, name: p.name, url: p.productPageUrl,
      price: p.price ? p.price.originalPrice : null,
      sale: p.price ? p.price.discountPrice : null,
      img: p.imageSet ? (p.imageSet.prodImage || p.imageSet.modelImage) : null,
      color: sw ? sw.name : null,
      social: p.socialProofMessage || null,
      available: p.onlineAvailability,
    };
  });
}
"""


def _money(text) -> float | None:
    if not text:
        return None
    m = re.search(r"[\d,]+(?:\.\d+)?", str(text))
    return float(m.group().replace(",", "")) if m else None


def _purchases(text) -> int | None:
    m = re.search(r"([\d,]+)\s+people", text or "")
    return int(m.group(1).replace(",", "")) if m else None


def _to_item(p: dict, rank: int, list_type: str, gender: str) -> Item:
    regular, sale = _money(p.get("price")), _money(p.get("sale"))
    url = p.get("url") or ""
    return Item(
        external_id=str(p["id"]),
        name=(p.get("name") or "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=regular,
        sale_price=sale if sale and regular and sale < regular else None,
        currency="USD",
        category=None,
        color=p.get("color"),
        url=BASE + url.split("&afsource")[0] if url.startswith("/") else url or None,
        image_url=IMG.format(p["img"]) if p.get("img") else None,
        in_stock=p.get("available"),
        purchases_shown=_purchases(p.get("social")),
    )


def scrape() -> list[Item]:
    items: list[Item] = []
    with real_browser() as page:
        for list_type, gender, path in LISTS:
            prods: list[dict] = []
            for start in range(0, MAX_PER_LIST, PAGE_SIZE):
                sep = "&" if "?" in path else "?"
                url = f"{BASE}{path}" + (f"{sep}start={start}&rows={PAGE_SIZE}" if start else "")
                polite_pause()
                page.goto(url, wait_until="domcontentloaded", timeout=60000)
                batch = None
                for _ in range(10):            # wait for the page's data to be ready
                    batch = page.evaluate(EXTRACT_JS)
                    if batch:
                        break
                    page.wait_for_timeout(1500)
                if not batch:
                    if start == 0:
                        raise RuntimeError(f"No product data on {url}")
                    break
                prods += [b for b in batch if b.get("id") and b.get("name")]
            # same product can appear in two colours with the same id; keep first (best rank)
            seen, unique = set(), []
            for p in prods:
                if p["id"] not in seen:
                    seen.add(p["id"]); unique.append(p)
            unique = unique[:MAX_PER_LIST]
            items += [_to_item(p, i + 1, list_type, gender) for i, p in enumerate(unique)]
            print(f"  {gender:<6} {list_type:<11} {len(unique):>4} products")
    return items
