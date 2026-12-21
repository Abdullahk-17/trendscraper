import Link from "next/link";
import Hero from "@/components/Hero";
import ColourSortClient from "@/components/ColourSortClient";
import Ticker, { type TickerItem } from "@/components/Ticker";
import ProductSlider, { type SlideItem } from "@/components/ProductSlider";
import { swatchFor } from "@/lib/colors";
import { colourSortItems, dates, rising, stats, tagTrends, topPerBrand } from "@/lib/queries";
import { img, LIST_LABEL, money, pkr, prettyDate } from "@/lib/format";
import { site } from "@/lib/site";
import type { BoardItem } from "@/lib/queries";
import Reveal from "@/components/Reveal";
import { PLANS, rs } from "@/lib/plans";
import { currentSubscription } from "@/lib/account";

export const dynamic = "force-dynamic";


export default async function Home() {
  const [d, s, top, climbers, colours, garments, fits, sortItems] = await Promise.all([
    dates(), stats(), topPerBrand(6), rising(4),
    tagTrends({ tagType: "colour", limit: 7 }), tagTrends({ tagType: "garment", limit: 6 }), tagTrends({ tagType: "fit", limit: 5 }),
    colourSortItems(18),
  ]);
  const sub = await currentSubscription();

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

  const sortColumns = colours.slice(0, 7).map((c) => ({ colour: c.tag_value, share: c.share_now, swatch: swatchFor(c.tag_value), delta: c.delta }));
  const sortData = sortItems.slice(0, 84).map((i) => ({ id: i.product_id, src: img(i), colour: i.colour, swatch: swatchFor(i.colour) }));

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
  // today's bestsellers, interleaved across retailers so the slider mixes stores
  const byBrand = new Map<string, BoardItem[]>();
  for (const t of top) byBrand.set(t.brand, [...(byBrand.get(t.brand) ?? []), t]);
  const mixed: BoardItem[] = [];
  for (let k = 0; mixed.length < top.length; k++) for (const list of byBrand.values()) if (list[k]) mixed.push(list[k]);
  const slides: SlideItem[] = mixed.map((t) => ({
    id: t.product_id, src: img(t), brand: t.brand, city: t.region === "UK" ? "London" : "New York", name: t.name, rank: t.rank,
    list: LIST_LABEL[t.list_type] ?? t.list_type, price: money(t.sale_price ?? t.price, t.currency), pkr: pkr(t.sale_price ?? t.price, t.currency),
  }));

  return (
    <main>
      {/* Hero: the rail */}
      <section className="relative h-[100svh] min-h-[640px] overflow-hidden bg-ink text-paper">
        <Hero cards={cards} />
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-6 py-5 sm:px-10">
          <span className="display pointer-events-auto text-3xl">{site.name}</span>
          <nav className="pointer-events-auto flex items-center gap-6 text-sm text-white/80">
            <Link href="/how-it-works" className="draw hidden hover:text-white sm:inline">How it works</Link>
            <Link href="/pricing" className="draw hidden hover:text-white sm:inline">Pricing</Link>
            <Link href="/dashboard" className="draw hidden hover:text-white sm:inline">Dashboard</Link>
            <Link href={sub ? "/account" : "/pricing"} className="lift rounded-full bg-paper px-4 py-2 font-medium text-ink hover:bg-white">
              {sub ? sub.brand_name : "Get started"}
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
              Trendrail follows the bestseller lists of leading international fashion retailers every day, so your design team sees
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
      <section className="overflow-hidden py-20">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4 px-6 sm:px-10">
          <h2 className="display text-6xl sm:text-7xl">Top of the list this morning</h2>
          <Link href="/dashboard/bestsellers" className="text-dye underline-offset-4 hover:underline">
            See every list in the dashboard
          </Link>
        </Reveal>
        <ProductSlider items={slides} />
        <p className="num mt-8 px-6 text-sm text-ink-3 sm:px-10">Hover to pause, drag to scroll, click any piece to see how it has moved.</p>
      </section>

      <ColourSortClient items={sortData} columns={sortColumns} />

      {/* How it works: a real sequence, so it is numbered */}
      <section id="how" className="border-t border-line px-6 py-20 sm:px-10">
        <Reveal><h2 className="display mb-12 text-6xl sm:text-7xl">How a trend reaches you</h2></Reveal>
        <Reveal as="ol" stagger className="grid gap-10 md:grid-cols-4">
          {[
            ["Every morning", "We follow what leading London and New York retailers are selling, and record each product's position, price and stock."],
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
        </Reveal>
      </section>

      {/* Climbing now */}
      {climbers.length > 0 && (
        <section className="bg-ink px-6 py-20 text-paper sm:px-10">
          <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="display text-6xl sm:text-7xl">Climbing this week</h2>
            <Link href="/dashboard/rising" className="text-tag underline-offset-4 hover:underline">
              All rising styles
            </Link>
          </Reveal>
          <Reveal stagger className="grid grid-cols-2 gap-6 lg:grid-cols-4">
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
          </Reveal>
        </section>
      )}

      {/* What is inside */}
      <section className="px-6 py-20 sm:px-10">
        <Reveal><h2 className="display mb-4 text-6xl sm:text-7xl">Inside the dashboard</h2></Reveal>
        <Reveal><p className="mb-12 max-w-[60ch] text-lg text-ink-2">Five ways into the same data, each with charts you can download as a PDF for your design meeting.</p></Reveal>
        <Reveal stagger className="grid gap-px bg-line md:grid-cols-5">
          {[
            ["Brands", "Pick a retailer and see what it sells most, which colours it is pushing, and how its prices and markdowns move."],
            ["Categories", "Pick jeans, dresses or hoodies and see how every retailer is using it, in which fits and colours, at what price."],
            ["Products", "Open any item to follow its position day by day, its price and its stock."],
            ["Design trends", "Which designs are rising or cooling abroad, with a sampling brief for each: colours, fabrics, details, price."],
            ["Prices", "What the bestsellers cost, converted to rupees, and who is discounting."],
          ].map(([t, b], i) => (
            <div key={t} className="bg-paper p-6">
              <span className="num text-sm text-ink-3">0{i + 1}</span>
              <h3 className="mt-2 text-xl font-semibold">{t}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{b}</p>
            </div>
          ))}
        </Reveal>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-line px-6 py-20 sm:px-10">
        <Reveal>
          <h2 className="display text-6xl sm:text-7xl">Priced for growing local brands</h2>
          <p className="mt-4 max-w-[60ch] leading-relaxed text-ink-2">
            Monthly plans in rupees, cancel any time. Pick one and your dashboard opens straight away.
          </p>
        </Reveal>
        <Reveal stagger className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((t) => (
            <div key={t.id} className={`lift flex flex-col p-8 ${t.featured ? "bg-ink text-paper" : "border border-ink/25"}`}>
              <h3 className="text-xl font-semibold">{t.name}</h3>
              <p className={t.featured ? "mt-1 text-white/70" : "mt-1 text-ink-3"}>{t.who}</p>
              <p className="display mt-8 text-5xl">
                {rs(t.monthly)}
                <span className={`ml-2 align-middle text-base font-normal ${t.featured ? "text-white/60" : "text-ink-3"}`} style={{ fontStretch: "100%" }}>a month</span>
              </p>
              <ul className="mt-8 flex-1 space-y-3">
                {t.features.slice(0, 4).map((i) => (
                  <li key={i} className="flex gap-3"><span aria-hidden className={t.featured ? "text-tag" : "text-dye"}>+</span>{i}</li>
                ))}
              </ul>
              <Link
                href={`/checkout?plan=${t.id}`}
                className={t.featured
                  ? "mt-10 rounded-full bg-tag px-5 py-3 text-center font-semibold text-ink hover:bg-white"
                  : "mt-10 rounded-full border border-ink px-5 py-3 text-center font-semibold hover:bg-ink hover:text-paper"}
              >
                Choose {t.name}
              </Link>
            </div>
          ))}
        </Reveal>
        <Reveal className="mt-8"><Link href="/pricing" className="draw text-dye">Compare every feature →</Link></Reveal>
      </section>

      <footer className="relative overflow-hidden bg-ink text-paper">
        <div className="grid gap-12 px-6 pb-10 pt-20 sm:px-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="display text-5xl">{site.name}</p>
            <p className="mt-4 max-w-[38ch] leading-relaxed text-white/70">
              What London and New York are buying, read every morning and turned into design briefs for Pakistani fashion brands.
            </p>
            <Link href="/dashboard/designs" className="lift mt-8 inline-block rounded-full bg-tag px-6 py-3 font-semibold text-ink">
              Try the free preview
            </Link>
          </div>
          {[
            ["Product", [["Design trends", "/dashboard/designs"], ["Brands", "/dashboard/brands"], ["Categories", "/dashboard/categories"], ["Bestsellers", "/dashboard/bestsellers"]]],
            ["Plans", [["Starter", "/checkout?plan=starter"], ["Growth", "/checkout?plan=growth"], ["Premium", "/checkout?plan=premium"], ["Compare plans", "/pricing"]]],
            ["Trendrail", [["How it works", "/how-it-works"], ["Your account", "/account"], ["Monthly report", "/account/report"]]],
          ].map(([h, links]) => (
            <div key={h as string}>
              <p className="num text-xs uppercase tracking-[0.25em] text-tag">{h as string}</p>
              <ul className="mt-5 space-y-3">
                {(links as string[][]).map(([t, href]) => (
                  <li key={href}><Link href={href} className="draw text-white/80 hover:text-white">{t}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div aria-hidden className="ticker relative select-none overflow-hidden border-y border-white/10 py-4">
          <div className="ticker-track flex w-max">
            {[0, 1].map((k) => (
              <span key={k} className="display flex shrink-0 items-center gap-10 pr-10 text-[clamp(4rem,12vw,10rem)] leading-none text-transparent [-webkit-text-stroke:1px_rgba(228,232,238,.35)]">
                <span>Spot it</span><span className="text-tag [-webkit-text-stroke:0]">✦</span><span>Brief it</span><span className="text-tag [-webkit-text-stroke:0]">✦</span><span>Make it here</span><span className="text-tag [-webkit-text-stroke:0]">✦</span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 px-6 py-6 text-sm text-white/50 sm:flex-row sm:justify-between sm:px-10">
          <span>© 2026 {site.name}. Built in Karachi.</span>
          <span>Lists checked {prettyDate(d.latest)} · Data from public retailer websites · Prices in rupees at approximate rates</span>
        </div>
      </footer>
    </main>
  );
}
