import Link from "next/link";
import { notFound } from "next/navigation";
import RankChart from "@/components/RankChart";
import TrendLines from "@/components/charts/TrendLines";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import { access } from "@/lib/access";
import { slug } from "@/lib/insights";
import { PKR } from "@/lib/format";
import { product } from "@/lib/queries";
import { img, LIST_LABEL, money, pkr, prettyDate } from "@/lib/format";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, a] = await Promise.all([product(Number(id)), access()]);
  if (!p) notFound();
  const rate = (c: string | null) => (c && c in PKR ? PKR[c as keyof typeof PKR] : 1);
  const priceByDate = new Map<string, Record<string, string | number | null>>();
  const boughtByDate = new Map<string, Record<string, string | number | null>>();
  for (const h of p.history) {
    const label = new Date(h.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    if (h.price != null && !priceByDate.has(h.date))
      priceByDate.set(h.date, { date: label, "Price": Math.round((h.sale_price ?? h.price) * rate(h.currency)) });
    if (h.purchases_shown != null) boughtByDate.set(h.date, { date: label, "Shown as bought": h.purchases_shown });
  }

  const key = (h: { list_type: string; gender: string }) => `${LIST_LABEL[h.list_type] ?? h.list_type}, ${h.gender}`;
  const series = [...new Set(p.history.map(key))];
  const byDate = new Map<string, Record<string, string | number | null>>();
  for (const h of p.history) {
    const label = new Date(h.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const row = byDate.get(h.date) ?? { date: label };
    row[key(h)] = h.rank;
    byDate.set(h.date, row);
  }
  const latest = p.history[p.history.length - 1];
  const best = Math.min(...p.history.map((h) => h.rank));
  const priceNow = latest?.sale_price ?? latest?.price ?? null;

  return (
    <div>
      <PrintHeader title={p.name} subtitle={p.brand} />
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard/bestsellers" className="text-dye hover:underline">Back to bestseller boards</Link>
        <DownloadPdf allowed={a.pdf} label="Download product report" />
      </div>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="aspect-[3/4] overflow-hidden bg-paper-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img(p)} alt={p.name} className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0">
          <p className="text-ink-3"><Link href={`/dashboard/brands/${slug(p.brand)}`} className="hover:text-dye">{p.brand}</Link>, {p.region === "UK" ? "London" : "New York"} store</p>
          <h1 className="display mt-2 text-5xl sm:text-6xl">{p.name}</h1>
          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
            <div><dt className="text-sm text-ink-3">Rank today</dt><dd className="display text-4xl">{latest?.rank ?? ""}</dd></div>
            <div><dt className="text-sm text-ink-3">Best rank</dt><dd className="display text-4xl">{best}</dd></div>
            <div><dt className="text-sm text-ink-3">Price</dt><dd className="num text-2xl">{money(priceNow, latest?.currency)}</dd><dd className="num text-sm text-ink-3">{pkr(priceNow, latest?.currency)}</dd></div>
            <div><dt className="text-sm text-ink-3">First seen</dt><dd className="num text-2xl">{prettyDate(p.first_seen)}</dd></div>
          </dl>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-ink-2">
            {p.category && <div><dt className="inline text-ink-3">Category </dt><dd className="inline">{p.category}</dd></div>}
            {p.color && <div><dt className="inline text-ink-3">Colour </dt><dd className="inline">{p.color}</dd></div>}
            {latest?.purchases_shown != null && <div><dt className="inline text-ink-3">Shown as bought by </dt><dd className="inline">{latest.purchases_shown} people</dd></div>}
            {latest?.sizes_total ? <div><dt className="inline text-ink-3">Sizes in stock </dt><dd className="inline">{latest.sizes_in_stock} of {latest.sizes_total}</dd></div> : null}
          </dl>
          <h2 className="mt-10 text-xl font-semibold">Popularity over time</h2>
          <p className="text-sm text-ink-3">Position on the retailer&apos;s list each day. Lower is better: 1 is the best-selling item.</p>
          <div className="mt-3">
            <RankChart data={[...byDate.values()]} series={series} />
          </div>
          {priceByDate.size > 1 && (
            <>
              <h2 className="mt-10 text-xl font-semibold">Price over time</h2>
              <p className="text-sm text-ink-3">Selling price each day, in rupees.</p>
              <div className="mt-3"><TrendLines data={[...priceByDate.values()]} series={["Price"]} unit="Rs" height={180} /></div>
            </>
          )}
          {boughtByDate.size > 1 && (
            <>
              <h2 className="mt-10 text-xl font-semibold">Units shown as bought</h2>
              <p className="text-sm text-ink-3">The retailer&apos;s own count of shoppers who bought this item.</p>
              <div className="mt-3"><TrendLines data={[...boughtByDate.values()]} series={["Shown as bought"]} unit="" height={180} colors={{ "Shown as bought": "#0d7a5f" }} /></div>
            </>
          )}
          {p.url && (
            <a href={p.url} target="_blank" rel="noreferrer" className="mt-8 inline-block rounded-full border border-ink px-5 py-2.5 hover:bg-ink hover:text-paper">
              View on {p.brand}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
