"""
Urban Outfitters (US) scraper.
UO has dedicated Best Sellers pages for women and men. Each page embeds its data in
<script id="urbnInitialPiniaState">: category.pages[N].wrapper.tiles (72 per page, ?page=N).
UO uses DataDome bot protection, so pages are loaded in a real browser.
"""
from __future__ import annotations

from .base import Item, polite_pause
from .browser import real_browser

BRAND, REGION = "Urban Outfitters", "US"
BASE = "https://www.urbanoutfitters.com"
IMG = "https://images.urbndata.com/is/image/UrbanOutfitters/{}?$xlarge$"
MAX_PER_LIST = 200
MAX_PAGES = 3

LISTS = [
    ("bestseller", "women", "/womens-best-sellers"),
    ("bestseller", "men",   "/mens-best-sellers"),
    ("new_in",     "women", "/womens-new-arrivals"),
    ("new_in",     "men",   "/mens-new-arrivals"),
]

EXTRACT_JS = """
() => {
  const el = document.getElementById('urbnInitialPiniaState');
  if (!el) return null;
  let j = JSON.parse(el.textContent); if (typeof j === 'string') j = JSON.parse(j);
  const pages = (j.category && j.category.pages) || {};
  const tiles = [];
  Object.keys(pages).sort((a, b) => a - b).forEach(k => (pages[k].wrapper.tiles || []).forEach(t => tiles.push(t)));
  return {
    totalPages: j.category ? j.category.totalPages : 1,
    tiles: tiles.filter(t => t.recordType === 'PRODUCT' && t.product).map(t => {
      const p = t.product, s = t.skuInfo || {};
      const slice = ((s.primarySlice || {}).sliceItems || []);
      const col = slice.find(c => c.code === t.faceOutColorCode) || slice[0] || {};
      return {
        id: p.productId, name: p.displayName, brand: p.brand, slug: p.productSlug,
        colorCode: t.faceOutColorCode, color: col.displayName || null,
        img: t.faceOutImage || p.defaultImage,
        list: s.listPriceLow, sale: s.salePriceLow, markdown: !!s.hasMarkdown,
        available: s.hasAvailableSku,
      };
    }),
  };
}
"""


def _to_item(p: dict, rank: int, list_type: str, gender: str) -> Item:
    return Item(
        external_id=str(p["id"]),
        name=(p.get("name") or "").strip(),
        rank=rank,
        list_type=list_type,
        gender=gender,
        price=p.get("list"),
        sale_price=p.get("sale") if p.get("markdown") and p.get("sale") else None,
        currency="USD",
        category=None,
        color=p.get("color"),
        url=f"{BASE}/shop/{p['slug']}?color={p.get('colorCode') or ''}" if p.get("slug") else None,
        image_url=IMG.format(p["img"]) if p.get("img") else None,
        in_stock=p.get("available"),
    )


def _load(page, url: str) -> dict | None:
    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    for _ in range(12):
        try:
            data = page.evaluate(EXTRACT_JS)
        except Exception:
            # the page sometimes redirects itself right after loading; wait and read the new page
            data = None
        if data and data["tiles"]:
            return data
        page.wait_for_timeout(1500)
    return None


def scrape() -> list[Item]:
    items: list[Item] = []
    with real_browser() as page:
        for list_type, gender, path in LISTS:
            prods, seen = [], set()
            for n in range(1, MAX_PAGES + 1):
                polite_pause()
                data = _load(page, f"{BASE}{path}" + (f"?page={n}" if n > 1 else ""))
                if not data:
                    if n == 1:
                        raise RuntimeError(f"No product data on {BASE}{path} (likely bot check)")
                    break
                new = [t for t in data["tiles"] if t["id"] not in seen]
                if not new:
                    break
                for t in new:
                    seen.add(t["id"]); prods.append(t)
                if n >= (data.get("totalPages") or 1) or len(prods) >= MAX_PER_LIST:
                    break
            prods = prods[:MAX_PER_LIST]
            items += [_to_item(p, i + 1, list_type, gender) for i, p in enumerate(prods)]
            print(f"  {gender:<6} {list_type:<11} {len(prods):>4} products")
    return items
