import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import TrendLines from "@/components/charts/TrendLines";
import BarRows from "@/components/BarRows";
import Locked from "@/components/Locked";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import ProductCard from "@/components/ProductCard";
import { access } from "@/lib/access";
import { pivot, slug } from "@/lib/insights";
import {
  cities, designByRetailer, designList, designMix, designName, designPrice, designProducts, designSeries, parseDesignSlug,
  STATUS_NOTE, STATUS_STYLE, styleRace, cap, plural,
} from "@/lib/designs";

const rs = (n: number | null | undefined) => (n ? `Rs ${(Math.round(n / 100) * 100).toLocaleString("en-PK")}` : "–");
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const TYPE_LABEL: Record<string, string> = { fit: "fits", fabric: "fabrics", print: "prints", detail: "details" };

export default async function DesignPage({ params }: { params: Promise<{ design: string }> }) {
  const key = parseDesignSlug((await params).design);
  if (!key) notFound();
  const a = await access();
  const [all, colours, products] = await Promise.all([designList(), designMix(key, "colour", 6), designProducts(key, a.full ? 12 : 4)]);
  const d = all.find((x) => x.type === key.type && x.style === key.style && x.garment === key.garment);
  const name = designName(key);
  const many = plural(key.garment);

  const [series, race, retailers, fabrics, details, fits, price] = a.full
    ? await Promise.all([
        designSeries(key), styleRace(key.garment, key.type), designByRetailer(key),
        designMix(key, "fabric", 5), designMix(key, "detail", 5), designMix(key, "fit", 5), designPrice(key),
      ])
    : [[], [], [], [], [], [], null];
  const s = pivot(series);
  const r = pivot(race);
  const pushing = retailers.filter((x) => x.top + x.new_in > 0);
  const launching = retailers.filter((x) => x.new_in > 0).map((x) => x.brand);
  const alsoCarry = (d?.brands ?? []).length;

  return (
    <div>
      <PrintHeader title={`Design brief: ${name}`} subtitle="last 7 days" />
      <Link href="/dashboard/designs" className="no-print text-dye hover:underline">← All design trends</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="num text-sm uppercase tracking-widest text-ink-3">Design trend · {key.type}</p>
          <h1 className="display text-6xl capitalize sm:text-7xl">{name}</h1>
          {d && (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-ink-2">
              <span className={`num rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${STATUS_STYLE[d.status]}`}>{d.status}</span>
              <span>{STATUS_NOTE[d.status]} · seen in {list(cities(d.regions))}</span>
            </p>
          )}
        </div>
        <DownloadPdf allowed={a.pdf} label="Download design brief" />
      </div>

      <Reveal stagger className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 md:grid-cols-5">
        <div><p className="text-sm text-ink-3">Share of all {many}</p><p className="display text-4xl">{d?.of_garment ?? 0}%</p></div>
        <div><p className="text-sm text-ink-3">On the week</p><p className={`display text-4xl ${d?.growth == null ? "text-dye" : d.growth > 0 ? "text-rise" : d.growth < 0 ? "text-fall" : ""}`}>{d?.growth == null ? "New" : `${d.growth > 0 ? "+" : ""}${d.growth}%`}</p></div>
        <div><p className="text-sm text-ink-3">Retailers carrying it</p><p className="display text-4xl">{alsoCarry}</p></div>
        <div><p className="text-sm text-ink-3">New launches, 7 days</p><p className="display text-4xl">{d?.new_recent ?? 0}</p></div>
        <div><p className="text-sm text-ink-3">Typical price abroad</p><p className="display text-4xl">{d?.median_pkr ? `Rs ${Math.round(d.median_pkr / 1000)}k` : "–"}</p></div>
      </Reveal>

      {/* the brief */}
      <section className="mt-12">
        <h2 className="text-xl font-semibold">Design brief for a local range</h2>
        <p className="mb-4 text-sm text-ink-3">What the evidence says to sample, written from this week&apos;s lists.</p>
        {a.full && d && price ? (
          <Reveal className="grid gap-px overflow-hidden border border-ink bg-ink md:grid-cols-2">
            {[
              ["The signal", `${cap(name)} is ${STATUS_NOTE[d.status]}: ${d.of_garment}% of ${many} on bestseller lists this week${d.growth != null ? `, ${d.growth >= 0 ? "up" : "down"} ${Math.abs(d.growth)}% on the week before` : ""}.`],
              ["Who is pushing it", `${list(pushing.slice(0, 4).map((x) => x.brand))}${pushing.length > 4 ? ` and ${pushing.length - 4} more` : ""}, in ${list(cities(d.regions))}.${launching.length ? ` ${list(launching)} ${launching.length === 1 ? "is" : "are"} still launching new pieces.` : " No new launches this week: it may be near its peak."}`],
              ["Colours to sample", colours.length ? `${list(colours.slice(0, 3).map((c) => `${c.v} (${c.share}%)`))}.` : "No clear colour lead yet."],
              ["Make it in", [fabrics.length && `Fabrics seen: ${list(fabrics.slice(0, 3).map((f) => f.v))}.`, details.length && `Details that go with it: ${list(details.slice(0, 3).map((f) => f.v))}.`, key.type !== "fit" && fits.length && `Fits: ${list(fits.slice(0, 2).map((f) => f.v))}.`].filter(Boolean).join(" ") || "The names give no fabric or detail often enough to call."],
              ["Price point abroad", `Middle half sells between ${rs(price.p25)} and ${rs(price.p75)} (median ${rs(price.p50)}). ${price.on_sale ? `${price.on_sale}% of places are on markdown.` : "Almost none on markdown: it sells at full price."}`],
              ["What to do", d.status === "Cooling" ? "Don't start a new run. Sell through what you have." : d.status === "Rising" || d.status === "New wave" ? "Sample now in the lead colours; the local market usually follows within a season." : "A safe core piece. Keep it in the range and vary colour."],
            ].map(([h, t]) => (
              <div key={h} className="bg-card p-5">
                <p className="num text-xs uppercase tracking-widest text-dye">{h}</p>
                <p className="mt-2 leading-relaxed">{t}</p>
              </div>
            ))}
          </Reveal>
        ) : (
          <Locked title="Design brief" level={a.level} height={240} />
        )}
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">{cap(name)}: share of bestseller places, by city</h2>
        <p className="mb-4 text-sm text-ink-3">7-day average of the share of each city&apos;s bestseller places this design holds.</p>
        {a.full ? <TrendLines data={s.data} series={s.series} height={280} colors={{ London: "#121a2e", "New York": "#3346d3" }} /> : <Locked title="Trend over time, London vs New York" level={a.level} height={280} />}
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">How {key.garment} {TYPE_LABEL[key.type]} are competing</h2>
        <p className="mb-4 text-sm text-ink-3">Share of all {many} bestsellers taken by each {key.type}, 7-day average. This is where you see one style replacing another.</p>
        {a.full ? <TrendLines data={r.data} series={r.series} height={300} /> : <Locked title={`${key.garment} ${TYPE_LABEL[key.type]} race`} level={a.level} height={300} />}
      </section>

      <section className="mt-14 grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Colours it sells in</h2>
          <p className="mb-4 text-sm text-ink-3">Share of its products, last 7 days, from the photos.</p>
          {colours.length ? <BarRows swatch rows={colours.map((c) => ({ label: c.v, value: c.share }))} /> : <p className="text-ink-3">Not enough products yet.</p>}
        </div>
        <div>
          <h2 className="text-xl font-semibold">Retailers carrying it</h2>
          <p className="mb-4 text-sm text-ink-3">Bestseller places and new-in launches in the last 7 days.</p>
          {a.full ? (
            <table className="w-full text-left">
              <thead className="text-sm text-ink-3"><tr className="border-b border-ink"><th className="py-2 pr-3 font-normal">Retailer</th><th className="py-2 pr-3 font-normal">Bestseller places</th><th className="py-2 pr-3 font-normal">New in</th><th className="py-2 font-normal">Best position</th></tr></thead>
              <Reveal as="tbody" stagger>
                {retailers.map((x) => (
                  <tr key={x.brand} className={`border-b border-line ${x.top + x.new_in === 0 ? "text-ink-3" : ""}`}>
                    <td className="py-2.5 pr-3"><Link href={`/dashboard/brands/${slug(x.brand)}`} className="hover:text-dye">{x.brand}</Link></td>
                    <td className="num py-2.5 pr-3">{x.top || "–"}</td><td className="num py-2.5 pr-3">{x.new_in || "–"}</td>
                    <td className="num py-2.5">{x.best_rank ? `#${x.best_rank}` : "–"}</td>
                  </tr>
                ))}
              </Reveal>
            </table>
          ) : <Locked title="Retailer breakdown" level={a.level} height={220} />}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">{cap(name)} on the lists now</h2>
        <p className="mb-4 text-sm text-ink-3">Real pieces from this week, best placed first. Open one to see how it is selling.</p>
        <Reveal stagger className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {products.map((i) => <ProductCard key={i.product_id} item={i} />)}
        </Reveal>
        {!a.full && <p className="mt-6 text-sm text-ink-3">Preview shows 4 pieces. <Link href="/pricing" className="text-dye underline">Subscribe</Link> for the brief, the charts and every piece.</p>}
      </section>
    </div>
  );
}
