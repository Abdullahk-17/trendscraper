"""Save ready-made PDF reports from the running website (localhost:3000) to Desktop\\Trendrail_Sample_PDFs.
Start the website first (START_TRENDRAIL_DEMO). Uses a Premium demo subscription so every panel is unlocked."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from db.connection import get_conn

BASE = "http://localhost:3000"
desk = Path.home() / "OneDrive" / "Desktop"
OUT = (desk if desk.exists() else Path.home() / "Desktop") / "Trendrail_Sample_PDFs"
OUT.mkdir(parents=True, exist_ok=True)

with get_conn() as conn:
    conn.execute("""CREATE TABLE IF NOT EXISTS subscriptions (id SERIAL PRIMARY KEY, plan_id TEXT NOT NULL, billing TEXT NOT NULL DEFAULT 'monthly',
        amount_pkr INT NOT NULL, brand_name TEXT NOT NULL, contact_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT, city TEXT,
        payment_method TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', started_at TIMESTAMPTZ NOT NULL DEFAULT now(), renews_at TIMESTAMPTZ NOT NULL)""")
    row = conn.execute("SELECT id FROM subscriptions WHERE email='demo-premium@trendrail.pk' AND status='active' ORDER BY id LIMIT 1").fetchone()
    if not row:
        row = conn.execute("""INSERT INTO subscriptions (plan_id, billing, amount_pkr, brand_name, contact_name, email, payment_method, renews_at)
            VALUES ('premium','monthly',24900,'Demo brand (Premium)','Project demo','demo-premium@trendrail.pk','demo', now() + interval '1 month') RETURNING id""").fetchone()
    conn.commit()
sub_id = str(row[0])


def settle(page):
    page.wait_for_load_state("domcontentloaded")
    h = page.evaluate("document.body.scrollHeight")
    for y in range(0, h + 800, 600):
        page.evaluate(f"window.scrollTo(0, {y})"); page.wait_for_timeout(150)
    try:
        page.wait_for_load_state("networkidle", timeout=30000)
    except Exception:
        pass
    page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(2500)


with sync_playwright() as p:
    try:
        b = p.chromium.launch(channel="chrome", headless=True)
    except Exception:
        b = p.chromium.launch(headless=True)
    ctx = b.new_context(viewport={"width": 1240, "height": 1754})
    ctx.add_cookies([{"name": "tr_sub", "value": sub_id, "url": BASE}])
    page = ctx.new_page()
    page.goto(BASE + "/dashboard/designs", timeout=90000)
    settle(page)
    links = page.eval_on_selector_all("a[href^='/dashboard/designs/']", "els => [...new Set(els.map(e => e.getAttribute('href')))]")[:3]
    jobs = [("01_Design_trends", "/dashboard/designs")] + [
        (f"0{i + 2}_Design_brief_{h.split('~')[1]}_{h.split('~')[2]}", h) for i, h in enumerate(links)] + [
        ("05_Brand_Zara", "/dashboard/brands/zara"),
        ("06_Category_jeans", "/dashboard/categories/jeans"),
        ("07_Monthly_report", "/account/report"),
    ]
    for name, path in jobs:
        try:
            page.goto(BASE + path, timeout=90000)
            settle(page)
            f = OUT / f"{name}.pdf"
            page.pdf(path=str(f), format="A4", print_background=True, margin={"top": "12mm", "bottom": "12mm", "left": "10mm", "right": "10mm"})
            print("  saved", f.name)
        except Exception as e:
            print("  [X]", name, e)
    b.close()
print("Done. PDFs are in", OUT)
