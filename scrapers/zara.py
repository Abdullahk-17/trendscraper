"""
Zara UK scraper.
Zara's site loads products from JSON endpoints:
  /uk/en/categories?ajax=true            -> full category tree
  /uk/en/category/<id>/products?ajax=true -> products in a category, in display order
Category ids change between seasons, so we look them up by their SEO keyword each run.
"""
from __future__ import annotations

from .base import Item, make_session, polite_pause

BRAND, REGION = "Zara", "UK"
BASE = "https://www.zara.com"
LOCALE = "/uk/en"
MAX_PER_LIST = 200

# (list_type, gender, seo keywords to try in order)
LISTS = [
    ("new_in",     "women", ["woman-new-in", "woman-creativity-newin", "woman-highlight-new"]),
    ("new_in",     "men",   ["man-new-in", "man-novelty-collection"]),
    ("bestseller", "men",   ["man-must-have"]),
    ("bestseller", "women", ["woman-must-have", "woman-best-sellers", "woman-bestsellers"]),
]


def _walk(cats):
    for c in cats or []:
        yield c
        yield from _walk(c.get("subcategories"))


def _category_ids(tree: dict, keyword: str) -> list[int]:
    ids = []
    for c in _walk(tree.get("categories")):
        if (c.get("seo") or {}).get("keyword") == keyword:
            ids.append(c.get("redirectCategoryId") or c["id"])
    return list(dict.fromkeys(ids))


def _products(session, category_id: int) -> list[dict]:
    r = session.get(f"{BASE}{LOCALE}/category/{category_id}/products?ajax=true", timeout=30)
    r.raise_for_status()
    out = []
    for g in r.json().get("productGroups", []):
        for el in g.get("elements", []):
            for cc in el.get("commercialComponents", []):
                if cc.get("type") == "Product" and cc.get("name"):
                    out.append(cc)
    return out


def _image(cc: dict) -> str | None:
    colors = (cc.get("detail") or {}).get("colors") or []
    media = (colors[0].get("xmedia") if colors else None) or cc.get("xmedia") or []
    for m in media:
        url = (m.get("extraInfo") or {}).get("deliveryUrl") or m.get("url")
        if url:
            return url.replace("&w={width}", "")
    return None


def _to_item(cc: dict, rank: int, list_type: str, gender: str) -> Item:
    colors = (cc.get("detail") or {}).get("colors") or []
    seo = cc.get("seo") or {}
    url = None
    if seo.get("keyword") and seo.get("seoProductId"):
        url = f"{BASE}{LOCALE}/{seo['keyword']}-p{seo['seoProductId']}.html?v1={cc['id']}"
    price = cc.get("price")
    old = cc.get("oldPrice")
    return Item(
        external_id=str(cc["id"]),
        name=cc["name"].strip().title(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=(old or price) / 100 if (old or price) else None,
        sale_price=price / 100 if old and price else None,
        currency="GBP",
        category=(cc.get("familyName") or "").title() or None,
        color=colors[0].get("name") if colors else None,
        url=url,
        image_url=_image(cc),
    )


def scrape() -> list[Item]:
    s = make_session(f"{BASE}{LOCALE}/")
    s.get(f"{BASE}{LOCALE}/", timeout=30)          # pick up cookies like a normal visitor
    polite_pause()
    tree = s.get(f"{BASE}{LOCALE}/categories?ajax=true", timeout=30).json()

    items: list[Item] = []
    for list_type, gender, keywords in LISTS:
        found = False
        for kw in keywords:
            for cid in _category_ids(tree, kw):
                polite_pause()
                prods = _products(s, cid)
                if prods:
                    prods = prods[:MAX_PER_LIST]
                    items += [_to_item(p, i + 1, list_type, gender) for i, p in enumerate(prods)]
                    print(f"  {gender:<6} {list_type:<11} {len(prods):>4} products  (category {cid}, '{kw}')")
                    found = True
                    break
            if found:
                break
        if not found:
            print(f"  {gender:<6} {list_type:<11}  -- no list on site right now")
    return items
