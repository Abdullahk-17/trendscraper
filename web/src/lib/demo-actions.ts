"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { COOKIE, ensureTables } from "@/lib/account";
import { plan, priceFor } from "@/lib/plans";

const DEMO_COOKIE = "tr_demo";
const opts = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };

/** Presenter tool: view the site as a visitor or as any plan, staying on the same page. */
export async function viewAs(form: FormData) {
  const as = String(form.get("as") ?? "visitor");
  const backRaw = String(form.get("back") ?? "/dashboard");
  const back = backRaw.startsWith("/") ? backRaw : "/dashboard";
  const jar = await cookies();
  jar.set(DEMO_COOKIE, "1", opts);
  const p = plan(as);
  if (!p) {
    jar.delete(COOKIE);
    redirect(back);
  }
  await ensureTables();
  const email = `demo-${p.id}@trendrail.pk`;
  let [row] = await sql<{ id: number }[]>`SELECT id FROM subscriptions WHERE email = ${email} AND status = 'active' ORDER BY id LIMIT 1`;
  if (!row) {
    [row] = await sql<{ id: number }[]>`
      INSERT INTO subscriptions (plan_id, billing, amount_pkr, brand_name, contact_name, email, payment_method, renews_at)
      VALUES (${p.id}, 'monthly', ${priceFor(p, "monthly")}, ${`Demo brand (${p.name})`}, 'Project demo', ${email}, 'demo', now() + interval '1 month')
      RETURNING id`;
  }
  jar.set(COOKIE, String(row.id), opts);
  redirect(back);
}

export async function demoMode(form: FormData) {
  const jar = await cookies();
  if (form.get("on") === "1") jar.set(DEMO_COOKIE, "1", opts);
  else jar.delete(DEMO_COOKIE);
  redirect("/admin/demo");
}
