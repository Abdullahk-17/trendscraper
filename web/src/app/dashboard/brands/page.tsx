import Link from "next/link";
import Reveal from "@/components/Reveal";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import { brandCards, slug } from "@/lib/insights";
import { access } from "@/lib/access";
import { swatchFor } from "@/lib/colors";

export const metadata = { title: "Brands | Trendrail" };

export default async function Brands() {
  const [cards, a] = await Promise.all([brandCards(), access()]);
  return (
    <div>
      <PrintHeader title="Brands" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-6xl sm:text-7xl">Brands</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-ink-2">Pick a retailer to see what it sells most, the colours it is pushing, and how its prices and markdowns move.</p>
        </div>
        <DownloadPdf allowed={a.pdf} />
      </div>
      <Reveal stagger className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((b) => (
          <Link key={b.name} href={`/dashboard/brands/${slug(b.name)}`} className="lift group block border border-ink/15 bg-card p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="num text-xs uppercase tracking-widest text-ink-3">{b.region === "UK" ? "London" : "New York"}</p>
                <h2 className="mt-1 text-2xl font-semibold">{b.name}</h2>
              </div>
              <span className="text-dye transition-transform group-hover:translate-x-1">→</span>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-y-4 text-sm">
              <div><dt className="text-ink-3">Sells most</dt><dd className="mt-0.5 text-base font-medium capitalize">{b.top_garment ?? "–"}{b.top_garment_share != null && <span className="num ml-1 text-ink-3">{b.top_garment_share}%</span>}</dd></div>
              <div><dt className="text-ink-3">Top colour</dt><dd className="mt-0.5 flex items-center gap-2 text-base font-medium capitalize">{b.top_colour && <span className="h-3 w-3 rounded-full border border-ink/20" style={{ background: swatchFor(b.top_colour) }} />}{b.top_colour ?? "–"}</dd></div>
              <div><dt className="text-ink-3">Typical bestseller</dt><dd className="num mt-0.5 text-base font-medium">{b.median_pkr ? `Rs ${(Math.round(b.median_pkr / 100) * 100).toLocaleString("en-PK")}` : "–"}</dd></div>
              <div><dt className="text-ink-3">On sale</dt><dd className="num mt-0.5 text-base font-medium">{b.on_sale_pct != null ? `${b.on_sale_pct}%` : "–"}</dd></div>
            </dl>
            <p className="mt-5 border-t border-line pt-3 text-sm text-ink-3">{b.products.toLocaleString()} products followed · {b.days} days</p>
          </Link>
        ))}
      </Reveal>
    </div>
  );
}
