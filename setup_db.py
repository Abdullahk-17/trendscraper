"""
One-time database setup for Trend Scraper.
Creates the trend_user role + trendscraper database in your local PostgreSQL,
writes credentials to .env, and builds the tables. Safe to run again.
"""
import getpass
import secrets
import sys
from pathlib import Path

import psycopg
from psycopg import sql

ROOT = Path(__file__).resolve().parent
ENV_FILE = ROOT / ".env"
SCHEMA = ROOT / "db" / "schema.sql"
DB_NAME = "trendscraper"
DB_USER = "trend_user"


def read_env() -> dict:
    data = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                data[k.strip()] = v.strip()
    return data


def ask(prompt: str, default: str) -> str:
    val = input(f"{prompt} [{default}]: ").strip()
    return val or default


def main() -> None:
    print("\n=== PostgreSQL setup ===")
    print("Enter your EXISTING Postgres admin login (used once, never saved).\n")
    host = ask("Host", "127.0.0.1")
    port = ask("Port", "5433")
    admin = ask("Admin user", "postgres")
    admin_pw = getpass.getpass(f"Password for '{admin}' (typing is hidden): ")

    existing = read_env()
    user_pw = existing.get("DB_PASSWORD") or secrets.token_urlsafe(18)

    try:
        with psycopg.connect(host=host, port=port, user=admin, password=admin_pw,
                             dbname="postgres", autocommit=True) as conn:
            role_exists = conn.execute(
                "SELECT 1 FROM pg_roles WHERE rolname = %s", (DB_USER,)).fetchone()
            verb = "ALTER" if role_exists else "CREATE"
            conn.execute(sql.SQL(verb + " ROLE {} WITH LOGIN PASSWORD {}").format(
                sql.Identifier(DB_USER), sql.Literal(user_pw)))
            print(f"  role '{DB_USER}': {'updated' if role_exists else 'created'}")

            db_exists = conn.execute(
                "SELECT 1 FROM pg_database WHERE datname = %s", (DB_NAME,)).fetchone()
            if not db_exists:
                conn.execute(sql.SQL("CREATE DATABASE {} OWNER {}").format(
                    sql.Identifier(DB_NAME), sql.Identifier(DB_USER)))
                print(f"  database '{DB_NAME}': created")
            else:
                print(f"  database '{DB_NAME}': already exists")
    except psycopg.OperationalError as e:
        print("\nCould not log in to PostgreSQL. Check the password and that the "
              "Postgres service is running.\nDetails:", e)
        sys.exit(1)

    ENV_FILE.write_text(
        "# Trend Scraper database credentials (do NOT share or commit)\n"
        f"DB_HOST={host}\nDB_PORT={port}\nDB_NAME={DB_NAME}\n"
        f"DB_USER={DB_USER}\nDB_PASSWORD={user_pw}\n",
        encoding="utf-8",
    )
    print("  credentials saved to .env")

    with psycopg.connect(host=host, port=port, user=DB_USER, password=user_pw,
                         dbname=DB_NAME, autocommit=True) as conn:
        conn.execute(SCHEMA.read_text(encoding="utf-8"))
        tables = [r[0] for r in conn.execute(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema='public' ORDER BY 1").fetchall()]
        brands = conn.execute(
            "SELECT name, region FROM brands ORDER BY region, name").fetchall()

    print("  tables:", ", ".join(tables))
    print("  brands:", ", ".join(f"{n} ({r})" for n, r in brands))
    print("\nSETUP COMPLETE. You can close this window.")


if __name__ == "__main__":
    main()
