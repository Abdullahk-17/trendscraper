import "server-only";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

// Credentials live in the project root .env (written by setup_db.py); web/.env.local can override.
function loadRootEnv() {
  if (process.env.DB_PASSWORD) return;
  for (const p of [path.resolve(process.cwd(), "..", ".env"), path.resolve(process.cwd(), ".env")]) {
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
}
loadRootEnv();

const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

export const sql =
  g.__sql ??
  postgres({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 5433),
    database: process.env.DB_NAME ?? "trendscraper",
    username: process.env.DB_USER ?? "trend_user",
    password: process.env.DB_PASSWORD,
    max: 5,
    idle_timeout: 20,
    types: { numeric: { to: 0, from: [1700], parse: (v: string) => Number(v), serialize: (v: number) => String(v) } },
  });
if (process.env.NODE_ENV !== "production") g.__sql = sql;
