import { access } from "@/lib/access";
import Locked from "@/components/Locked";
import ProductCard from "@/components/ProductCard";
import { dates, proven, rising } from "@/lib/queries";
import { prettyDate } from "@/lib/format";

async function RisingFull() {
  const [d, up, steady] = await Promise.all([dates(), rising(24), proven(24, 7)]);
  return (
    <div className="space-y-16">
      <section>
        <h1 className="display text-6xl sm:text-7xl">Climbing</h1>
        <p className="mt-3 max-w-[65ch] text-lg leading-relaxed text-ink-2">
          {d.compare
            ? `Bestsellers that moved furthest up their list between ${prettyDate(d.compare)} and ${prettyDate(d.latest)}, weighted so a jump from 40 to 10 counts more than 12 to 9.`
            : "Rank movement needs a week of daily history. Keep the daily scrape running and this fills in automatically."}
        </p>
        {up.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {up.map((i) => <ProductCard key={`${i.product_id}-${i.gender}`} item={i} />)}
          </div>
        )}
      </section>
      <section>
        <h2 className="display text-5xl sm:text-6xl">Proven sellers</h2>
        <p className="mt-3 max-w-[65ch] text-lg leading-relaxed text-ink-2">
          In a brand&apos;s top 20 on at least seven separate days. These are the safest bets to sample.
        </p>
        {steady.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {steady.map((i) => (
              <div key={`${i.product_id}-${i.gender}`}>
                <ProductCard item={i} />
                <p className="num mt-1 text-xs text-ink-3">{i.top20_days} days in the top 20, best rank {i.best_rank}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-ink-3">Nothing has spent seven days in a top 20 yet.</p>
        )}
      </section>
    </div>
  );
}


export default async function RisingGate() {
  const a = await access();
  if (!a.full) {
    return (
      <div>
        <h1 className="display text-6xl sm:text-7xl">Rising and proven styles</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-ink-2">Part of the full dashboard on the Growth and Premium plans.</p>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Locked title="Rising and proven styles" level={a.level} height={300} />
          <Locked title="Charts and downloadable PDF" level={a.level} height={300} />
        </div>
      </div>
    );
  }
  return RisingFull();
}
