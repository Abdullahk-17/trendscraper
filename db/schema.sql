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
