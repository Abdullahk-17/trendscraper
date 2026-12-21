import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import TrendLines from "@/components/charts/TrendLines";
import BarRows from "@/components/BarRows";
import Locked from "@/components/Locked";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import ProductCard from "@/components/ProductCard";
import { brandByName, brandTagNow, brandTagSeries, pivot, priceSeries, topProducts, brandCards } from "@/lib/insights";
import { access } from "@/lib/access";

export default async function BrandPage({ params }: { params: Promise<{ brand: string }> }) {
  const { brand } = await params;
  const b = await brandByName(brand);
  if (!b) notFound();
  const a = await access();
  const [card, garmentsNow, coloursNow, top] = await Promise.all([
    brandCards().then((r) => r.find((x) => x.name === b.name)),
    brandTagNow(b.id, "garment", 8), brandTagNow(b.id, "colour", 8), topProducts({ brandId: b.id, limit: a.full ? 12 : 4 }),
  ]);
  const [gSeries, cSeries, prices, fits] = a.full
    ? await Promise.all([brandTagSeries(b.id, "garment", 5), brandTagSeries(b.id, "colour", 5), priceSeries({ brandId: b.id }), brandTagNow(b.id, "fit", 6)])
    : [[], [], [], []];
  const g = pivot(gSeries);
  const c = pivot(cSeries);
  const p = prices.map((r) => ({ date: new Date(r.d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }), "Median price": r.median_pkr, "On sale": r.on_sale }));

  return (
    <div>
      <PrintHeader title={`${b.name} brand analysis`} />
      <Link href="/dashboard/brands" className="no-print text-dye hover:underline">← All brands</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="num text-sm uppercase tracking-widest text-ink-3">{b.region === "UK" ? "London" : "New York"} store</p>
          <h1 className="display text-6xl sm:text-7xl">{b.name}</h1>
        </div>
        <DownloadPdf allowed={a.pdf} label="Download brand report" />
      </div>

      <Reveal stagger className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 md:grid-cols-4">
        <div><p className="text-sm text-ink-3">Products followed</p><p className="display text-4xl">{card?.products.toLocaleString()}</p></div>
        <div><p className="text-sm text-ink-3">Sells most</p><p className="display text-4xl capitalize">{card?.top_garment ?? "–"}</p></div>
        <div><p className="text-sm text-ink-3">Typical bestseller</p><p className="display text-4xl">{card?.median_pkr ? `Rs ${Math.round(card.median_pkr / 1000)}k` : "–"}</p></div>
        <div><p className="text-sm text-ink-3">On sale today</p><p className="display text-4xl">{card?.on_sale_pct ?? 0}%</p></div>
      </Reveal>

      <section className="mt-12 grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">What {b.name} sells most</h2>
          <p className="mb-4 text-sm text-ink-3">Share of its bestsellers today; outline shows a week ago.</p>
          <BarRows rows={garmentsNow.map((r) => ({ label: r.v, value: r.now, before: a.full ? r.before : null }))} />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Colours it is selling</h2>
          <p className="mb-4 text-sm text-ink-3">Measured from product photos.</p>
          <BarRows swatch rows={coloursNow.map((r) => ({ label: r.v, value: r.now, before: a.full ? r.before : null }))} />
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">Category mix over time</h2>
        <p className="mb-4 text-sm text-ink-3">Daily share of {b.name}&apos;s bestsellers, top five garments.</p>
        {a.full ? <TrendLines data={g.data} series={g.series} /> : <Locked title="Category mix over time" level={a.level} />}
      </section>

      <section className="mt-14 grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Colour trend</h2>
          <p className="mb-4 text-sm text-ink-3">Daily share of bestsellers by colour.</p>
          {a.full ? <TrendLines data={c.data} series={c.series} height={240} /> : <Locked title="Colour trend" level={a.level} height={240} />}
        </div>
        <div>
          <h2 className="text-xl font-semibold">Price and markdowns</h2>
          <p className="mb-4 text-sm text-ink-3">Median bestseller price in rupees, and share on sale.</p>
          {a.full ? (
            <div className="grid gap-4">
              <TrendLines data={p} series={["Median price"]} unit="Rs" height={150} />
              <TrendLines data={p} series={["On sale"]} unit="%" height={110} colors={{ "On sale": "#b8432f" }} />
            </div>
          ) : <Locked title="Price and markdowns" level={a.level} height={240} />}
        </div>
      </section>

      {a.full && fits.length > 0 && (
        <section className="mt-14 max-w-2xl">
          <h2 className="text-xl font-semibold">Fits on its bestsellers</h2>
          <p className="mb-4 text-sm text-ink-3">Where the product name states one.</p>
          <BarRows rows={fits.map((r) => ({ label: r.v, value: r.now, before: r.before }))} />
        </section>
      )}

      <section className="mt-14">
        <h2 className="text-xl font-semibold">Top of {b.name} today</h2>
        <Reveal stagger className="mt-5 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {top.map((i) => <ProductCard key={`${i.product_id}-${i.list_type}-${i.gender}`} item={i} />)}
        </Reveal>
        {!a.full && <p className="mt-6 text-sm text-ink-3">Preview shows the top 4. <Link href="/pricing" className="text-dye underline">Subscribe</Link> to see the full list.</p>}
      </section>
    </div>
  );
}
