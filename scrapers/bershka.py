"""
Bershka UK scraper (replaces H&M, which hard-blocks automated access).
Bershka runs on Inditex's itxrest API:
  /itxrest/3/catalog/store/<store>/<catalog>/category/<cid>/product -> ordered productIds
  /itxrest/3/catalog/store/<store>/<catalog>/productsArray?productIds=...  -> product details
Category ids are looked up by name from the category tree each run.
Extras: per-size availability (sell-through) and product tags such as "Trench coat".
"""
from __future__ import annotations

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "Bershka", "UK"
BASE = "https://www.bershka.com"
STORE, CATALOG = 44009506, 40259534
API = f"/itxrest/3/catalog/store/{STORE}/{CATALOG}"
MAX_PER_LIST = 200
CHUNK = 40

# (list_type, gender, path of category names under WOMEN/MEN), with fallback ids from recon (Oct 2026)
LISTS = [
    ("bestseller", "women", ["WOMEN", "RECOMMENDED", "Best sellers"], 1010242586),
    ("bestseller", "men",   ["MEN", "RECOMMENDED", "Best sellers"],   1010242587),
    ("new_in",     "women", ["WOMEN", "DESTACADOS", "New"],           1010874639),
    ("new_in",     "men",   ["MEN", "Highlight", "New"],              1010874148),
]

FETCH_JS = """async (u) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u);
  return r.json();
}"""


def _find(tree: dict, names: list[str]) -> int | None:
    level = tree.get("categories") or []
    node = None
    for name in names:
        node = next((c for c in level if (c.get("name") or "").strip().lower() == name.lower()), None)
        if not node:
            return None
        level = node.get("subcategories") or []
    return node.get("id") if node else None


def _summary(p: dict) -> dict:
    subs = p.get("bundleProductSummaries") or []
    return subs[0] if subs else p


def _to_item(p: dict, rank: int, list_type: str, gender: str, cid: int) -> Item:
    s = _summary(p)
    detail = s.get("detail") or p.get("detail") or {}
    colors = detail.get("colors") or []
    col = colors[0] if colors else {}
    sizes = col.get("sizes") or []
    prices = [int(z["price"]) for z in sizes if z.get("price")]
    olds = [int(z["oldPrice"]) for z in sizes if z.get("oldPrice")]
    price = min(prices) / 100 if prices else None
    old = min(olds) / 100 if olds else None
    buyable = [z for z in sizes if z.get("isBuyable")]
    img = None
    for x in (detail.get("xmedia") or []):
        for it in x.get("xmediaItems") or []:
            for m in it.get("medias") or []:
                img = (m.get("extraInfo") or {}).get("deliveryUrl")
                if img:
                    break
            if img: break
        if img: break
    slug = p.get("productUrl") or ""
    return Item(
        external_id=str(p["id"]),
        name=(p.get("nameEn") or p.get("name") or "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=old if old and price and old > price else price,
        sale_price=price if old and price and old > price else None,
        currency="GBP",
        category=p.get("subFamilyNameEN") or p.get("familyNameEN"),
        color=col.get("name") or ((p.get("bundleColors") or [{}])[0].get("name")),
        url=f"{BASE}/gb/{slug.rsplit('-', 1)[0]}-c{cid}p{p['id']}.html" if slug else None,
        image_url=img,
        in_stock=bool(buyable) if sizes else None,
        sizes_total=len(sizes) or None,
        sizes_in_stock=len(buyable) if sizes else None,
    )


def scrape() -> list[Item]:
    items: list[Item] = []
    with real_browser() as page:
        page.goto(f"{BASE}/gb/", wait_until="domcontentloaded", timeout=60000)
        try:
            page.wait_for_load_state("networkidle", timeout=20000)   # homepage redirects once on first visit
        except Exception:
            pass
        polite_pause(3, 5)

        def fetch(u):
            for attempt in range(4):
                try:
                    return page.evaluate(FETCH_JS, u)
                except Exception as e:
                    if "context was destroyed" not in str(e) and "navigation" not in str(e).lower() or attempt == 3:
                        raise
                    page.wait_for_load_state("domcontentloaded", timeout=30000)
                    page.wait_for_timeout(2000)
        tree = fetch(f"/itxrest/2/catalog/store/{STORE}/{CATALOG}/category?languageId=-1&typeCatalog=1&appId=1")
        for list_type, gender, names, fallback in LISTS:
            cid = _find(tree, names) or fallback
            polite_pause()
            ids = (fetch(f"{API}/category/{cid}/product?showProducts=false&languageId=-1&appId=1")
                   .get("productIds") or [])[:MAX_PER_LIST]
            prods: dict[int, dict] = {}
            for i in range(0, len(ids), CHUNK):
                polite_pause(1, 2)
                chunk = ids[i:i + CHUNK]
                data = fetch(f"{API}/productsArray?productIds={'%2C'.join(map(str, chunk))}"
                             f"&languageId=-1&appId=1&categoryId={cid}")
                for p in data.get("products") or []:
                    if p.get("id") is not None:      # the API occasionally returns placeholder entries
                        prods[p["id"]] = p
            ordered = [prods[i] for i in ids if i in prods and prods[i].get("name")]
            items += [_to_item(p, r + 1, list_type, gender, cid) for r, p in enumerate(ordered)]
            print(f"  {gender:<6} {list_type:<11} {len(ordered):>4} products  (category {cid})")
    return items
