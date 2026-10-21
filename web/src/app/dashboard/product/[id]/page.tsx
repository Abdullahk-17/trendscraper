import Link from "next/link";
import { notFound } from "next/navigation";
import RankChart from "@/components/RankChart";
import { product } from "@/lib/queries";
import { img, LIST_LABEL, money, pkr, prettyDate } from "@/lib/format";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await product(Number(id));
  if (!p) notFound();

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
      <Link href="/dashboard/bestsellers" className="text-dye hover:underline">Back to bestseller boards</Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="aspect-[3/4] overflow-hidden bg-paper-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img(p)} alt={p.name} className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0">
          <p className="text-ink-3">{p.brand}, {p.region === "UK" ? "London" : "New York"} store</p>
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
          <h2 className="mt-10 text-xl font-semibold">Rank over time</h2>
          <p className="text-sm text-ink-3">Lower is better: 1 is the top of the list.</p>
          <div className="mt-3">
            <RankChart data={[...byDate.values()]} series={series} />
          </div>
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
