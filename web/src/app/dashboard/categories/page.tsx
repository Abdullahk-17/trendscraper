import Link from "next/link";
import Reveal from "@/components/Reveal";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import { categoryList } from "@/lib/insights";
import { access } from "@/lib/access";

export const metadata = { title: "Categories | Trendrail" };

export default async function Categories() {
  const [rows, a] = await Promise.all([categoryList(), access()]);
  const max = Math.max(1, ...rows.map((r) => r.share_now));
  return (
    <div>
      <PrintHeader title="Categories" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-6xl sm:text-7xl">Categories</h1>
          <p className="mt-3 max-w-[62ch] text-lg text-ink-2">Every garment on today&apos;s bestseller lists. Open one to see how each retailer uses it, in which colours and fits, at what price.</p>
        </div>
        <DownloadPdf allowed={a.pdf} />
      </div>
      <div className="mt-10 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead className="text-sm text-ink-3">
            <tr className="border-b border-ink">
              <th className="py-3 pr-4 font-normal">Category</th>
              <th className="w-[38%] py-3 pr-4 font-normal">Share of bestsellers today</th>
              <th className="py-3 pr-4 font-normal">Week change</th>
              <th className="py-3 pr-4 font-normal">Retailers</th>
              <th className="py-3 font-normal">Typical price</th>
            </tr>
          </thead>
          <Reveal as="tbody" stagger>
            {rows.map((r, i) => {
              const delta = r.share_before != null ? Math.round((r.share_now - r.share_before) * 10) / 10 : null;
              return (
                <tr key={r.garment} className="group border-b border-line transition-colors hover:bg-card">
                  <td className="py-3 pr-4">
                    <Link href={`/dashboard/categories/${encodeURIComponent(r.garment)}`} className="flex items-center gap-2 text-lg font-medium capitalize">
                      {r.garment}<span className="text-dye opacity-0 transition-opacity group-hover:opacity-100">→</span>
                    </Link>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="flex items-center gap-3">
                      <span className="h-3 flex-1 bg-paper-2"><span className="grow block h-full bg-ink" style={{ width: `${(r.share_now / max) * 100}%`, ["--d" as string]: `${Math.min(i, 12) * 40}ms` }} /></span>
                      <span className="num w-12 text-right">{r.share_now}%</span>
                    </span>
                  </td>
                  <td className={`num py-3 pr-4 ${delta == null || delta === 0 ? "text-ink-3" : delta > 0 ? "text-rise" : "text-fall"}`}>
                    {delta == null ? "–" : `${delta > 0 ? "+" : ""}${delta} pts`}
                  </td>
                  <td className="num py-3 pr-4">{r.brands}</td>
                  <td className="num py-3">{r.median_pkr ? `Rs ${(Math.round(r.median_pkr / 100) * 100).toLocaleString("en-PK")}` : "–"}</td>
                </tr>
              );
            })}
          </Reveal>
        </table>
      </div>
    </div>
  );
}
