import Link from "next/link";
import Hero from "@/components/Hero";
import ColourSortClient from "@/components/ColourSortClient";
import Ticker, { type TickerItem } from "@/components/Ticker";
import Tilt from "@/components/Tilt";
import { swatchFor } from "@/lib/colors";
import { brands, colourSortItems, dates, rising, stats, tagTrends, topPerBrand } from "@/lib/queries";
import { img, LIST_LABEL, money, pkr, prettyDate } from "@/lib/format";
import { contactHref, site } from "@/lib/site";

export const dynamic = "force-dynamic";

const SIGNALS: Record<string, { lists: string; extra: string }> = {
  Zara: { lists: "New in for women and men, men's bestsellers", extra: "The order Zara chooses to feature" },
  Bershka: { lists: "Best sellers and new in, women and men", extra: "Which sizes are selling out" },
  ASOS: { lists: "Selling fast, most hyped, new in", extra: "ASOS's own selling-fast flag" },
  "Abercrombie & Fitch": { lists: "Best selling, ranked by units ordered", extra: "How many people bought it" },
  "Urban Outfitters": { lists: "Best sellers and new arrivals", extra: "Markdowns as they happen" },
  "American Eagle": { lists: "Bestsellers and new arrivals", extra: "Items marked trending, with units sold" },
};

const TIERS = [
  {
    name: "Starter",
    price: "Rs 15,000",
    who: "Boutiques and Instagram labels",
    items: ["Monthly trend report", "Top 20 bestsellers with photos", "Colour and category summary"],
  },
  {
    name: "Growth",
    price: "Rs 45,000",
    who: "Brands with an in-house design team",
    items: ["Everything in Starter", "Dashboard access for your team", "Weekly rising-styles alert", "Top 50 by category"],
    featured: true,
  },
  {
    name: "Premium",
    price: "From Rs 80,000",
    who: "Larger brands and export manufacturers",
    items: ["Everything in Growth", "Full data export to Excel", "A report built around your categories", "Local competitor tracking"],
  },
];

export default async function Home() {
  const [d, s, top, climbers, brandList, colours, garments, fits, sortItems] = await Promise.all([
    dates(), stats(), topPerBrand(4), rising(4), brands(),
    tagTrends({ tagType: "colour", limit: 6 }), tagTrends({ tagType: "garment", limit: 6 }), tagTrends({ tagType: "fit", limit: 5 }),
    colourSortItems(14),
  ]);

  // ticker: week-on-week movement when we have a week of history, otherwise today's share
  const tick = (r: { tag_value: string; share_now: number; delta: number | null }, suffix = ""): TickerItem =>
    r.delta != null && r.delta !== 0
      ? { label: r.tag_value + suffix, value: `${r.delta > 0 ? "+" : ""}${r.delta} pts this week`, tone: r.delta > 0 ? "up" : "down" }
      : { label: r.tag_value + suffix, value: `${r.share_now}% of bestsellers`, tone: "flat" };
  const tickerItems: TickerItem[] = [
    ...garments.slice(0, 5).map((r) => tick(r)),
    ...colours.slice(0, 4).map((r) => tick(r)),
    ...fits.slice(0, 4).map((r) => tick(r, ["mini", "midi", "maxi"].includes(r.tag_value) ? " lengths" : "")),
  ].sort(() => 0.5 - Math.random());

  const sortColumns = colours.slice(0, 6).map((c) => ({ colour: c.tag_value, share: c.share_now, swatch: swatchFor(c.tag_value) }));
  const sortData = sortItems.map((i) => ({ id: i.product_id, src: img(i), colour: i.colour }));

  const cards = top.slice(0, 18).map((t) => ({
    id: t.product_id,
    src: img(t),
    brand: t.brand,
    region: t.region,
    name: t.name,
    rank: t.rank,
    listLabel: LIST_LABEL[t.list_type] ?? t.list_type,
    price: [money(t.sale_price ?? t.price, t.currency), pkr(t.sale_price ?? t.price, t.currency)].filter(Boolean).join(", about "),
  }));
  const numberOnes = brandList
    .map((b) => top.find((t) => t.brand === b.name))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <main>
      {/* Hero: the rail */}
      <section className="relative h-[100svh] min-h-[640px] overflow-hidden bg-ink text-paper">
        <Hero cards={cards} />
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-6 py-5 sm:px-10">
          <span className="display pointer-events-auto text-3xl">{site.name}</span>
          <nav className="pointer-events-auto flex items-center gap-6 text-sm text-white/80">
            <a href="#how" className="hidden hover:text-white sm:inline">How it works</a>
            <a href="#pricing" className="hidden hover:text-white sm:inline">Pricing</a>
            <Link href="/dashboard" className="rounded-full bg-paper px-4 py-2 font-medium text-ink hover:bg-white">
              Open dashboard
            </Link>
          </nav>
        </header>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent px-6 pb-10 pt-32 sm:px-10 sm:pb-12">
          <h1 className="display max-w-[16ch] text-[clamp(3rem,7.2vw,6.8rem)]" aria-label="What London and New York are buying, every morning.">
            {"What London and New York are buying, every morning.".split(" ").map((w, i) => (
              <span key={i} aria-hidden>
                <span className="rise-word"><span style={{ ["--i" as string]: i } as React.CSSProperties}>{w}</span></span>{" "}
              </span>
            ))}
          </h1>
          <div className="pointer-events-auto mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-[46ch] text-base leading-relaxed text-white/80">
              Trendrail reads the bestseller lists of six global fashion brands each day, so your design team sees
              what is selling abroad months before it reaches Lahore and Karachi.
            </p>
            <p className="num text-sm text-white/60">
              Lists checked {prettyDate(d.latest)}. {s.products.toLocaleString()} products tracked. Drag the rail to spin it.
            </p>
          </div>
        </div>
      </section>

      <Ticker items={tickerItems} />

      {/* Today's number ones */}
      <section className="px-6 py-20 sm:px-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="display text-6xl sm:text-7xl">Top of the list this morning</h2>
          <Link href="/dashboard/bestsellers" className="text-dye underline-offset-4 hover:underline">
            See every list in the dashboard
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-6">
          {numberOnes.map((t) => (
            <Link key={t.brand} href={`/dashboard/product/${t.product_id}`} className="group block">
              <Tilt className="aspect-[3/4] overflow-hidden bg-paper-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(t)} alt={t.name} loading="lazy" className="h-full w-full object-cover" />
              </Tilt>
              <p className="mt-3 text-sm text-ink-3">
                {t.brand}, {t.region === "UK" ? "London" : "New York"}
              </p>
              <p className="mt-1 line-clamp-2 leading-snug">{t.name}</p>
              <p className="num mt-1 text-ink-2">
                {money(t.sale_price ?? t.price, t.currency)}
                <span className="ml-2 text-ink-3">{pkr(t.sale_price ?? t.price, t.currency)}</span>
              </p>
            </Link>
          ))}
        </div>
      </section>

      <ColourSortClient items={sortData} columns={sortColumns} />

      {/* How it works: a real sequence, so it is numbered */}
      <section id="how" className="border-t border-line px-6 py-20 sm:px-10">
        <h2 className="display mb-12 text-6xl sm:text-7xl">How a trend reaches you</h2>
        <ol className="grid gap-10 md:grid-cols-4">
          {[
            ["Every morning", "Our scrapers visit each brand's bestseller and new-in pages and record every product's rank, price and stock."],
            ["Day after day", "Each day is stored next to the last, so we can see what is climbing, what is holding, and what got marked down."],
            ["Read the photos", "Product images are tagged for colour, print and silhouette, which turns pictures into numbers we can compare."],
            ["To your inbox", "You get a monthly report and a dashboard showing what is selling and what to sample next."],
          ].map(([title, body], i) => (
            <li key={title} className="border-t-2 border-ink pt-4">
              <span className="num text-sm text-ink-3">Step {i + 1}</span>
              <h3 className="mt-2 text-xl font-semibold">{title}</h3>
              <p className="mt-2 max-w-[38ch] leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Climbing now */}
      {climbers.length > 0 && (
        <section className="bg-ink px-6 py-20 text-paper sm:px-10">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="display text-6xl sm:text-7xl">Climbing this week</h2>
            <Link href="/dashboard/rising" className="text-tag underline-offset-4 hover:underline">
              All rising styles
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {climbers.map((c) => (
              <Link key={`${c.product_id}-${c.gender}`} href={`/dashboard/product/${c.product_id}`} className="group">
                <div className="relative aspect-[3/4] overflow-hidden bg-ink-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img(c)} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
                  <span className="num absolute left-3 top-3 rounded-sm bg-tag px-2 py-1 text-sm font-semibold text-ink">
                    {c.prev_rank} to {c.rank}
                  </span>
                </div>
                <p className="mt-3 text-sm text-white/60">{c.brand}</p>
                <p className="mt-1 line-clamp-2 leading-snug">{c.name}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* What we read */}
      <section className="px-6 py-20 sm:px-10">
        <h2 className="display mb-10 text-6xl sm:text-7xl">Six brands, read daily</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="text-sm text-ink-3">
              <tr className="border-b border-ink">
                <th className="py-3 pr-6 font-normal">Brand</th>
                <th className="py-3 pr-6 font-normal">Store</th>
                <th className="py-3 pr-6 font-normal">Lists we track</th>
                <th className="py-3 font-normal">Extra signal</th>
              </tr>
            </thead>
            <tbody>
              {brandList.map((b) => (
                <tr key={b.name} className="border-b border-line">
                  <td className="py-4 pr-6 text-lg font-semibold">{b.name}</td>
                  <td className="py-4 pr-6 text-ink-2">{b.region === "UK" ? "London" : "New York"}</td>
                  <td className="py-4 pr-6 text-ink-2">{SIGNALS[b.name]?.lists}</td>
                  <td className="py-4 text-ink-2">{SIGNALS[b.name]?.extra}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-line px-6 py-20 sm:px-10">
        <h2 className="display text-6xl sm:text-7xl">Cheaper than one trip to a trade fair</h2>
        <p className="mt-4 max-w-[60ch] leading-relaxed text-ink-2">
          Monthly plans, cancel any time. Your first report is free so you can judge it against your own sell-through.
        </p>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {TIERS.map((t) => (
            <div
              key={t.name}
              className={
                t.featured
                  ? "flex flex-col bg-ink p-8 text-paper"
                  : "flex flex-col border border-ink/25 p-8"
              }
            >
              <h3 className="text-xl font-semibold">{t.name}</h3>
              <p className={t.featured ? "mt-1 text-white/70" : "mt-1 text-ink-3"}>{t.who}</p>
              <p className="display mt-8 text-5xl">
                {t.price}
                <span className={`ml-2 align-middle text-base font-normal ${t.featured ? "text-white/60" : "text-ink-3"}`} style={{ fontStretch: "100%" }}>
                  a month
                </span>
              </p>
              <ul className="mt-8 flex-1 space-y-3">
                {t.items.map((i) => (
                  <li key={i} className="flex gap-3">
                    <span aria-hidden className={t.featured ? "text-tag" : "text-dye"}>+</span>
                    {i}
                  </li>
                ))}
              </ul>
              <a
                href={contactHref(`Trendrail ${t.name} plan`)}
                className={
                  t.featured
                    ? "mt-10 rounded-full bg-tag px-5 py-3 text-center font-semibold text-ink hover:bg-white"
                    : "mt-10 rounded-full border border-ink px-5 py-3 text-center font-semibold hover:bg-ink hover:text-paper"
                }
              >
                Get a free sample report
              </a>
            </div>
          ))}
        </div>
      </section>

      <footer className="flex flex-col gap-3 border-t border-line px-6 py-10 text-sm text-ink-3 sm:flex-row sm:justify-between sm:px-10">
        <span>{site.name}. Built in Karachi.</span>
        <span>Data from public brand websites. Prices converted to rupees at approximate rates.</span>
      </footer>
    </main>
  );
}
