"""
Tag products so trends can be measured across brands.
    python tag.py            -> tag every product that hasn't been tagged yet (+ photo colour for up to 600)
    python tag.py --retag    -> re-run name tagging for all products (after improving the taxonomy)
    python tag.py --images N -> measure photo colour for up to N products this run
Runs automatically at the end of run.py.
"""
from __future__ import annotations

import sys
import time
from concurrent.futures import ThreadPoolExecutor

from analysis.taxonomy import tag_name
from db.connection import get_conn

IMAGE_LIMIT_DEFAULT = 1500


def tag_names(retag: bool = False) -> int:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, color, category FROM products" + ("" if retag else " WHERE tagged_at IS NULL")
        ).fetchall()
        with conn.cursor() as cur:
            for pid, name, colour, category in rows:
                cur.execute("DELETE FROM product_tags WHERE product_id = %s AND source = 'name'", (pid,))
                for tag_type, value in tag_name(name, colour, category):
                    cur.execute(
                        "INSERT INTO product_tags (product_id, tag_type, tag_value, source) VALUES (%s,%s,%s,'name') "
                        "ON CONFLICT DO NOTHING", (pid, tag_type, value))
                cur.execute("UPDATE products SET tagged_at = now() WHERE id = %s", (pid,))
        conn.commit()
    return len(rows)


def _fetch(url: str) -> bytes | None:
    from curl_cffi import requests
    try:
        origin = "/".join(url.split("/")[:3]) + "/"
        r = requests.get(url, impersonate="chrome", timeout=20, headers={"Referer": origin})
        if r.status_code == 200 and r.headers.get("content-type", "").startswith("image"):
            return r.content
    except Exception:
        pass
    return None


def _measure(row):
    from analysis.image_color import dominant_colour, family
    pid, url = row
    data = _fetch(url)
    if not data:
        return pid, None, None
    try:
        hx = dominant_colour(data)
    except Exception:
        hx = None
    return pid, hx, family(hx) if hx else None


def tag_images(limit: int) -> tuple[int, int]:
    """Measure photo colour for products on today's lists first (they matter most)."""
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT p.id, p.image_url FROM products p
               WHERE p.image_url IS NOT NULL AND p.image_checked_at IS NULL
               ORDER BY p.last_seen DESC, p.id DESC LIMIT %s""", (limit,)).fetchall()
    if not rows:
        return 0, 0
    found = 0
    with ThreadPoolExecutor(max_workers=6) as pool, get_conn() as conn:
        with conn.cursor() as cur:
            for i, (pid, hx, fam) in enumerate(pool.map(_measure, rows), 1):
                cur.execute("UPDATE products SET image_hex = %s, image_checked_at = now() WHERE id = %s", (hx, pid))
                if fam:
                    found += 1
                    cur.execute("DELETE FROM product_tags WHERE product_id = %s AND source = 'image'", (pid,))
                    cur.execute(
                        "INSERT INTO product_tags (product_id, tag_type, tag_value, source) "
                        "VALUES (%s,'photo_colour',%s,'image') ON CONFLICT DO NOTHING", (pid, fam))
                if i % 100 == 0:
                    conn.commit()
                    print(f"  photos checked: {i}/{len(rows)}")
        conn.commit()
    return len(rows), found


def main(argv: list[str]) -> None:
    t0 = time.time()
    n = tag_names(retag="--retag" in argv)
    print(f"  name tags written for {n} products")
    limit = IMAGE_LIMIT_DEFAULT
    if "--images" in argv:
        limit = int(argv[argv.index("--images") + 1])
    if limit:
        checked, found = tag_images(limit)
        print(f"  photo colour measured for {found} of {checked} photos")
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT tag_type, count(DISTINCT product_id) FROM product_tags GROUP BY 1 ORDER BY 2 DESC").fetchall()
        total = conn.execute("SELECT count(*) FROM products").fetchone()[0]
    print("  coverage: " + ", ".join(f"{t} {100 * c // max(total, 1)}%" for t, c in rows))
    print(f"  tagging took {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main(sys.argv[1:])
