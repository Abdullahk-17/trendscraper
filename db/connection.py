"""Shared database connection. Reads credentials from .env in the project root."""
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")


def get_conn(**kwargs) -> psycopg.Connection:
    return psycopg.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=os.getenv("DB_PORT", "5433"),
        dbname=os.getenv("DB_NAME", "trendscraper"),
        user=os.getenv("DB_USER", "trend_user"),
        password=os.getenv("DB_PASSWORD"),
        **kwargs,
    )
