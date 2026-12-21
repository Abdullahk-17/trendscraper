import Link from "next/link";
import Nav from "@/components/Nav";
import { dates } from "@/lib/queries";
import { prettyDate } from "@/lib/format";
import { site } from "@/lib/site";
import { currentSubscription } from "@/lib/account";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [d, sub] = await Promise.all([dates(), currentSubscription()]);
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="no-print border-b border-line px-4 py-4 md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-r md:py-6">
        <Link href="/" className="display block px-3 text-3xl">{site.name}</Link>
        <div className="mt-4 md:mt-8"><Nav allowed={sub?.plan.access.tabs} preview={!sub} /></div>
        <p className="mt-4 hidden px-3 text-sm leading-relaxed text-ink-3 md:block">
          <span className="live-dot mr-2" />Lists checked {prettyDate(d.latest)}
          <br />
          {d.days} {d.days === 1 ? "day" : "days"} of history
        </p>
        <div className="mt-auto hidden px-3 md:block">
          {sub ? (
            <Link href="/account" className="lift block rounded-md bg-card p-3 text-sm">
              <span className="block font-semibold">{sub.brand_name}</span>
              <span className="text-ink-3">{sub.plan.name} plan · Account</span>
            </Link>
          ) : (
            <Link href="/pricing" className="lift block rounded-md bg-tag p-3 text-sm text-ink">
              <span className="block font-semibold">Free preview</span>
              <span>Basic trends only. Subscribe for full analysis and PDF downloads →</span>
            </Link>
          )}
        </div>
      </aside>
      <div className="min-w-0 px-5 py-6 sm:px-8 md:py-8">{children}</div>
    </div>
  );
}
