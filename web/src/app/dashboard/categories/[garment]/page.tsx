import Link from "next/link";
import Reveal from "@/components/Reveal";
import TrendLines from "@/components/charts/TrendLines";
import BarRows from "@/components/BarRows";
import Locked from "@/components/Locked";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import ProductCard from "@/components/ProductCard";
import { categoryBrandSeries, categoryByBrand, categoryList, categoryMix, pivot, priceSeries, slug, topProducts } from "@/lib/insights";
import { access } from "@/lib/access";
import { swatchFor } from "@/lib/colors";

export default async function CategoryPage({ params }: { params: Promise<{ garment: string }> }) {
  const garment = decodeURIComponent((await params).garment);
  const a = await access();
  const [list, byBrand, colours, top] = await Promise.all([
    categoryList(), categoryByBrand(garment), categoryMix(garment, "colour", 8), topProducts({ garment, limit: a.full ? 12 : 4 }),
  ]);
  const me = list.find((r) => r.garment === garment);
  const [series, fits, fabrics, prices] = a.full
    ? await Promise.all([categoryBrandSeries(garment), categoryMix(garment, "fit", 6), categoryMix(garment, "fabric", 6), priceSeries({ garment })])
    : [[], [], [], []];
  const s = pivot(series);
  const p = prices.map((r) => ({ date: new Date(r.d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }), "Median price": r.median_pkr }));
  const delta = me?.share_before != null ? Math.round((me.share_now - me.share_before) * 10) / 10 : null;

  return (
    <div>
      <PrintHeader title={`${garment} category analysis`} />
      <Link href="/dashboard/categories" className="no-print text-dye hover:underline">← All categories</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="num text-sm uppercase tracking-widest text-ink-3">Category</p>
          <h1 className="display text-6xl capitalize sm:text-7xl">{garment}</h1>
        </div>
        <DownloadPdf allowed={a.pdf} label="Download category report" />
      </div>

      <Reveal stagger className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 md:grid-cols-4">
        <div><p className="text-sm text-ink-3">Share of all bestsellers</p><p className="display text-4xl">{me?.share_now ?? 0}%</p></div>
        <div><p className="text-sm text-ink-3">Change on the week</p><p className={`display text-4xl ${delta == null ? "" : delta > 0 ? "text-rise" : delta < 0 ? "text-fall" : ""}`}>{delta == null ? "–" : `${delta > 0 ? "+" : ""}${delta}`}</p></div>
        <div><p className="text-sm text-ink-3">Retailers selling it</p><p className="display text-4xl">{me?.brands ?? 0}</p></div>
        <div><p className="text-sm text-ink-3">Typical price</p><p className="display text-4xl">{me?.median_pkr ? `Rs ${Math.round(me.median_pkr / 1000)}k` : "–"}</p></div>
      </Reveal>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">How each retailer is using {garment}</h2>
        <p className="mb-4 text-sm text-ink-3">Today: share of each retailer&apos;s own bestsellers, best position, colour it sells most in, typical price.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="text-sm text-ink-3"><tr className="border-b border-ink"><th className="py-2 pr-4 font-normal">Retailer</th><th className="py-2 pr-4 font-normal">Items</th><th className="w-[30%] py-2 pr-4 font-normal">Share of its bestsellers</th><th className="py-2 pr-4 font-normal">Best position</th><th className="py-2 pr-4 font-normal">Main colour</th><th className="py-2 font-normal">Typical price</th></tr></thead>
            <Reveal as="tbody" stagger>
              {byBrand.map((r) => (
                <tr key={r.brand} className="border-b border-line">
                  <td className="py-3 pr-4"><Link href={`/dashboard/brands/${slug(r.brand)}`} className="font-medium hover:text-dye">{r.brand}</Link></td>
                  <td className="num py-3 pr-4">{r.items}</td>
                  <td className="py-3 pr-4"><span className="flex items-center gap-3"><span className="h-3 flex-1 bg-paper-2"><span className="grow block h-full bg-dye" style={{ width: `${Math.min(100, r.share * 2)}%` }} /></span><span className="num w-12 text-right">{r.share}%</span></span></td>
                  <td className="num py-3 pr-4">{r.best_rank ? `#${r.best_rank}` : "–"}</td>
                  <td className="py-3 pr-4 capitalize">{r.top_colour ? <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-ink/20" style={{ background: swatchFor(r.top_colour) }} />{r.top_colour}</span> : "–"}</td>
                  <td className="num py-3">{r.median_pkr ? `Rs ${(Math.round(r.median_pkr / 100) * 100).toLocaleString("en-PK")}` : "–"}</td>
                </tr>
              ))}
            </Reveal>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">{garment} on each retailer&apos;s bestseller list, day by day</h2>
        <p className="mb-4 text-sm text-ink-3">Share of each retailer&apos;s bestsellers that are {garment}.</p>
        {a.full ? <TrendLines data={s.data} series={s.series} height={300} /> : <Locked title="Retailer trend over time" level={a.level} height={300} />}
      </section>

      <section className="mt-14 grid gap-12 lg:grid-cols-3">
        <div>
          <h2 className="text-xl font-semibold">Colours</h2>
          <p className="mb-4 text-sm text-ink-3">Last 7 days of bestsellers.</p>
          <BarRows swatch rows={colours.map((r) => ({ label: r.v, value: r.share }))} />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Fits</h2>
          <p className="mb-4 text-sm text-ink-3">Where the name states one.</p>
          {a.full ? (fits.length ? <BarRows rows={fits.map((r) => ({ label: r.v, value: r.share }))} /> : <p className="text-ink-3">No fit named often enough.</p>) : <Locked title="Fits" level={a.level} height={220} />}
        </div>
        <div>
          <h2 className="text-xl font-semibold">Fabrics</h2>
          <p className="mb-4 text-sm text-ink-3">Where the name states one.</p>
          {a.full ? (fabrics.length ? <BarRows rows={fabrics.map((r) => ({ label: r.v, value: r.share }))} /> : <p className="text-ink-3">No fabric named often enough.</p>) : <Locked title="Fabrics" level={a.level} height={220} />}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">Price of {garment} bestsellers</h2>
        <p className="mb-4 text-sm text-ink-3">Median across retailers, in rupees.</p>
        {a.full ? <TrendLines data={p} series={["Median price"]} unit="Rs" height={200} /> : <Locked title="Price over time" level={a.level} height={200} />}
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold capitalize">Top {garment} today</h2>
        <Reveal stagger className="mt-5 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {top.map((i) => <ProductCard key={`${i.product_id}-${i.list_type}-${i.gender}`} item={i} />)}
        </Reveal>
        {!a.full && <p className="mt-6 text-sm text-ink-3">Preview shows the top 4. <Link href="/pricing" className="text-dye underline">Subscribe</Link> for the full analysis.</p>}
      </section>
    </div>
  );
}
