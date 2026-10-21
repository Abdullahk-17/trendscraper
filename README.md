# Trendscraper

Fashion trend intelligence for Pakistani brands. Every day it records what the
big UK and US trendsetters are selling (bestseller rank, price, markdowns,
stock and "sold" counts) and turns that history into trend analysis, a
dashboard and a monthly subscriber report.

KSBL Big Data Fundamentals & Analysis course project.

## Brands tracked

| Brand | Region | Lists | Extra signal |
|---|---|---|---|
| Zara | UK | New In (W/M), Bestsellers (M) | display order |
| Bershka | UK | Best sellers + New (W/M) | per-size availability, product tags |
| ASOS | UK | Selling Fast (W/M), Most Hyped (W), New In (W/M) | `isSellingFast` flag |
| Abercrombie & Fitch | US | Best Selling (units ordered) + New (W/M) | "N people purchased" |
| Urban Outfitters | US | Best Sellers + New Arrivals (W/M) | markdowns |
| American Eagle | US | Bestsellers + New Arrivals (W/M) | "N sold" |

H&M was dropped: it hard-blocks automated access.

## Pipeline

```
scrapers/*  ->  PostgreSQL (trendscraper db)  ->  analysis/  ->  dashboard + monthly PDF report
```

- `scrapers/` one module per brand; plain HTTP where allowed (Zara), a real
  Chrome session via Playwright where bot protection requires it
- `db/schema.sql` tables: `brands`, `products`, `snapshots` (daily time
  series), `product_tags`, `scrape_runs`
- `run.py` runs all scrapers (or one: `python run.py asos`) and logs each run

## Setup (Windows)

1. Install Python 3.12, Google Chrome and PostgreSQL
2. Double-click `setup.bat`: creates `.venv`, installs packages, creates the
   `trendscraper` database + `trend_user`, writes credentials to `.env`
3. Double-click `run.bat` to scrape, `status.bat` to see what's stored
4. Double-click `start_dashboard.bat` to open the web app at http://localhost:3000
   (needs Node.js LTS; first start installs packages)

## Web app (`web/`)

Next.js + TypeScript + Tailwind, reading Postgres directly (credentials from the root `.env`).
- `/` landing page: a 3D clothing rail (React Three Fiber) hung with today's real bestsellers
- `/dashboard` overview, bestseller boards, rising and proven sellers, product rank history
- `/api/img` image proxy so brand photos work as WebGL textures, with a drawn fallback swatch

`.env` (credentials) and `data/` (browser profile, debug output) are git-ignored.
