export function img(item: { image_url: string | null; color?: string | null; category?: string | null }) {
  const q = new URLSearchParams();
  if (item.image_url) q.set("u", item.image_url);
  if (item.color) q.set("c", item.color);
  if (item.category) q.set("l", item.category);
  return `/api/img?${q.toString()}`;
}

export function money(v: number | null | undefined, currency: string | null | undefined) {
  if (v == null) return "";
  const sym = currency === "USD" ? "$" : currency === "GBP" ? "£" : "";
  return `${sym}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(2)}`;
}

/** GBP/USD to PKR for local readers; rough fixed rates, labelled as approximate in the UI. */
export const PKR = { GBP: 372, USD: 281 } as const;
export function pkr(v: number | null | undefined, currency: string | null | undefined) {
  if (v == null || !currency || !(currency in PKR)) return "";
  const n = Math.round((v * PKR[currency as keyof typeof PKR]) / 100) * 100;
  return `Rs ${n.toLocaleString("en-PK")}`;
}

export const LIST_LABEL: Record<string, string> = {
  bestseller: "Bestsellers",
  new_in: "New in",
  featured: "Trending",
};

export function prettyDate(d: string | null | undefined) {
  if (!d) return "";
  return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
