import Link from "next/link";
import PrintButton from "@/components/PrintButton";
import Reveal from "@/components/Reveal";
import { currentSubscription } from "@/lib/account";
import { dates, markdowns, proven, rising, stats, tagTrends } from "@/lib/queries";
import { img, money, pkr, prettyDate } from "@/lib/format";
import { swatchFor } from "@/lib/colors";

export const dynamic = "force-dynamic";
export const metadata = { title: "Monthly trend report | Trendrail" };

function Bars({ rows, colour = false }: { rows: { tag_value: string; share_now: number; delta: number | null }[]; colour?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.share_now));
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.tag_value} className="grid grid-cols-[120px_1fr_90px] items-center gap-3">
          <span className="flex items-center gap-2 capitalize">
            {colour && <span className="h-3.5 w-3.5 rounded-full border border-ink/20" style={{ background: swatchFor(r.tag_value) }} />}
            {r.tag_value}
          </span>
          <span className="h-4 bg-paper-2">
            <span className="grow block h-full bg-ink" style={{ width: `${(r.share_now / max) * 100}%`, ["--d" as string]: `${i * 60}ms` }} />
          </span>
          <span className="num text-right">
            {r.share_now}%
            {r.delta != null && r.delta !== 0 && (
              <span className={r.delta > 0 ? "ml-1 text-rise" : "ml-1 text-fall"}>{r.delta > 0 ? "+" : ""}{r.delta}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function Report() {
  const [sub, d, s, colours, garments, fabrics, climbers, keep, md] = await Promise.all([
    currentSubscription(), dates(), stats(),
    tagTrends({ tagType: "colour", limit: 8 }), tagTrends({ tagType: "garment", limit: 8 }), tagTrends({ tagType: "fabric", limit: 6 }),
    rising(8), proven(10, 7), markdowns(),
  ]);
  const month = d.latest ? new Date(d.latest + "T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "";
  const topColour = colours[0];
  const topGarment = garments[0];
  const riser = [...garments].filter((g) => g.delta != null).sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))[0];
  const ukus = colours.filter((c) => c.uk_share != null && c.us_share != null).slice(0, 6);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 sm:px-10">
      <div className="no-print mb-8 flex items-center justify-between">
        <Link href="/account" className="text-ink-3 hover:text-ink">← Back to account</Link>
        <PrintButton />
      </div>

      {/* cover */}
      <section className="print-page relative overflow-hidden bg-ink px-10 py-14 text-paper">
        <p className="num text-sm uppercase tracking-[0.3em] text-white/50">Trendrail monthly trend report</p>
        <h1 className="display mt-6 text-[clamp(4rem,10vw,8rem)]">{month}</h1>
        <p className="mt-4 text-xl text-white/80">Prepared for {sub?.brand_name ?? "a sample client"}</p>
        <div className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-4">
          {[
            [s.products.toLocaleString(), "products tracked"],
            [String(s.days), "days of lists"],
            [String(s.lists), "lists followed"],
            [prettyDate(d.latest), "latest lists"],
          ].map(([v, l]) => (
            <div key={l}><p className="display text-4xl">{v}</p><p className="mt-1 text-sm text-white/60">{l}</p></div>
          ))}
        </div>
        <span aria-hidden className="display pointer-events-none absolute -bottom-10 right-4 text-[14rem] leading-none text-white/[.04]">TR</span>
      </section>

      {/* headline */}
      <Reveal as="section" className="mt-14">
        <h2 className="display text-5xl">This month in three lines</h2>
        <ol className="mt-6 space-y-4 text-lg leading-relaxed">
          {topGarment && <li><strong className="capitalize">{topGarment.tag_value}</strong> lead the bestseller lists at {topGarment.share_now}% of all entries.</li>}
          {topColour && <li><strong className="capitalize">{topColour.tag_value}</strong> is the colour customers buy most: {topColour.share_now}% of bestsellers (UK {topColour.uk_share}%, US {topColour.us_share}%).</li>}
          {riser && riser.delta! > 0 && <li><strong className="capitalize">{riser.tag_value}</strong> gained the most ground this week, up {riser.delta} points.</li>}
        </ol>
      </Reveal>

      <section className="mt-14 grid gap-12 md:grid-cols-2">
        <Reveal><h3 className="mb-4 text-xl font-semibold">Colours on bestseller lists</h3><Bars rows={colours} colour /></Reveal>
        <Reveal delay={120}><h3 className="mb-4 text-xl font-semibold">Garments on bestseller lists</h3><Bars rows={garments} /></Reveal>
      </section>

      {ukus.length > 0 && (
        <Reveal as="section" className="mt-14">
          <h3 className="text-xl font-semibold">London vs New York</h3>
          <p className="mt-1 text-ink-3">Share of each market&apos;s bestsellers by colour.</p>
          <table className="mt-4 w-full text-left">
            <thead className="text-sm text-ink-3"><tr className="border-b border-ink"><th className="py-2 font-normal">Colour</th><th className="py-2 font-normal">UK</th><th className="py-2 font-normal">US</th><th className="py-2 font-normal">Lean</th></tr></thead>
            <tbody>
              {ukus.map((c) => (
                <tr key={c.tag_value} className="border-b border-line">
                  <td className="py-2 capitalize">{c.tag_value}</td>
                  <td className="num py-2">{c.uk_share}%</td>
                  <td className="num py-2">{c.us_share}%</td>
                  <td className="py-2 text-ink-2">{Math.abs((c.uk_share ?? 0) - (c.us_share ?? 0)) < 2 ? "Even" : (c.uk_share ?? 0) > (c.us_share ?? 0) ? "London" : "New York"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      )}

      {fabrics.length > 0 && (
        <Reveal as="section" className="mt-14"><h3 className="mb-4 text-xl font-semibold">Fabrics named on bestsellers</h3><Bars rows={fabrics} /></Reveal>
      )}

      {climbers.length > 0 && (
        <Reveal as="section" className="mt-14 print-page">
          <h3 className="text-xl font-semibold">Climbing fastest this week</h3>
          <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
            {climbers.map((c) => (
              <div key={`${c.product_id}-${c.gender}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(c)} alt={c.name} className="aspect-[3/4] w-full object-cover" />
                <p className="mt-2 text-sm text-ink-3">{c.brand} · <span className="text-rise">#{c.prev_rank} → #{c.rank}</span></p>
                <p className="line-clamp-2 text-sm">{c.name}</p>
              </div>
            ))}
          </div>
        </Reveal>
      )}

      {keep.length > 0 && (
        <Reveal as="section" className="mt-14">
          <h3 className="text-xl font-semibold">Ten styles we would sample</h3>
          <p className="mt-1 text-ink-3">Proven sellers: in a bestseller top 20 on at least seven days.</p>
          <table className="mt-4 w-full text-left text-sm">
            <tbody>
              {keep.map((k, i) => (
                <tr key={`${k.product_id}-${k.gender}`} className="border-b border-line">
                  <td className="num py-2 pr-3 text-ink-3">{i + 1}</td>
                  <td className="py-2 pr-3">{k.name}</td>
                  <td className="py-2 pr-3 text-ink-2">{k.brand}</td>
                  <td className="num py-2 pr-3">{k.top20_days} days in top 20</td>
                  <td className="num py-2 text-ink-2">{money(k.sale_price ?? k.price, k.currency)} · {pkr(k.sale_price ?? k.price, k.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      )}

      {md.length > 0 && (
        <Reveal as="section" className="mt-14">
          <h3 className="text-xl font-semibold">Who is discounting</h3>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-ink-3"><tr className="border-b border-ink"><th className="py-2 font-normal">Brand</th><th className="py-2 font-normal">Bestsellers on sale</th><th className="py-2 font-normal">Average discount</th></tr></thead>
            <tbody>
              {md.map((m) => (
                <tr key={m.brand} className="border-b border-line">
                  <td className="py-2">{m.brand}</td><td className="num py-2">{m.pct}%</td><td className="num py-2">{m.avg_discount != null ? `${m.avg_discount}%` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      )}

      <p className="mt-16 border-t border-line pt-6 text-sm text-ink-3">
        Data from the public bestseller and new-in lists of leading London and New York fashion retailers.
        Rupee prices are approximate. Ranks show popularity on each retailer&apos;s list, not units sold.
      </p>
    </main>
  );
}
