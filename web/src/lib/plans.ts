export type PlanId = "starter" | "growth" | "premium";

export type Plan = {
  id: PlanId;
  name: string;
  monthly: number; // PKR
  who: string;
  pitch: string;
  features: string[];
  featured?: boolean;
  access: { tabs: string[]; export: boolean; alerts: boolean; seats: number; topN: number; pdf: boolean };
};

/** One place for plan names, prices and what each unlocks: pricing page, checkout, account and dashboard all read this. */
export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    monthly: 4900,
    who: "Boutiques and Instagram labels",
    pitch: "The monthly picture, for less than one sample piece.",
    features: ["Monthly trend report (PDF)", "Top bestsellers with photos", "Design trends preview", "Brand and category overviews", "1 user"],
    access: { tabs: ["/dashboard", "/dashboard/designs", "/dashboard/bestsellers", "/dashboard/brands", "/dashboard/categories"], export: false, alerts: false, seats: 1, topN: 20, pdf: false },
  },
  {
    id: "growth",
    name: "Growth",
    monthly: 11900,
    who: "Brands with an in-house design team",
    pitch: "The full dashboard and downloadable PDFs for your design team.",
    features: ["Everything in Starter", "Design trends with a sampling brief for each", "Full dashboard: brands, categories, products, prices", "Download any dashboard as a PDF", "Weekly rising-styles alert", "Up to 5 users"],
    featured: true,
    access: { tabs: ["/dashboard", "/dashboard/designs", "/dashboard/brands", "/dashboard/categories", "/dashboard/bestsellers", "/dashboard/rising", "/dashboard/trends", "/dashboard/prices"], export: false, alerts: true, seats: 5, topN: 50, pdf: true },
  },
  {
    id: "premium",
    name: "Premium",
    monthly: 24900,
    who: "Growing brands with several categories",
    pitch: "Everything, plus the raw data and a report built around you.",
    features: ["Everything in Growth", "Full data export (CSV / Excel)", "Report built around your categories", "Local competitor tracking", "Unlimited users"],
    access: { tabs: ["/dashboard", "/dashboard/designs", "/dashboard/brands", "/dashboard/categories", "/dashboard/bestsellers", "/dashboard/rising", "/dashboard/trends", "/dashboard/prices"], export: true, alerts: true, seats: 99, topN: 200, pdf: true },
  },
];

export const ANNUAL_DISCOUNT = 0.15; // two months free, roughly

export function plan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function rs(n: number) {
  return `Rs ${Math.round(n).toLocaleString("en-PK")}`;
}

export function priceFor(p: Plan, billing: "monthly" | "annual") {
  return billing === "annual" ? Math.round((p.monthly * 12 * (1 - ANNUAL_DISCOUNT)) / 100) * 100 : p.monthly;
}

/** The comparison table on the pricing page. true / false / text per plan. */
export const COMPARE: { label: string; starter: boolean | string; growth: boolean | string; premium: boolean | string }[] = [
  { label: "Monthly PDF trend report", starter: true, growth: true, premium: true },
  { label: "Brand and category overviews", starter: true, growth: true, premium: true },
  { label: "Design trends (baggy, flared, faux suede ...)", starter: "Top 3", growth: "All, with briefs", premium: "All, with briefs" },
  { label: "Bestseller boards", starter: "Top 20", growth: "Top 50", premium: "Full lists" },
  { label: "Full brand, category and product analysis", starter: false, growth: true, premium: true },
  { label: "Download any dashboard as a PDF", starter: false, growth: true, premium: true },
  { label: "Rising and proven styles", starter: false, growth: true, premium: true },
  { label: "Colour, fit, fabric and print trends", starter: false, growth: true, premium: true },
  { label: "Price intelligence in rupees", starter: false, growth: true, premium: true },
  { label: "Weekly rising-styles alert", starter: false, growth: true, premium: true },
  { label: "Data export (CSV / Excel)", starter: false, growth: false, premium: true },
  { label: "Report built around your categories", starter: false, growth: false, premium: true },
  { label: "Users", starter: "1", growth: "5", premium: "Unlimited" },
];
