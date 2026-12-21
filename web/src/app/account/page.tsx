import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import Reveal from "@/components/Reveal";
import { currentSubscription } from "@/lib/account";
import { PLANS, rs } from "@/lib/plans";
import { changePlan, signOut } from "../checkout/actions";
import { stats, dates } from "@/lib/queries";
import { prettyDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your account | Trendrail" };

const TABS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/bestsellers", label: "Bestseller boards" },
  { href: "/dashboard/rising", label: "Rising and proven" },
  { href: "/dashboard/trends", label: "Trend explorer" },
  { href: "/dashboard/prices", label: "Price intelligence" },
];

export default async function Account({ searchParams }: { searchParams: Promise<{ welcome?: string; changed?: string }> }) {
  const [sp, sub, s, d] = await Promise.all([searchParams, currentSubscription(), stats(), dates()]);

  if (!sub) {
    return (
      <main>
        <SiteHeader />
        <section className="px-6 py-24 sm:px-10">
          <h1 className="display text-7xl">No subscription yet</h1>
          <p className="mt-4 max-w-[50ch] text-lg text-ink-2">Choose a plan to open your account, your dashboard and your first report.</p>
          <Link href="/pricing" className="lift mt-8 inline-block rounded-full bg-ink px-7 py-3 font-semibold text-paper">See plans</Link>
        </section>
      </main>
    );
  }

  const p = sub.plan;
  const invoice = `TR-${new Date(sub.started_at).getFullYear()}-${String(sub.id).padStart(4, "0")}`;
  return (
    <main>
      <SiteHeader />
      {sp.welcome && (
        <div className="bg-rise px-6 py-4 text-white sm:px-10">
          <p className="rail-label"><strong>Subscription active.</strong> Welcome to Trendrail, {sub.contact_name.split(" ")[0]}. Invoice {invoice} has been sent to {sub.email}.</p>
        </div>
      )}
      {sp.changed && (
        <div className="bg-dye px-6 py-4 text-white sm:px-10"><p className="rail-label">Plan changed to <strong>{p.name}</strong>.</p></div>
      )}

      <section className="px-6 pb-10 pt-14 sm:px-10">
        <p className="num text-sm uppercase tracking-widest text-ink-3">Your account</p>
        <h1 className="display mt-2 text-[clamp(3.2rem,7vw,6.5rem)]">{sub.brand_name}</h1>
        <p className="mt-2 text-lg text-ink-2">{sub.contact_name} · {sub.email}{sub.city ? ` · ${sub.city}` : ""}</p>
      </section>

      <Reveal stagger className="grid gap-6 px-6 sm:px-10 lg:grid-cols-3">
        <div className="bg-ink p-8 text-paper">
          <p className="text-sm uppercase tracking-widest text-white/50">Plan</p>
          <p className="display mt-3 text-6xl">{p.name}</p>
          <p className="num mt-2 text-white/80">{rs(sub.amount_pkr)} {sub.billing === "annual" ? "a year" : "a month"}</p>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-white/60">Status</dt><dd className="flex items-center gap-2"><span className="live-dot" /> Active</dd></div>
            <div className="flex justify-between"><dt className="text-white/60">Started</dt><dd>{prettyDate(sub.started_at.slice(0, 10))}</dd></div>
            <div className="flex justify-between"><dt className="text-white/60">Renews</dt><dd>{prettyDate(sub.renews_at.slice(0, 10))}</dd></div>
            <div className="flex justify-between"><dt className="text-white/60">Invoice</dt><dd className="num">{invoice}</dd></div>
            <div className="flex justify-between"><dt className="text-white/60">Payment</dt><dd className="capitalize">{sub.payment_method === "jazzcash" ? "JazzCash / Easypaisa" : sub.payment_method === "card" ? "Card" : "Bank transfer"}</dd></div>
          </dl>
        </div>

        <div className="border border-ink/20 bg-card p-8">
          <p className="text-sm uppercase tracking-widest text-ink-3">Your dashboard</p>
          <ul className="mt-4 space-y-1">
            {TABS.map((t) => {
              const ok = p.access.tabs.includes(t.href);
              return (
                <li key={t.href}>
                  {ok ? (
                    <Link href={t.href} className="group flex items-center justify-between rounded-sm px-2 py-2.5 hover:bg-paper-2">
                      <span>{t.label}</span>
                      <span className="text-dye transition-transform group-hover:translate-x-1">→</span>
                    </Link>
                  ) : (
                    <span className="flex items-center justify-between px-2 py-2.5 text-ink-3">
                      <span>{t.label}</span>
                      <span className="text-xs uppercase tracking-wide">Growth+</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-ink-3">Data updated {prettyDate(d.latest)} · {s.products.toLocaleString()} products · {s.days} days of history</p>
        </div>

        <div className="border border-ink/20 bg-card p-8">
          <p className="text-sm uppercase tracking-widest text-ink-3">Downloads</p>
          <div className="mt-4 space-y-3">
            <Link href="/account/report" className="lift block bg-paper p-4">
              <span className="block font-semibold">Monthly trend report</span>
              <span className="text-sm text-ink-3">December 2026 · print or save as PDF</span>
            </Link>
            {p.access.export ? (
              <a href="/api/export" className="lift block bg-paper p-4">
                <span className="block font-semibold">Full data export (CSV)</span>
                <span className="text-sm text-ink-3">Every product, rank and price · opens in Excel</span>
              </a>
            ) : (
              <div className="block border border-dashed border-ink/25 p-4 text-ink-3">
                <span className="block font-semibold">Full data export (CSV)</span>
                <span className="text-sm">Included with Premium</span>
              </div>
            )}
          </div>
        </div>
      </Reveal>

      <section className="px-6 py-16 sm:px-10">
        <Reveal><h2 className="text-2xl font-semibold">Change plan</h2></Reveal>
        <Reveal stagger className="mt-5 grid gap-4 sm:grid-cols-3">
          {PLANS.map((x) => (
            <form key={x.id} action={changePlan} className={`flex items-center justify-between gap-4 p-5 ${x.id === p.id ? "bg-paper-2" : "border border-ink/20"}`}>
              <input type="hidden" name="plan" value={x.id} />
              <span>
                <span className="block font-semibold">{x.name}</span>
                <span className="num text-sm text-ink-3">{rs(x.monthly)} / month</span>
              </span>
              {x.id === p.id ? (
                <span className="text-sm text-ink-3">Current</span>
              ) : (
                <button className="lift rounded-full border border-ink px-4 py-1.5 text-sm hover:bg-ink hover:text-paper">
                  {x.monthly > p.monthly ? "Upgrade" : "Switch"}
                </button>
              )}
            </form>
          ))}
        </Reveal>
        <form action={signOut} className="mt-12">
          <button className="text-sm text-ink-3 underline-offset-4 hover:underline">Sign out</button>
        </form>
      </section>
    </main>
  );
}
