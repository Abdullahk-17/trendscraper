# Trendrail

**Using daily bestseller data from international retailers to support trend decisions for local fashion brands**

Abdullah Khan and Karan Kumar · KSBL · Big Data Fundamentals and Analysis · Instructor: M. Fahad · December 2026

Trendrail collects the bestseller and new-in lists of five international retailers every day (Zara and ASOS in London;
Abercrombie & Fitch, Urban Outfitters and American Eagle in New York), stores them in PostgreSQL, tags every product by
garment, fit, fabric, print and colour (colour measured from the product photo), and turns the data into trend analysis
for Pakistani fashion brands through a web dashboard and PDF reports.

**Repository:** https://github.com/Abdullahk-17/trendscraper

## What is in this folder

| Folder or file | Contents |
|---|---|
| `paper/` | Architecture and process-flow diagrams (the research paper itself is submitted separately) |
| `paper/sample_pdfs/` | Dashboard reports exported from the website (design trends, design briefs, brand, category, monthly report) |
| `scrapers/` | One scraper per retailer (`zara.py` uses curl_cffi; the others use Playwright with Chrome) |
| `run.py`, `run.bat` | Runs all scrapers with time limits, retries and logging (`run.bat zara` runs one) |
| `demo_scrape.py`, `RUN_SCRAPER_LIVE.bat` | Live one-retailer scrape for demonstration |
| `db/schema.sql` | All tables, keys and views |
| `analysis/taxonomy.py`, `analysis/image_color.py` | Tagging from product names; colour from photos (k-means) |
| `tag.py` | Applies the tags after each run |
| `spark_demo.py`, `run_spark.bat` | The same analysis on Apache Spark (local mode, Spark SQL, Web UI at localhost:4040) |
| `web/` | Website and dashboard (Next.js) |
| `data/export/db/` | The collected data as CSV files, ready to load |
| `data/logs/` | Daily run logs |
| `trendrail_demo_queries.sql` | Ready-made SQL queries for pgAdmin |

## The data

| Table | Rows | One row is |
|---|---|---|
| snapshots | 108,450 | one product on one list on one day |
| products | 25,580 | one unique product |
| product_tags | 129,123 | one tag on one product |
| scrape_runs | 300 | one retailer's run on one day |
| brands | 7 (5 active) | one retailer |

Collected over 37 days (October to December 2026). The paper reports the study window of 20 October to 6 December
(32 days, 86,850 list entries, about 21,300 products).

## How to run it

1. Install **PostgreSQL 18** (port 5433, or note your port), **Python 3.12** (tick "Add to PATH") and **Node.js LTS**.
2. Run **`setup.bat`**. It creates the Python environment, installs the packages and asks for the PostgreSQL password,
   then creates the `trendscraper` database and writes a local `.env` file (the real `.env` is not included).
3. Run **`RESTORE_DATA.bat`** to load the collected data from `data/export/db`.
4. Run **`start_dashboard.bat`**. The site opens at http://localhost:3000.

Useful pages: `/dashboard/designs` (design trends), `/pricing`, `/admin/system` (technical walkthrough),
`/admin/demo` (view the site as a visitor or as any plan).

To collect fresh data: `run.bat` (all retailers) or `RUN_SCRAPER_LIVE.bat` (one retailer, live).
