import "server-only";
import { cookies } from "next/headers";
import { sql } from "./db";
import { plan, type Plan } from "./plans";

export const COOKIE = "tr_sub";

export type Subscription = {
  id: number;
  plan_id: string;
  billing: "monthly" | "annual";
  amount_pkr: number;
  brand_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  payment_method: string;
  status: string;
  started_at: string;
  renews_at: string;
};

let ready: Promise<unknown> | null = null;
/** Subscriptions live in the same PostgreSQL database as the scraped data. Created on first use. */
export function ensureTables() {
  ready ??= sql`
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
    )`.catch((e) => { ready = null; throw e; });
  return ready;
}

export async function currentSubscription(): Promise<(Subscription & { plan: Plan }) | null> {
  const id = Number((await cookies()).get(COOKIE)?.value);
  if (!id) return null;
  try {
    await ensureTables();
    const [row] = await sql<Subscription[]>`
      SELECT id, plan_id, billing, amount_pkr, brand_name, contact_name, email, phone, city, payment_method, status,
        started_at::text, renews_at::text
      FROM subscriptions WHERE id = ${id} AND status = 'active'`;
    const p = row && plan(row.plan_id);
    return row && p ? { ...row, plan: p } : null;
  } catch {
    return null;
  }
}
