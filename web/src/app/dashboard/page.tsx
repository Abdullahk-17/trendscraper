import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { categoryMix, colorShift, dates, rising, stats, topPerBrand } from "@/lib/queries";
import { prettyDate } from "@/lib/format";
import { designList, designName, designSlug } from "@/lib/designs";
import { swatchFor } from "@/lib/colors";

export default async function Overview() {
  const [d, s, top, colors, cats, climbers] = await Promise.all([
    dates(), stats(), topPerBrand(1), colorShift(), categoryMix(), rising(6),
  ]);
  const designs = await designList();
  const maxColor = Math.max(1, ...colors.map((c) => Math.max(c.now, c.before ?? 0)));
  const maxCat = Math.max(1, ...cats.map((c) => c.n));

  return (
    <div className="space-y-14">
      <header>
        <h1 className="display text-6xl sm:text-7xl">This morning</h1>
        <p className="mt-3 max-w-[70ch] text-lg leading-relaxed text-ink-2">
          {s.lists} bestseller and new-in lists, checked {prettyDate(d.latest)}. {s.products.toLocaleString()} products
          tracked over {s.days} {s.days === 1 ? "day" : "days"}
          {d.compare ? `, compared here with ${prettyDate(d.compare)}.` : ". Movement shows up once a week of history has built."}
        </p>
      </header>

      {designs.length > 0 && (
        <section>
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-2xl font-semibold">Designs moving this week</h2>
            <Link href="/dashboard/designs" className="text-dye hover:underline">All design trends</Link>
          </div>
          <div className="grid gap-px border border-ink bg-ink sm:grid-cols-2 lg:grid-cols-4">
            {designs.slice(0, 4).map((x, i) => (
              <Link key={designSlug(x)} href={`/dashboard/designs/${designSlug(x)}`} className="group bg-card p-5 transition-colors hover:bg-paper">
                <p className="num text-xs text-ink-3">0{i + 1} · {x.status}</p>
                <p className="display mt-2 text-3xl capitalize leading-none group-hover:text-dye">{designName(x)}</p>
                <p className="mt-3 text-sm text-ink-2">{x.of_garment}% of {x.garment} · {x.growth == null ? "new this week" : `${x.growth > 0 ? "+" : ""}${x.growth}% on the week`}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Number one at each brand</h2>
          <Link href="/dashboard/bestsellers" className="text-dye hover:underline">All bestseller boards</Link>
        </div>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-6">
          {top.map((t) => <ProductCard key={t.brand} item={t} />)}
        </div>
      </section>

      <section className="grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold">Colours on bestseller lists</h2>
          <p className="mt-1 text-ink-3">
            Share of today&apos;s bestsellers{d.compare ? ", with the bar outline showing a week ago" : ""}.
          </p>
          <ul className="mt-6 space-y-3">
            {colors.map((c) => {
              const diff = c.before != null ? c.now - c.before : null;
              return (
                <li key={c.color} className="grid grid-cols-[110px_1fr_70px] items-center gap-3">
                  <span className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full border border-ink/20" style={{ background: swatchFor(c.color) }} />
                    {c.color}
                  </span>
                  <span className="relative h-5">
                    {c.before != null && (
                      <span className="absolute inset-y-0 left-0 border border-ink/40" style={{ width: `${(c.before / maxColor) * 100}%` }} />
                    )}
                    <span className="absolute inset-y-1 left-0 bg-ink" style={{ width: `${(c.now / maxColor) * 100}%` }} />
                  </span>
                  <span className="num text-right">
                    {c.now}%
                    {diff != null && Math.abs(diff) >= 0.5 && (
                      <span className={diff > 0 ? "ml-1 text-rise" : "ml-1 text-fall"}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-semibold">What the bestsellers are</h2>
          <p className="mt-1 text-ink-3">Categories among today&apos;s bestsellers, where the brand gives one.</p>
          <ul className="mt-6 space-y-3">
            {cats.map((c) => (
              <li key={c.category} className="grid grid-cols-[130px_1fr_40px] items-center gap-3">
                <span className="truncate">{c.category}</span>
                <span className="h-3 bg-paper-2"><span className="block h-full bg-dye" style={{ width: `${(c.n / maxCat) * 100}%` }} /></span>
                <span className="num text-right">{c.n}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {climbers.length > 0 && (
        <section>
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-2xl font-semibold">Climbing fastest</h2>
            <Link href="/dashboard/rising" className="text-dye hover:underline">Rising and proven</Link>
          </div>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-6">
            {climbers.map((c) => <ProductCard key={`${c.product_id}-${c.gender}`} item={c} />)}
          </div>
        </section>
      )}

    </div>
  );
}
