import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import Reveal from "@/components/Reveal";
import CountUp from "@/components/CountUp";
import { cleaningStats, dailyVolume, recentRuns, runSummary, sampleRecord, tableCounts, tagCoverage, tagsFor, viewSample } from "@/lib/pipeline";
import { img, prettyDate } from "@/lib/format";
import { swatchFor } from "@/lib/colors";

export const dynamic = "force-dynamic";
export const metadata = { title: "System walkthrough | Trendrail", robots: { index: false } };

function Station({ n, title, tech, children, lead }: { n: number; title: string; tech: string; lead: string; children: React.ReactNode }) {
  return (
    <section id={`step-${n}`} className="relative grid gap-8 border-t border-line py-16 md:grid-cols-[180px_1fr]">
      <div className="md:sticky md:top-24 md:h-fit">
        <span className="display block text-8xl text-dye">{String(n).padStart(2, "0")}</span>
        <span className="mt-2 block text-sm uppercase tracking-widest text-ink-3">{tech}</span>
      </div>
      <div>
        <Reveal>
          <h2 className="display text-5xl sm:text-6xl">{title}</h2>
          <p className="mt-4 max-w-[64ch] text-lg leading-relaxed text-ink-2">{lead}</p>
        </Reveal>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <pre className="overflow-x-auto bg-ink p-5 text-[13px] leading-relaxed text-[#c9d3ff]"><code>{children}</code></pre>;
}

const SOURCES = [
  ["Zara", "UK", "curl_cffi → site JSON", "New in, bestsellers"],
  ["ASOS", "UK", "Playwright + Chrome", "Selling fast, new in"],
  ["Abercrombie & Fitch", "US", "Playwright + Chrome", "Best sellers + units bought"],
  ["Urban Outfitters", "US", "Playwright + Chrome", "Best sellers, new arrivals"],
  ["American Eagle", "US", "Playwright + Chrome", "Bestsellers, new arrivals"],
];

export default async function Pipeline() {
  const [counts, runs, recent, vol, sample, clean, cov, view] = await Promise.all([
    tableCounts(), runSummary(), recentRuns(10), dailyVolume(), sampleRecord(), cleaningStats(), tagCoverage(), viewSample(),
  ]);
  const tags = sample ? await tagsFor(sample.product_id) : [];
  const okRuns = runs.reduce((a, r) => a + r.ok, 0);
  const allRuns = runs.reduce((a, r) => a + r.ok + r.failed, 0);
  const maxDay = Math.max(1, ...vol.map((v) => v.uk + v.us));
  const raw = sample
    ? Object.fromEntries(Object.entries(sample).filter(([k]) => !["product_id", "color", "category"].includes(k)).map(([k, v]) => [k, k === "image_url" && typeof v === "string" ? v.slice(0, 48) + "…" : v]))
    : {};

  return (
    <main>
      <SiteHeader />
      <div className="no-print bg-tag px-6 py-2 text-sm text-ink sm:px-10">Internal system walkthrough for the project demo. This page is not linked from the public site.</div>

      {/* intro */}
      <section className="bg-ink px-6 pb-20 pt-16 text-paper sm:px-10">
        <p className="num text-sm uppercase tracking-widest text-white/50">System walkthrough</p>
        <h1 className="display mt-3 max-w-[16ch] text-[clamp(3.2rem,8vw,7.5rem)]">From a shop window in London to your dashboard in Karachi.</h1>
        <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-white/75">
          Seven steps run every morning. Each panel below is live: the numbers come straight from our PostgreSQL database.
        </p>
        <div className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-4">
          {[
            [counts.snapshots, "daily list entries"],
            [counts.products, "unique products"],
            [counts.product_tags, "tags written"],
            [vol.length, "days collected"],
          ].map(([v, l]) => (
            <div key={l as string}>
              <CountUp to={v as number} className="display block text-5xl sm:text-6xl" />
              <span className="mt-1 block text-sm text-white/60">{l}</span>
            </div>
          ))}
        </div>
        {/* step strip */}
        <nav className="mt-14 flex flex-wrap items-center gap-y-3 text-sm">
          {["Sources", "Schedule", "Scrape", "Clean", "Store", "Tag", "Serve"].map((s, i, a) => (
            <span key={s} className="flex items-center">
              <a href={`#step-${i + 1}`} className="rounded-full border border-white/25 px-3 py-1.5 transition-colors hover:bg-white hover:text-ink">{i + 1}. {s}</a>
              {i < a.length - 1 && <span aria-hidden className="flow-line mx-2 h-[2px] w-6 sm:w-10" />}
            </span>
          ))}
        </nav>
      </section>

      <div className="px-6 sm:px-10">
        <Station n={1} title="Five retailers, two markets" tech="Data sources"
          lead="We read the public bestseller and new-in lists of five international retailers that Pakistani shoppers follow. Five is the pilot: adding a retailer means writing one new scraper and adding one row to the brands table.">
          <Reveal stagger className="grid gap-px bg-line sm:grid-cols-5">
            {SOURCES.map(([b, r, how, lists]) => (
              <div key={b} className="bg-paper p-5">
                <p className="num text-xs uppercase tracking-widest text-ink-3">{r === "UK" ? "London" : "New York"}</p>
                <p className="mt-2 text-lg font-semibold">{b}</p>
                <p className="mt-3 text-sm text-ink-2">{lists}</p>
                <p className="mt-2 text-xs text-dye">{how}</p>
              </div>
            ))}
          </Reveal>
        </Station>

        <Station n={2} title="Every morning at 11:00" tech="Windows Task Scheduler · run.py"
          lead="Windows Task Scheduler starts run.py. It checks the internet, then runs each retailer as its own process with a 12-minute limit, so one broken site never stops the others. Failed retailers are retried after 1 and 5 minutes, and every attempt is logged.">
          <Reveal className="grid gap-6 lg:grid-cols-2">
            <Code>{`Trendscraper daily  (Task Scheduler, 11:00)
└─ run_scheduled.bat → run_hidden.vbs
   └─ run.py
      ├─ check internet, keep PC awake
      ├─ for brand in [zara, asos, abercrombie, uo, ae]:
      │     run in its own process (12-min limit)
      │     save → PostgreSQL, log → scrape_runs
      ├─ retry failed brands after 1 min, then 5 min
      └─ tag.py  (tags + photo colour)`}</Code>
            <div>
              <p className="text-sm uppercase tracking-widest text-ink-3">Run record, all days</p>
              <p className="display mt-2 text-6xl"><CountUp to={allRuns ? (100 * okRuns) / allRuns : 0} decimals={1} suffix="%" /></p>
              <p className="text-ink-2">of {allRuns} scrape attempts succeeded (retries included)</p>
              <ul className="mt-6 space-y-2">
                {runs.map((r) => (
                  <li key={r.brand} className="grid grid-cols-[150px_1fr_60px] items-center gap-3 text-sm">
                    <span>{r.brand}</span>
                    <span className="flex h-3 overflow-hidden bg-paper-2">
                      <span className="grow block bg-rise" style={{ width: `${(100 * r.ok) / Math.max(1, r.ok + r.failed)}%` }} />
                      <span className="block bg-fall/70" style={{ width: `${(100 * r.failed) / Math.max(1, r.ok + r.failed)}%` }} />
                    </span>
                    <span className="num text-right text-ink-3">{r.days} days</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </Station>

        <Station n={3} title="Reading the lists" tech="Playwright · curl_cffi · Python 3.12"
          lead="Zara serves its products as JSON, so a light request reads it in seconds. The other four build their pages with JavaScript, so Playwright drives a real Chrome browser and reads each product off the page. Every scraper returns the same record, whatever the site.">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_260px]">
            <div>
              <p className="mb-2 text-sm uppercase tracking-widest text-ink-3">One real record from {prettyDate(String(sample?.snapshot_date ?? ""))}</p>
              <Code>{JSON.stringify(raw, null, 2)}</Code>
            </div>
            {sample?.image_url && (
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(sample)} alt={String(sample.name)} className="aspect-[3/4] w-full object-cover" />
                <figcaption className="mt-2 text-sm text-ink-3">The same product as the shopper sees it.</figcaption>
              </figure>
            )}
          </Reveal>
          <Reveal className="mt-10">
            <p className="text-sm uppercase tracking-widest text-ink-3">Scrape runs on the last full collection day, {recent[0] ? prettyDate(recent[0].started.slice(0, 10)) : ""} (table scrape_runs)</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-ink-3"><tr className="border-b border-ink"><th className="py-2 font-normal">Started</th><th className="py-2 font-normal">Brand</th><th className="py-2 font-normal">Status</th><th className="py-2 font-normal">Items</th><th className="py-2 font-normal">Time</th><th className="py-2 font-normal">Note</th></tr></thead>
                <tbody>
                  {recent.map((r, i) => (
                    <tr key={i} className="border-b border-line">
                      <td className="num py-2 pr-3">{new Date(r.started).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                      <td className="py-2 pr-3">{r.brand}</td>
                      <td className={`py-2 pr-3 ${r.status === "ok" ? "text-rise" : "text-fall"}`}>{r.status}</td>
                      <td className="num py-2 pr-3">{r.items ?? ""}</td>
                      <td className="num py-2 pr-3">{r.secs != null ? `${r.secs}s` : ""}</td>
                      <td className="max-w-[280px] truncate py-2 text-ink-3">{r.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </Station>

        <Station n={4} title="Cleaning on the way in" tech="Python · validation rules"
          lead="Web data is messy, so every record is checked before it is saved. Prices written as text become numbers, a sale price is kept only when it is lower than the full price, duplicates are dropped at three levels, missing values stay empty rather than guessed, and failed runs are recorded.">
          <Reveal stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [clean.with_price, "entries with a parsed price", "“$49.95” → 49.95"],
              [clean.with_sale, "entries with a valid sale price", "kept only if lower than full price"],
              [clean.multi_day, "products linked across days", "one product row, many daily snapshots"],
              [clean.with_image, "products with a photo for colour", "background and skin removed first"],
            ].map(([v, l, n]) => (
              <div key={l as string} className="border-t-2 border-ink pt-4">
                <CountUp to={v as number} className="display block text-5xl" />
                <p className="mt-1 font-medium">{l}</p>
                <p className="mt-1 text-sm text-ink-3">{n}</p>
              </div>
            ))}
          </Reveal>
        </Station>

        <Station n={5} title="Stored in PostgreSQL" tech="PostgreSQL 18 · 5 tables + 2 views"
          lead="Each product is stored once. Every day it appears on a list adds one row to snapshots, which is the time series every trend is computed from. The run log, the tags and the subscriptions live in the same database.">
          <Reveal stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["brands", counts.brands, "retailer, market, active flag"],
              ["products", counts.products, "brand + product number (unique), name, image"],
              ["snapshots", counts.snapshots, "date, list, gender, rank, price, sale price, sizes"],
              ["product_tags", counts.product_tags, "garment, fit, fabric, print, colour"],
              ["scrape_runs", counts.scrape_runs, "every attempt: ok or failed, items, error"],
              ["subscriptions", counts.subs ?? 0, "plans bought on this website"],
            ].map(([t, n, cols]) => (
              <div key={t as string} className="lift border border-ink/20 bg-card p-5">
                <p className="font-mono text-sm text-dye">{t}</p>
                <CountUp to={n as number} className="display mt-2 block text-4xl" />
                <p className="mt-1 text-sm text-ink-3">rows · {cols}</p>
              </div>
            ))}
          </Reveal>
          <Reveal className="mt-10">
            <p className="text-sm uppercase tracking-widest text-ink-3">Entries saved per day, UK and US</p>
            <div className="mt-4 flex h-44 items-end gap-[3px]">
              {vol.map((v, i) => (
                <div key={v.day} className="group relative flex flex-1 flex-col justify-end" title={`${prettyDate(v.day)}: ${v.uk + v.us} entries`}>
                  <span className="block origin-bottom bg-dye transition-transform duration-700 group-hover:opacity-80" style={{ height: `${(v.us / maxDay) * 176}px`, transitionDelay: `${i * 15}ms` }} />
                  <span className="block bg-ink" style={{ height: `${(v.uk / maxDay) * 176}px` }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-ink-3">
              <span>{prettyDate(vol[0]?.day)}</span>
              <span className="flex gap-4"><span><span className="mr-1 inline-block h-2 w-2 bg-ink" />UK</span><span><span className="mr-1 inline-block h-2 w-2 bg-dye" />US</span></span>
              <span>{prettyDate(vol[vol.length - 1]?.day)}</span>
            </div>
          </Reveal>
        </Station>

        <Station n={6} title="Turning products into tags" tech="tag.py · Pillow · k-means"
          lead="tag.py reads each new product's name against a fashion term list for garment, fit, fabric and print. Then it opens the photo, crops the centre, removes the background and skin tones, groups the remaining pixels with k-means and maps the biggest group to a colour family.">
          <Reveal className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="text-sm uppercase tracking-widest text-ink-3">Products tagged, by tag type</p>
              <ul className="mt-4 space-y-3">
                {cov.map((c, i) => (
                  <li key={c.tag_type} className="grid grid-cols-[90px_1fr_60px] items-center gap-3">
                    <span className="capitalize">{c.tag_type}</span>
                    <span className="h-4 bg-paper-2"><span className="grow block h-full bg-ink" style={{ width: `${c.pct}%`, ["--d" as string]: `${i * 80}ms` }} /></span>
                    <span className="num text-right">{c.pct}%</span>
                  </li>
                ))}
              </ul>
            </div>
            {sample && (
              <div>
                <p className="text-sm uppercase tracking-widest text-ink-3">The record from step 3, after tagging</p>
                <p className="mt-3 text-lg">{String(sample.name)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <span key={t.tag_type + t.tag_value} className="flex items-center gap-2 rounded-full border border-ink/20 bg-card px-3 py-1.5 text-sm">
                      {t.tag_type.includes("colour") && <span className="h-3 w-3 rounded-full border border-ink/20" style={{ background: swatchFor(t.tag_value) }} />}
                      <span className="text-ink-3">{t.tag_type.replace("_", " ")}</span>
                      <span className="font-medium">{t.tag_value}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Reveal>
        </Station>

        <Station n={7} title="Served to your dashboard" tech="SQL views · Next.js"
          lead="Two SQL views do the analysis inside the database: v_product_tags picks one colour per product (photo first), and v_tag_daily counts every tag per day, brand, list and gender with a rank weight (1/rank, so #1 counts more than #50). The website reads these views and draws the dashboard and the monthly report.">
          <Reveal>
            <p className="text-sm uppercase tracking-widest text-ink-3">v_tag_daily: top colour rows for the latest day</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="text-ink-3"><tr className="border-b border-ink">{["date", "region", "brand", "gender", "colour", "n", "list_size", "rank_weight"].map((h) => <th key={h} className="py-2 pr-3 font-mono font-normal">{h}</th>)}</tr></thead>
                <tbody>
                  {view.map((v, i) => (
                    <tr key={i} className="border-b border-line">
                      <td className="num py-2 pr-3">{v.snapshot_date}</td><td className="py-2 pr-3">{v.region}</td><td className="py-2 pr-3">{v.brand}</td>
                      <td className="py-2 pr-3">{v.gender}</td><td className="py-2 pr-3">{v.tag_value}</td><td className="num py-2 pr-3">{v.n}</td>
                      <td className="num py-2 pr-3">{v.list_size}</td><td className="num py-2 pr-3">{v.rank_weight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
          <Reveal stagger className="mt-10 flex flex-wrap gap-4">
            <Link href="/dashboard" className="lift rounded-full bg-ink px-6 py-3 font-semibold text-paper">Open the dashboard</Link>
            <Link href="/account/report" className="lift rounded-full border border-ink px-6 py-3 font-semibold">See the monthly report</Link>
            <Link href="/pricing" className="lift rounded-full bg-tag px-6 py-3 font-semibold text-ink">Plans and pricing</Link>
          </Reveal>
        </Station>

        <section className="border-t border-line py-16">
          <Reveal>
            <h2 className="display text-5xl">The whole system on one page</h2>
            <p className="mt-3 max-w-[60ch] text-ink-2">The architecture diagram from our research paper, drawn in draw.io.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/architecture.png" alt="Trendrail system architecture: sources, collection, storage, processing, presentation, with scheduling and control below" className="mt-8 w-full border border-line bg-white" />
          </Reveal>
        </section>
      </div>
    </main>
  );
}
