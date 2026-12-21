"""Shared pieces for every brand scraper: HTTP session, item model, saving to Postgres."""
from __future__ import annotations

import random
import time
from dataclasses import dataclass
from typing import Optional

from curl_cffi import requests as cffi_requests

from db.connection import get_conn


@dataclass
class Item:
    external_id: str
    name: str
    rank: int
    list_type: str          # bestseller / new_in / featured
    gender: str             # men / women
    price: Optional[float] = None
    sale_price: Optional[float] = None
    currency: Optional[str] = None
    category: Optional[str] = None
    color: Optional[str] = None
    url: Optional[str] = None
    image_url: Optional[str] = None
    in_stock: Optional[bool] = None
    sizes_total: Optional[int] = None
    sizes_in_stock: Optional[int] = None
    purchases_shown: Optional[int] = None


def make_session(referer: str):
    """Browser-like HTTP session (impersonates Chrome's TLS fingerprint)."""
    s = cffi_requests.Session(impersonate="chrome")
    s.headers.update({
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "en-GB,en;q=0.9",
        "Referer": referer,
    })
    return s


def polite_pause(lo: float = 1.5, hi: float = 3.5) -> None:
    time.sleep(random.uniform(lo, hi))


def ensure_schema() -> None:
    """Apply db/schema.sql (idempotent) so new columns appear without re-running setup."""
    from pathlib import Path
    sql_text = (Path(__file__).resolve().parent.parent / "db" / "schema.sql").read_text(encoding="utf-8")
    with get_conn(autocommit=True) as conn:
        conn.execute(sql_text)


def start_run(brand: str, region: str) -> tuple[int, int]:
    with get_conn(autocommit=True) as conn:
        brand_id = conn.execute(
            "SELECT id FROM brands WHERE name=%s AND region=%s", (brand, region)).fetchone()[0]
        run_id = conn.execute(
            "INSERT INTO scrape_runs (brand_id) VALUES (%s) RETURNING id", (brand_id,)).fetchone()[0]
    return brand_id, run_id


def finish_run(run_id: int, status: str, items: int, error: str | None = None) -> None:
    with get_conn(autocommit=True) as conn:
        conn.execute(
            "UPDATE scrape_runs SET finished_at=now(), status=%s, items_found=%s, error=%s WHERE id=%s",
            (status, items, error, run_id))


def save_items(brand_id: int, items: list[Item]) -> int:
    """Upsert products and today's snapshot rows. Returns number of snapshot rows written."""
    written = 0
    with get_conn() as conn, conn.cursor() as cur:
        # a re-run on the same day replaces that day's lists instead of leaving stale rows behind
        for list_type, gender in {(it.list_type, it.gender) for it in items}:
            cur.execute(
                """DELETE FROM snapshots s USING products p
                   WHERE s.product_id = p.id AND p.brand_id = %s AND s.snapshot_date = CURRENT_DATE
                     AND s.list_type = %s AND s.gender = %s""",
                (brand_id, list_type, gender))
        for it in items:
            cur.execute(
                """
                INSERT INTO products (brand_id, external_id, name, gender, category, color, url, image_url)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (brand_id, external_id) DO UPDATE SET
                    name = EXCLUDED.name,
                    category = COALESCE(EXCLUDED.category, products.category),
                    color = COALESCE(EXCLUDED.color, products.color),
                    url = COALESCE(EXCLUDED.url, products.url),
                    image_url = COALESCE(EXCLUDED.image_url, products.image_url),
                    last_seen = CURRENT_DATE
                RETURNING id
                """,
                (brand_id, it.external_id, it.name, it.gender, it.category, it.color, it.url, it.image_url),
            )
            product_id = cur.fetchone()[0]
            cur.execute(
                """
                INSERT INTO snapshots (product_id, list_type, gender, rank, price, sale_price, currency, in_stock,
                                       sizes_total, sizes_in_stock, purchases_shown)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (product_id, snapshot_date, list_type, gender) DO UPDATE SET
                    rank = EXCLUDED.rank, price = EXCLUDED.price, sale_price = EXCLUDED.sale_price,
                    in_stock = EXCLUDED.in_stock, sizes_total = EXCLUDED.sizes_total,
                    sizes_in_stock = EXCLUDED.sizes_in_stock, purchases_shown = EXCLUDED.purchases_shown,
                    scraped_at = now()
                """,
                (product_id, it.list_type, it.gender, it.rank, it.price, it.sale_price, it.currency, it.in_stock,
                 it.sizes_total, it.sizes_in_stock, it.purchases_shown),
            )
            written += 1
        conn.commit()
    return written
