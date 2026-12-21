import Link from "next/link";
import { cookies } from "next/headers";
import { currentSubscription } from "@/lib/account";
import { demoMode, viewAs } from "@/lib/demo-actions";
import { designList, designSlug } from "@/lib/designs";

export const metadata = { title: "Demo controls | Trendrail", robots: { index: false } };
export const dynamic = "force-dynamic";

const PLANS = [
  { id: "visitor", name: "Visitor", what: "Free preview: headline numbers, top 3 designs, locked charts, locked PDF button." },
  { id: "starter", name: "Starter", what: "Rs 4,900 a month. Overviews and the monthly report; full analysis still locked." },
  { id: "growth", name: "Growth", what: "Rs 11,900 a month. Every design brief, every chart, Download PDF on every page." },
  { id: "premium", name: "Premium", what: "Rs 24,900 a month. Growth plus the data export (CSV)." },
];

export default async function DemoControls() {
  const on = (await cookies()).get("tr_demo")?.value === "1";
  const sub = await currentSubscription();
  const current = sub?.plan.id ?? "visitor";
  const top = (await designList()).find((d) => d.status === "Rising") ?? (await designList())[0];
  const pages = [
    ["Design trends", "/dashboard/designs"],
    ...(top ? [[`Design brief: ${top.style} ${top.garment}`, `/dashboard/designs/${designSlug(top)}`]] : []),
    ["Brand: Zara", "/dashboard/brands/zara"],
    ["Category: jeans", "/dashboard/categories/jeans"],
    ["Monthly report (PDF page)", "/account/report"],
    ["Pricing", "/pricing"],
  ];

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <div className="mb-8 bg-tag px-5 py-3 text-sm">Presenter page for the project demo. Not linked from the public site.</div>
      <h1 className="display text-6xl">Demo controls</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-ink-2">
        Show the instructor the locked preview, then unlock the same page by switching plan, then download the PDF. No checkout or
        card needed. Currently viewing as <b>{PLANS.find((p) => p.id === current)?.name}</b>.
      </p>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">1. View the site as</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          {PLANS.map((p) => (
            <form key={p.id} action={viewAs} className={`flex flex-col border p-5 ${current === p.id ? "border-ink bg-ink text-paper" : "border-ink/25"}`}>
              <input type="hidden" name="as" value={p.id} />
              <input type="hidden" name="back" value="/admin/demo" />
              <p className="text-xl font-semibold">{p.name}</p>
              <p className={`mt-2 flex-1 text-sm ${current === p.id ? "text-paper/80" : "text-ink-2"}`}>{p.what}</p>
              <button className={`lift mt-4 rounded-full px-4 py-2 text-sm font-semibold ${current === p.id ? "bg-tag text-ink" : "bg-ink text-paper"}`}>
                {current === p.id ? "Viewing now" : `View as ${p.name}`}
              </button>
            </form>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">2. Floating switcher</h2>
        <p className="mt-2 max-w-[70ch] text-ink-2">
          Puts a small &quot;View as&quot; bar in the bottom-right corner of every page, so you can flip between Visitor and Growth on the
          page you are showing. It is {on ? "on" : "off"}. It never appears in a downloaded PDF.
        </p>
        <form action={demoMode} className="mt-4">
          <input type="hidden" name="on" value={on ? "0" : "1"} />
          <button className="lift rounded-full border border-ink px-5 py-2 font-semibold">{on ? "Turn the switcher off" : "Turn the switcher on"}</button>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">3. Pages to show</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map(([t, h]) => (
            <li key={h}><Link href={h} className="lift flex items-center justify-between border border-ink/20 px-4 py-3 capitalize hover:border-ink">{t} <span>→</span></Link></li>
          ))}
        </ul>
      </section>

      <section className="mt-10 max-w-[75ch]">
        <h2 className="text-2xl font-semibold">4. Showing a PDF</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink-2">
          <li>View as Visitor, open a design brief: the brief and charts are locked and the PDF button shows a lock.</li>
          <li>Switch to Growth on the same page: everything unlocks.</li>
          <li>Press <b>Download design brief</b>, choose <b>Save as PDF</b>, save, and open the file. It has the Trendrail header and no menus.</li>
          <li>Backup: ready-made PDFs are in the <b>Trendrail_Sample_PDFs</b> folder on the Desktop, in case the print dialog misbehaves.</li>
        </ol>
      </section>
    </main>
  );
}
