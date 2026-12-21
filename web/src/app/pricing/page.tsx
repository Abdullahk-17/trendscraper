import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PlanCards from "@/components/PlanCards";
import Reveal from "@/components/Reveal";
import { COMPARE, PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pricing | Trendrail" };

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <span className="text-rise" aria-label="Included">●</span>;
  if (v === false) return <span className="text-ink-3/60" aria-label="Not included">–</span>;
  return <span className="num">{v}</span>;
}

const DELIVERABLES = [
  {
    title: "The monthly report",
    body: "A printable PDF on the first of every month: what climbed, which colours and garments gained share, price bands in rupees, and the ten styles we would sample.",
    href: "/account/report",
    cta: "See a sample",
  },
  {
    title: "The live dashboard",
    body: "Updated every morning. Bestseller boards for every brand, rising and proven styles, the trend explorer and price intelligence.",
    href: "/dashboard",
    cta: "Open the dashboard",
  },
  {
    title: "The raw data",
    body: "Every product, rank and price we have collected, as a spreadsheet you can pivot yourself. Premium only.",
    href: "/how-it-works",
    cta: "How Trendrail works",
  },
];

export default function Pricing() {
  return (
    <main>
      <SiteHeader />
      <section className="px-6 pb-16 pt-16 sm:px-10">
        <p className="num text-sm uppercase tracking-widest text-ink-3">Plans and packages</p>
        <h1 className="display mt-3 max-w-[14ch] text-[clamp(3.2rem,8vw,7.5rem)]">Know what sells before you sample it.</h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-ink-2">
          A year of Trendrail costs less than one sample run that doesn&apos;t sell. Pick a plan, cancel any time, and the first
          month&apos;s report is yours to judge against your own sell-through.
        </p>
        <div className="mt-12"><PlanCards /></div>
      </section>

      <section className="border-t border-line px-6 py-20 sm:px-10">
        <Reveal><h2 className="display text-6xl sm:text-7xl">What you actually receive</h2></Reveal>
        <Reveal stagger className="mt-12 grid gap-10 md:grid-cols-3">
          {DELIVERABLES.map((d, i) => (
            <div key={d.title} className="border-t-2 border-ink pt-5">
              <span className="num text-sm text-ink-3">0{i + 1}</span>
              <h3 className="mt-2 text-2xl font-semibold">{d.title}</h3>
              <p className="mt-3 max-w-[40ch] leading-relaxed text-ink-2">{d.body}</p>
              <Link href={d.href} className="draw mt-4 inline-block text-dye">{d.cta}</Link>
            </div>
          ))}
        </Reveal>
      </section>

      <section className="bg-card px-6 py-20 sm:px-10">
        <Reveal><h2 className="display text-6xl sm:text-7xl">Side by side</h2></Reveal>
        <Reveal className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="py-4 pr-6 font-normal text-ink-3">Feature</th>
                {PLANS.map((p) => (
                  <th key={p.id} className={`py-4 pr-6 text-lg ${p.featured ? "text-dye" : ""}`}>{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((r) => (
                <tr key={r.label} className="border-b border-line transition-colors hover:bg-paper">
                  <td className="py-3.5 pr-6">{r.label}</td>
                  <td className="py-3.5 pr-6"><Cell v={r.starter} /></td>
                  <td className="py-3.5 pr-6"><Cell v={r.growth} /></td>
                  <td className="py-3.5 pr-6"><Cell v={r.premium} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </section>

      <section className="px-6 py-20 sm:px-10">
        <Reveal stagger className="grid gap-10 md:grid-cols-3">
          {[
            ["How do I pay?", "Bank transfer or card, invoiced monthly or yearly in rupees. Yearly plans get two months free."],
            ["Where does the data come from?", "From the public bestseller and new-in lists of leading international fashion retailers in London and New York, followed every morning and organised by our own system."],
            ["Can I change plans?", "Yes, upgrade or downgrade from your account page at any time; the change applies from the next billing date."],
          ].map(([q, a]) => (
            <div key={q}>
              <h3 className="text-lg font-semibold">{q}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{a}</p>
            </div>
          ))}
        </Reveal>
      </section>

      <footer className="flex flex-col gap-3 border-t border-line px-6 py-10 text-sm text-ink-3 sm:flex-row sm:justify-between sm:px-10">
        <span>Trendrail. Built in Karachi.</span>
        <span>Prices in Pakistani rupees, excluding tax.</span>
      </footer>
    </main>
  );
}
