"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { COOKIE, ensureTables } from "@/lib/account";
import { plan, priceFor } from "@/lib/plans";

export type CheckoutState = { error?: string };

/** Demo checkout: validates the form, stores the subscription in PostgreSQL and signs the visitor in with a cookie. No payment is taken. */
export async function subscribe(_prev: CheckoutState, form: FormData): Promise<CheckoutState> {
  const p = plan(String(form.get("plan")));
  const billing = form.get("billing") === "annual" ? "annual" : "monthly";
  const brand = String(form.get("brand") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim() || null;
  const city = String(form.get("city") ?? "").trim() || null;
  const method = String(form.get("method") ?? "bank");
  if (!p) return { error: "Pick a plan first." };
  if (!brand || !name) return { error: "Brand and contact name are needed for the invoice." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "That email address does not look right." };

  await ensureTables();
  const amount = priceFor(p, billing);
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO subscriptions (plan_id, billing, amount_pkr, brand_name, contact_name, email, phone, city, payment_method, renews_at)
    VALUES (${p.id}, ${billing}, ${amount}, ${brand}, ${name}, ${email}, ${phone}, ${city}, ${method},
            now() + ${billing === "annual" ? sql`interval '1 year'` : sql`interval '1 month'`})
    RETURNING id`;
  (await cookies()).set(COOKIE, String(row.id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/account?welcome=1");
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
  redirect("/");
}

export async function changePlan(form: FormData) {
  const id = Number((await cookies()).get(COOKIE)?.value);
  const p = plan(String(form.get("plan")));
  if (!id || !p) redirect("/pricing");
  await ensureTables();
  const [cur] = await sql<{ billing: "monthly" | "annual" }[]>`SELECT billing FROM subscriptions WHERE id = ${id}`;
  await sql`UPDATE subscriptions SET plan_id = ${p.id}, amount_pkr = ${priceFor(p, cur?.billing ?? "monthly")} WHERE id = ${id}`;
  redirect("/account?changed=1");
}
