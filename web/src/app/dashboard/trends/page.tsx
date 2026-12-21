import { access } from "@/lib/access";
import Locked from "@/components/Locked";
import Link from "next/link";
import Chip from "@/components/Chip";
import ProductCard from "@/components/ProductCard";
import { dates, productsWithTag, tagTrends, type Gender } from "@/lib/queries";
import { prettyDate } from "@/lib/format";
import { swatchFor } from "@/lib/colors";

const TYPES = [
  { key: "colour", label: "Colour" },
  { key: "garment", label: "Garment" },
  { key: "fit", label: "Fit and length" },
  { key: "fabric", label: "Fabric" },
  { key: "print", label: "Print" },
  { key: "detail", label: "Details" },
] as const;

type SP = Promise<{ type?: string; gender?: string; region?: string; tag?: string }>;

function signal(best: number, pushed: number | null) {
  if (pushed == null) return null;
  if (best >= 2 && best >= pushed * 1.4) return { text: "Selling ahead of supply", cls: "text-rise" };
  if (pushed >= 2 && pushed >= best * 1.6) return { text: "Pushed, not yet selling", cls: "text-fall" };
  return null;
}

async function TrendsFull({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const type = TYPES.find((t) => t.key === sp.type)?.key ?? "colour";
  const gender = sp.gender === "men" ? "men" : sp.gender === "women" ? "women" : undefined;
  const region = sp.region === "UK" || sp.region === "US" ? sp.region : undefined;
  const [d, rows] = await Promise.all([dates(), tagTrends({ tagType: type, gender: gender as Gender | undefined, region })]);
  const selected = rows.find((r) => r.tag_value === sp.tag)?.tag_value ?? null;
  const items = selected ? await productsWithTag(type, selected, gender as Gender | undefined) : [];
  const max = Math.max(1, ...rows.map((r) => Math.max(r.share_now ?? 0, r.share_before ?? 0, r.new_in_share ?? 0)));

  const href = (o: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { type, gender, region, ...o };
    Object.entries(merged).forEach(([k, v]) => v && q.set(k, v));
    return `/dashboard/trends?${q.toString()}`;
  };

  return (
    <div>
      <h1 className="display text-6xl sm:text-7xl">Trend explorer</h1>
      <p className="mt-3 max-w-[72ch] text-lg leading-relaxed text-ink-2">
        How much of today&apos;s bestsellers carry each colour, garment, fit, fabric, print or detail
        {d.compare ? `, compared with ${prettyDate(d.compare)}` : ""}. The second bar shows the same share among new
        arrivals: what brands are putting out, against what shoppers are buying.
      </p>

      <div className="mt-6 space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TYPES.map((t) => <Chip key={t.key} href={href({ type: t.key, tag: undefined })} active={t.key === type}>{t.label}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip href={href({ gender: undefined })} active={!gender}>Women and men</Chip>
          <Chip href={href({ gender: "women" })} active={gender === "women"}>Women</Chip>
          <Chip href={href({ gender: "men" })} active={gender === "men"}>Men</Chip>
          <span className="mx-2 w-px bg-line" aria-hidden />
          <Chip href={href({ region: undefined })} active={!region}>London and New York</Chip>
          <Chip href={href({ region: "UK" })} active={region === "UK"}>London</Chip>
          <Chip href={href({ region: "US" })} active={region === "US"}>New York</Chip>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-12 max-w-[55ch] text-lg text-ink-2">
          No products are tagged yet. Tags are added after each daily scrape; you can also run tag.bat once to tag
          everything already collected.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="text-sm text-ink-3">
              <tr className="border-b border-ink">
                <th className="py-2 pr-4 font-normal">{TYPES.find((t) => t.key === type)?.label}</th>
                <th className="w-[38%] py-2 pr-4 font-normal">Share of bestsellers, and of new arrivals</th>
                <th className="py-2 pr-4 text-right font-normal">Bestsellers</th>
                <th className="py-2 pr-4 text-right font-normal">Week change</th>
                <th className="py-2 pr-4 text-right font-normal">London / New York</th>
                <th className="py-2 font-normal">Signal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const sig = signal(r.share_now, r.new_in_share);
                const active = r.tag_value === selected;
                return (
                  <tr key={r.tag_value} className={`border-b border-line ${active ? "bg-paper-2" : ""}`}>
                    <td className="py-3 pr-4">
                      <Link href={href({ tag: active ? undefined : r.tag_value })} scroll={false} className="flex items-center gap-2 capitalize hover:text-dye">
                        {type === "colour" && (
                          <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-ink/20" style={{ background: swatchFor(r.tag_value) }} />
                        )}
                        {r.tag_value}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="relative block h-2.5">
                        {r.share_before != null && (
                          <span className="absolute inset-y-[-3px] left-0 border border-ink/35" style={{ width: `${(r.share_before / max) * 100}%` }} />
                        )}
                        <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${(r.share_now / max) * 100}%` }} />
                      </span>
                      <span className="mt-1.5 block h-1.5 bg-dye/80" style={{ width: `${((r.new_in_share ?? 0) / max) * 100}%` }} />
                    </td>
                    <td className="num py-3 pr-4 text-right">{r.share_now}%</td>
                    <td className={`num py-3 pr-4 text-right ${r.delta == null ? "text-ink-3" : r.delta > 0 ? "text-rise" : r.delta < 0 ? "text-fall" : "text-ink-3"}`}>
                      {r.delta == null ? "" : `${r.delta > 0 ? "+" : ""}${r.delta} pts`}
                    </td>
                    <td className="num py-3 pr-4 text-right text-ink-2">
                      {r.uk_share ?? 0}% / {r.us_share ?? 0}%
                    </td>
                    <td className={`py-3 text-sm ${sig?.cls ?? ""}`}>{sig?.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-ink-3">
            Black bar: share of bestsellers today{d.compare ? "; outline: a week ago" : ""}. Blue bar: share of new arrivals.
            Click any row to see the products.
          </p>
        </div>
      )}

      {selected && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold capitalize">{selected} on today&apos;s bestseller lists</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {items.map((i) => <ProductCard key={`${i.product_id}-${i.gender}`} item={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}


export default async function TrendsGate(props: Parameters<typeof TrendsFull>[0]) {
  const a = await access();
  if (!a.full) {
    return (
      <div>
        <h1 className="display text-6xl sm:text-7xl">Colour and style trends</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-ink-2">Part of the full dashboard on the Growth and Premium plans.</p>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Locked title="Colour and style trends" level={a.level} height={300} />
          <Locked title="Charts and downloadable PDF" level={a.level} height={300} />
        </div>
      </div>
    );
  }
  return TrendsFull(props);
}
