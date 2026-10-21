import Link from "next/link";
import Nav from "@/components/Nav";
import { dates } from "@/lib/queries";
import { prettyDate } from "@/lib/format";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const d = await dates();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="border-b border-line px-4 py-4 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r md:py-6">
        <Link href="/" className="display block px-3 text-3xl">{site.name}</Link>
        <div className="mt-4 md:mt-8"><Nav /></div>
        <p className="mt-4 hidden px-3 text-sm leading-relaxed text-ink-3 md:block">
          Lists checked {prettyDate(d.latest)}
          <br />
          {d.days} {d.days === 1 ? "day" : "days"} of history
        </p>
      </aside>
      <div className="min-w-0 px-5 py-6 sm:px-8 md:py-8">{children}</div>
    </div>
  );
}
