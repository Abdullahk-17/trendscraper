-- Trend Scraper schema (safe to re-run)

CREATE TABLE IF NOT EXISTS brands (
    id          SERIAL PRIMARY KEY,
    name        TEXT NOT NULL,
    region      TEXT NOT NULL,            -- UK / US
    base_url    TEXT NOT NULL,
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (name, region)
);

-- One row per unique product (per brand)
CREATE TABLE IF NOT EXISTS products (
    id           BIGSERIAL PRIMARY KEY,
    brand_id     INT NOT NULL REFERENCES brands(id),
    external_id  TEXT NOT NULL,           -- the brand's own product id / SKU
    name         TEXT NOT NULL,
    gender       TEXT,                    -- men / women / unisex
    category     TEXT,                    -- dresses, jeans, jackets ...
    color        TEXT,                    -- colour as named by the brand
    url          TEXT,
    image_url    TEXT,
    first_seen   DATE NOT NULL DEFAULT CURRENT_DATE,
    last_seen    DATE NOT NULL DEFAULT CURRENT_DATE,
    UNIQUE (brand_id, external_id)
);

-- One row per product, per list, per day: this is the time series
CREATE TABLE IF NOT EXISTS snapshots (
    id             BIGSERIAL PRIMARY KEY,
    product_id     BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    snapshot_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    scraped_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    list_type      TEXT NOT NULL,         -- bestseller / new_in / featured
    gender         TEXT NOT NULL,         -- men / women
    rank           INT,                   -- position on the list (1 = top)
    price          NUMERIC(10,2),
    sale_price     NUMERIC(10,2),
    currency       TEXT,
    in_stock       BOOLEAN,
    sizes_total    INT,
    sizes_in_stock INT,
    UNIQUE (product_id, snapshot_date, list_type, gender)
);

-- Attributes from image tagging (colour family, print, silhouette ...)
CREATE TABLE IF NOT EXISTS product_tags (
    product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    tag_type    TEXT NOT NULL,            -- color_family / print / silhouette / fabric / neckline
    tag_value   TEXT NOT NULL,
    source      TEXT NOT NULL DEFAULT 'vision',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (product_id, tag_type, tag_value)
);

-- Log of every scraper run (useful for debugging and for the course report)
CREATE TABLE IF NOT EXISTS scrape_runs (
    id           BIGSERIAL PRIMARY KEY,
    brand_id     INT REFERENCES brands(id),
    started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at  TIMESTAMPTZ,
    status       TEXT NOT NULL DEFAULT 'running',   -- running / ok / failed
    items_found  INT DEFAULT 0,
    error        TEXT
);

CREATE INDEX IF NOT EXISTS idx_snapshots_date     ON snapshots (snapshot_date);
CREATE INDEX IF NOT EXISTS idx_snapshots_product  ON snapshots (product_id);
CREATE INDEX IF NOT EXISTS idx_products_brand     ON products (brand_id);

INSERT INTO brands (name, region, base_url) VALUES
    ('Zara',                'UK', 'https://www.zara.com/uk/'),
    ('H&M',                 'UK', 'https://www2.hm.com/en_gb/'),
    ('ASOS',                'UK', 'https://www.asos.com/'),
    ('Abercrombie & Fitch', 'US', 'https://www.abercrombie.com/shop/us'),
    ('Urban Outfitters',    'US', 'https://www.urbanoutfitters.com/'),
    ('American Eagle',      'US', 'https://www.ae.com/us/en')
ON CONFLICT (name, region) DO NOTHING;

-- v2: "N people purchased" count some brands show (Abercrombie)
ALTER TABLE snapshots ADD COLUMN IF NOT EXISTS purchases_shown INT;

-- v3: H&M replaced by Bershka (H&M blocks automated access)
INSERT INTO brands (name, region, base_url) VALUES ('Bershka', 'UK', 'https://www.bershka.com/gb/')
ON CONFLICT (name, region) DO NOTHING;
UPDATE brands SET active = FALSE WHERE name = 'H&M';

-- v4: tagging. image_hex = garment colour measured from the photo; tagged_at = when tags were written
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_hex TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS tagged_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_checked_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_tags_type_value ON product_tags (tag_type, tag_value);

-- v5: analysis views ------------------------------------------------------------------------
-- One colour per product: the colour measured from the photo when we have it, else the brand's colour name
CREATE OR REPLACE VIEW v_product_tags AS
SELECT product_id, tag_type, tag_value FROM product_tags
WHERE tag_type NOT IN ('colour', 'photo_colour')
UNION ALL
(SELECT DISTINCT ON (product_id) product_id, 'colour', tag_value
 FROM product_tags
 WHERE tag_type IN ('colour', 'photo_colour')
 ORDER BY product_id, (tag_type = 'photo_colour') DESC);   -- one pass, no per-row subqueries

-- Daily share of each tag on each list: "barrel was 9% of Zara women's new-in on 21 Oct"
CREATE OR REPLACE VIEW v_tag_daily AS
SELECT s.snapshot_date, s.region, s.brand, s.list_type, s.gender, t.tag_type, t.tag_value,
       count(*) AS n, s.list_size,
       avg(1.0 / s.rank) AS rank_weight             -- items near the top count more
FROM (SELECT s.product_id, s.snapshot_date, s.list_type, s.gender, s.rank, b.region, b.name AS brand,
             count(*) OVER (PARTITION BY s.snapshot_date, b.id, s.list_type, s.gender) AS list_size
      FROM snapshots s JOIN products p ON p.id = s.product_id JOIN brands b ON b.id = p.brand_id AND b.active) s
JOIN v_product_tags t ON t.product_id = s.product_id
GROUP BY 1, 2, 3, 4, 5, 6, 7, s.list_size;

-- v6: Bershka dropped (its site is unreachable too often on the daily run); history kept but hidden
UPDATE brands SET active = FALSE WHERE name = 'Bershka';

-- v7: subscriptions bought through the website's demo checkout
CREATE TABLE IF NOT EXISTS subscriptions (
    id             SERIAL PRIMARY KEY,
    plan_id        TEXT NOT NULL,
    billing        TEXT NOT NULL DEFAULT 'monthly',
    amount_pkr     INT  NOT NULL,
    brand_name     TEXT NOT NULL,
    contact_name   TEXT NOT NULL,
    email          TEXT NOT NULL,
    phone          TEXT,
    city           TEXT,
    payment_method TEXT NOT NULL,
    status         TEXT NOT NULL DEFAULT 'active',
    started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    renews_at      TIMESTAMPTZ NOT NULL
);
