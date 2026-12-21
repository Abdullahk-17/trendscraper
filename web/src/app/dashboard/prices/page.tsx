import { access } from "@/lib/access";
import Locked from "@/components/Locked";
import Chip from "@/components/Chip";
import { markdowns, priceBands, type Gender, type PriceRow } from "@/lib/queries";
import { money } from "@/lib/format";

type SP = Promise<{ gender?: string }>;

async function PricesFull({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const gender = sp.gender === "men" ? "men" : sp.gender === "women" ? "women" : undefined;
  const [bands, md] = await Promise.all([priceBands(gender as Gender | undefined), markdowns()]);
  const groups = new Map<string, PriceRow[]>();
  bands.forEach((b) => groups.set(b.label, [...(groups.get(b.label) ?? []), b]));
  const maxPkr = Math.max(1, ...bands.map((b) => b.median_pkr));

  return (
    <div className="space-y-14">
      <section>
        <h1 className="display text-6xl sm:text-7xl">Price intelligence</h1>
        <p className="mt-3 max-w-[70ch] text-lg leading-relaxed text-ink-2">
          What today&apos;s bestsellers cost, by product group and brand. Medians are converted to rupees at approximate
          rates so London and New York can sit on one scale.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Chip href="/dashboard/prices" active={!gender}>Women and men</Chip>
          <Chip href="/dashboard/prices?gender=women" active={gender === "women"}>Women</Chip>
          <Chip href="/dashboard/prices?gender=men" active={gender === "men"}>Men</Chip>
        </div>
      </section>

      {[...groups.entries()].map(([group, rows]) => (
        <section key={group}>
          <h2 className="text-2xl font-semibold">{group}</h2>
          <table className="mt-4 w-full max-w-4xl text-left">
            <thead className="text-sm text-ink-3">
              <tr className="border-b border-ink">
                <th className="py-2 pr-4 font-normal">Brand</th>
                <th className="w-[40%] py-2 pr-4 font-normal">Median, in rupees</th>
                <th className="py-2 pr-4 text-right font-normal">Middle half of prices</th>
                <th className="py-2 text-right font-normal">Items</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.brand} className="border-b border-line">
                  <td className="py-2.5 pr-4">{r.brand} <span className="text-ink-3">{r.region}</span></td>
                  <td className="py-2.5 pr-4">
                    <span className="flex items-center gap-3">
                      <span className="h-2.5 bg-ink" style={{ width: `${(r.median_pkr / maxPkr) * 100}%` }} />
                      <span className="num whitespace-nowrap">Rs {(Math.round(r.median_pkr / 100) * 100).toLocaleString("en-PK")}</span>
                    </span>
                  </td>
                  <td className="num py-2.5 pr-4 text-right text-ink-2">
                    {money(r.p25, r.currency)} to {money(r.p75, r.currency)}
                  </td>
                  <td className="num py-2.5 text-right text-ink-3">{r.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <section>
        <h2 className="text-2xl font-semibold">Markdowns on bestseller lists</h2>
        <p className="mt-1 text-ink-3">A bestseller on sale is clearing stock; a full-price bestseller is genuine demand.</p>
        <table className="mt-4 w-full max-w-3xl text-left">
          <thead className="text-sm text-ink-3">
            <tr className="border-b border-ink">
              <th className="py-2 pr-4 font-normal">Brand</th>
              <th className="py-2 pr-4 text-right font-normal">On sale</th>
              <th className="py-2 pr-4 text-right font-normal">Average discount</th>
              <th className="py-2 text-right font-normal">Bestsellers</th>
            </tr>
          </thead>
          <tbody>
            {md.map((m) => (
              <tr key={m.brand} className="border-b border-line">
                <td className="py-2.5 pr-4">{m.brand} <span className="text-ink-3">{m.region}</span></td>
                <td className="num py-2.5 pr-4 text-right">{m.pct}%</td>
                <td className="num py-2.5 pr-4 text-right">{m.avg_discount != null ? `${m.avg_discount}%` : ""}</td>
                <td className="num py-2.5 text-right text-ink-3">{m.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}


export default async function PricesGate(props: Parameters<typeof PricesFull>[0]) {
  const a = await access();
  if (!a.full) {
    return (
      <div>
        <h1 className="display text-6xl sm:text-7xl">Price intelligence</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-ink-2">Part of the full dashboard on the Growth and Premium plans.</p>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Locked title="Price intelligence" level={a.level} height={300} />
          <Locked title="Charts and downloadable PDF" level={a.level} height={300} />
        </div>
      </div>
    );
  }
  return PricesFull(props);
}
