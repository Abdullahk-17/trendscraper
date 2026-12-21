"""
Runs Apache Spark locally on the Trendscraper data.
Loads every daily snapshot from PostgreSQL into a Spark DataFrame, runs the trend analysis with Spark SQL,
and keeps the Spark Web UI open at http://localhost:4040 until you press Enter.
"""
import os, sys, webbrowser
from datetime import date
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("PYSPARK_PYTHON", sys.executable)
os.environ.setdefault("PYSPARK_DRIVER_PYTHON", sys.executable)

from pyspark.sql import SparkSession
from pyspark.sql.types import (StructType, StructField, LongType, StringType, DateType,
                               IntegerType, DoubleType)
from db.connection import get_conn

print("\n=== Starting Spark (local mode, all CPU cores) ===")
spark = (SparkSession.builder.appName("Trendscraper - fashion trend analysis")
         .master("local[*]").config("spark.ui.port", "4040")
         .config("spark.sql.shuffle.partitions", "8").getOrCreate())
spark.sparkContext.setLogLevel("ERROR")
print("Spark version:", spark.version)
print("Spark Web UI:  ", spark.sparkContext.uiWebUrl)

print("\n=== Loading data from PostgreSQL ===")
with get_conn() as c:
    snaps = c.execute("""
        SELECT s.product_id, s.snapshot_date, b.name, b.region, s.list_type, s.gender, s.rank,
               s.price::float8, s.sale_price::float8, s.currency, p.name, p.category
        FROM snapshots s JOIN products p ON p.id = s.product_id
        JOIN brands b ON b.id = p.brand_id AND b.active""").fetchall()
    tags = c.execute("SELECT product_id, tag_type, tag_value FROM v_product_tags").fetchall()

snap_schema = StructType([
    StructField("product_id", LongType()), StructField("snapshot_date", DateType()),
    StructField("brand", StringType()), StructField("region", StringType()),
    StructField("list_type", StringType()), StructField("gender", StringType()),
    StructField("rank", IntegerType()), StructField("price", DoubleType()),
    StructField("sale_price", DoubleType()), StructField("currency", StringType()),
    StructField("product_name", StringType()), StructField("category", StringType())])
tag_schema = StructType([StructField("product_id", LongType()), StructField("tag_type", StringType()),
                         StructField("tag_value", StringType())])

df = spark.createDataFrame(snaps, snap_schema).repartition(8).cache()
tg = spark.createDataFrame(tags, tag_schema).cache()
df.createOrReplaceTempView("snapshots")
tg.createOrReplaceTempView("tags")
print(f"snapshots: {df.count():,} rows   tags: {tg.count():,} rows   partitions: {df.rdd.getNumPartitions()}")

def q(title, sql, n=15):
    print(f"\n=== {title} ===")
    spark.sql(sql).show(n, truncate=False)

q("Data collected per brand", """
  SELECT brand, region, count(DISTINCT snapshot_date) AS days, count(*) AS rows,
         count(DISTINCT product_id) AS products
  FROM snapshots GROUP BY brand, region ORDER BY rows DESC""")

q("Most common garments on bestseller lists (latest day)", """
  WITH latest AS (SELECT max(snapshot_date) d FROM snapshots)
  SELECT t.tag_value AS garment, count(*) AS items,
         round(100 * count(*) / sum(count(*)) OVER (), 1) AS pct
  FROM snapshots s JOIN tags t ON t.product_id = s.product_id AND t.tag_type = 'garment'
  WHERE s.list_type = 'bestseller' AND s.snapshot_date = (SELECT d FROM latest)
  GROUP BY t.tag_value ORDER BY items DESC""", 12)

q("Top colours on bestseller lists, UK vs US (all days)", """
  SELECT t.tag_value AS colour,
         sum(CASE WHEN s.region = 'UK' THEN 1 ELSE 0 END) AS uk,
         sum(CASE WHEN s.region = 'US' THEN 1 ELSE 0 END) AS us
  FROM snapshots s JOIN tags t ON t.product_id = s.product_id AND t.tag_type = 'colour'
  WHERE s.list_type = 'bestseller'
  GROUP BY t.tag_value ORDER BY uk + us DESC""", 12)

q("Longest-running bestsellers (days on a bestseller list)", """
  SELECT brand, product_name, count(DISTINCT snapshot_date) AS days_on_list, min(rank) AS best_rank
  FROM snapshots WHERE list_type = 'bestseller'
  GROUP BY brand, product_name ORDER BY days_on_list DESC, best_rank LIMIT 15""")

q("Average price and markdown share per brand", """
  SELECT brand, currency, round(avg(price), 2) AS avg_price,
         round(100 * avg(CASE WHEN sale_price IS NOT NULL AND sale_price < price THEN 1 ELSE 0 END), 1) AS pct_on_sale
  FROM snapshots WHERE price > 0 GROUP BY brand, currency ORDER BY brand""")

url = spark.sparkContext.uiWebUrl or "http://localhost:4040"
print("\nSpark is running. Open the Spark Web UI to see the jobs, stages and cached data:")
print("   ", url)
try:
    webbrowser.open(url.replace(url.split("//")[1].split(":")[0], "localhost"))
except Exception:
    pass
input("\nPress Enter here to stop Spark... ")
spark.stop()
