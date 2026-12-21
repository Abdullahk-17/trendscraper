import Link from "next/link";
import Reveal from "@/components/Reveal";
import Locked from "@/components/Locked";
import DownloadPdf from "@/components/DownloadPdf";
import PrintHeader from "@/components/PrintHeader";
import { access } from "@/lib/access";
import { cities, designList, designName, designProducts, designSlug, STATUS_NOTE, STATUS_STYLE, type DesignRow, type Status } from "@/lib/designs";
import { img } from "@/lib/format";

export const metadata = { title: "Design trends | Trendrail" };

const rs = (n: number | null) => (n ? `Rs ${(Math.round(n / 100) * 100).toLocaleString("en-PK")}` : "–");
const pct = (g: number | null) => (g == null ? "new" : `${g > 0 ? "+" : ""}${g}%`);

function Badge({ s }: { s: Status }) {
  return <span className={`num inline-block rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${STATUS_STYLE[s]}`}>{s}</span>;
}

export default async function Designs() {
  const a = await access();
  const all = await designList();
  const hot = all.filter((d) => d.status === "Rising" || d.status === "New wave");
  const spot = [...hot, ...all.filter((d) => !hot.includes(d))].slice(0, 3);
  const pics = await Promise.all(spot.map((d) => designProducts(d, 1)));
  const groups: { title: string; note: string; rows: DesignRow[] }[] = [
    { title: "Rising now", note: "Taking more bestseller places than last week. The ones to sample first.", rows: all.filter((d) => d.status === "Rising" || d.status === "New wave") },
    { title: "Proven sellers", note: "Big and stable at several retailers. Safe bets for a core range.", rows: all.filter((d) => d.status === "Proven" || d.status === "Steady") },
    { title: "Cooling", note: "Losing places. Clear stock, don't reorder.", rows: all.filter((d) => d.status === "Cooling") },
  ];

  return (
    <div>
      <PrintHeader title="Design trends" subtitle="last 7 days vs the 7 before" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="num text-sm uppercase tracking-widest text-ink-3">The design desk</p>
          <h1 className="display text-6xl sm:text-7xl">Design trends</h1>
          <p className="mt-3 max-w-[68ch] text-lg leading-relaxed text-ink-2">
            The designs spreading across leading retailers in London and New York this week. A design is a garment plus what
            makes it different: <em>baggy</em> jeans, <em>faux suede</em> jackets, <em>lace trim</em> camis. Each one opens into
            a brief your team can sample from.
          </p>
        </div>
        <DownloadPdf allowed={a.pdf} label="Download trend list" />
      </div>

      {/* spotlight */}
      <Reveal stagger className="mt-10 grid gap-5 md:grid-cols-3">
        {spot.map((d, i) => (
          <Link key={designSlug(d)} href={`/dashboard/designs/${designSlug(d)}`}
            className="lift group relative flex min-h-[340px] flex-col justify-end overflow-hidden bg-ink text-paper">
            {pics[i][0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img(pics[i][0])} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55 transition duration-700 group-hover:scale-105 group-hover:opacity-70" />
            )}
            <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
            <span className="num absolute left-5 top-4 text-6xl text-paper/25">0{i + 1}</span>
            <div className="relative p-5">
              <Badge s={d.status} />
              <h2 className="display mt-3 text-4xl capitalize leading-none">{designName(d)}</h2>
              <p className="mt-2 text-sm text-paper/80">{cities(d.regions).join(" & ")} · {d.retailers} {d.retailers === 1 ? "retailer" : "retailers"}</p>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-paper/20 pt-3 text-sm">
                <div><dt className="text-paper/60">of {d.garment}</dt><dd className="num text-lg">{d.of_garment}%</dd></div>
                <div><dt className="text-paper/60">on week</dt><dd className="num text-lg">{pct(d.growth)}</dd></div>
                <div><dt className="text-paper/60">price</dt><dd className="num text-lg">{d.median_pkr ? `${Math.round(d.median_pkr / 1000)}k` : "–"}</dd></div>
              </dl>
            </div>
          </Link>
        ))}
      </Reveal>

      {!a.full && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-ink/15 bg-tag/40 px-5 py-4">
          <p>Preview shows the top three designs in full. Subscribers get every design, its brief, and the charts behind it.</p>
          <Link href="/pricing" className="lift rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper">See plans</Link>
        </div>
      )}

      {groups.map((g) => g.rows.length > 0 && (
        <section key={g.title} className="mt-14">
          <h2 className="text-2xl font-semibold">{g.title} <span className="num text-base font-normal text-ink-3">{g.rows.length}</span></h2>
          <p className="mb-4 text-ink-3">{g.note}</p>
          {a.full ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="text-sm text-ink-3">
                  <tr className="border-b border-ink">
                    <th className="py-2 pr-4 font-normal">Design</th><th className="py-2 pr-4 font-normal">Signal</th>
                    <th className="w-[22%] py-2 pr-4 font-normal">Share of its category</th><th className="py-2 pr-4 font-normal">On the week</th>
                    <th className="py-2 pr-4 font-normal">Where</th><th className="py-2 pr-4 font-normal">New launches</th><th className="py-2 font-normal">Typical price</th>
                  </tr>
                </thead>
                <Reveal as="tbody" stagger>
                  {g.rows.slice(0, 25).map((d) => (
                    <tr key={designSlug(d)} className="border-b border-line">
                      <td className="py-3 pr-4"><Link href={`/dashboard/designs/${designSlug(d)}`} className="font-medium capitalize hover:text-dye">{designName(d)} →</Link></td>
                      <td className="py-3 pr-4"><Badge s={d.status} /></td>
                      <td className="py-3 pr-4"><span className="flex items-center gap-3"><span className="h-3 flex-1 bg-paper-2"><span className="grow block h-full bg-dye" style={{ width: `${Math.min(100, d.of_garment)}%` }} /></span><span className="num w-12 text-right">{d.of_garment}%</span></span></td>
                      <td className={`num py-3 pr-4 ${d.growth == null ? "text-dye" : d.growth > 0 ? "text-rise" : d.growth < 0 ? "text-fall" : ""}`}>{pct(d.growth)}</td>
                      <td className="py-3 pr-4 text-sm">{cities(d.regions).join(" & ")} <span className="text-ink-3">· {d.retailers}</span></td>
                      <td className="num py-3 pr-4">{d.new_recent || "–"}</td>
                      <td className="num py-3">{rs(d.median_pkr)}</td>
                    </tr>
                  ))}
                </Reveal>
              </table>
            </div>
          ) : (
            <>
              <ul className="flex flex-wrap gap-2">
                {g.rows.slice(0, 8).map((d) => (
                  <li key={designSlug(d)} className="rounded-full border border-ink/20 px-3 py-1 capitalize text-ink-2">{designName(d)}</li>
                ))}
                {g.rows.length > 8 && <li className="px-3 py-1 text-ink-3">+{g.rows.length - 8} more</li>}
              </ul>
              <div className="mt-4"><Locked title={`${g.title}: shares, momentum and prices`} level={a.level} height={170} /></div>
            </>
          )}
        </section>
      ))}

      <section className="mt-14 border-t border-line pt-6 text-sm text-ink-3">
        <p><b className="text-ink-2">How to read this.</b> Share of its category = of every item of that garment on bestseller lists this week (all jeans, say), the share that are this design. On the week = change in bestseller places against the previous 7 days. New launches = times the design appeared on new-in lists, a sign retailers are still adding it.</p>
        <p className="mt-2">Signals: {(Object.keys(STATUS_NOTE) as Status[]).map((s) => `${s}, ${STATUS_NOTE[s]}`).join(". ")}.</p>
      </section>
    </div>
  );
}
