import { sql } from "@/lib/db";
import { currentSubscription } from "@/lib/account";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => {
  if (v == null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Premium download: every daily list entry, joined with product, brand and colour tag, as CSV. */
export async function GET() {
  const sub = await currentSubscription();
  if (!sub?.plan.access.export) return new Response("Data export is part of the Premium plan.", { status: 403 });
  const rows = await sql`
    SELECT s.snapshot_date::text AS date, b.name AS brand, b.region, s.list_type, s.gender, s.rank,
      p.name AS product, p.category, c.tag_value AS colour, s.price, s.sale_price, s.currency,
      s.sizes_total, s.sizes_in_stock, s.purchases_shown, p.url
    FROM snapshots s
    JOIN products p ON p.id = s.product_id
    JOIN brands b ON b.id = p.brand_id AND b.active
    LEFT JOIN v_product_tags c ON c.product_id = p.id AND c.tag_type = 'colour'
    ORDER BY s.snapshot_date DESC, b.name, s.list_type, s.gender, s.rank`;
  const cols = ["date", "brand", "region", "list_type", "gender", "rank", "product", "category", "colour", "price", "sale_price", "currency", "sizes_total", "sizes_in_stock", "purchases_shown", "url"];
  const body = "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(","))].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trendrail-export-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
