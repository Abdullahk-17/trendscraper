import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import Reveal from "@/components/Reveal";
import CountUp from "@/components/CountUp";
import { dates, stats } from "@/lib/queries";
import { prettyDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "How it works | Trendrail" };

const STAGES = [
  {
    k: "Watch",
    title: "We watch what sells abroad",
    body: "Every morning Trendrail follows the bestseller and new-in lists of leading international fashion retailers in London and New York, for women and men.",
    out: "What is selling, at what position, at what price",
  },
  {
    k: "Organise",
    title: "We clean and line it up",
    body: "Each product is checked, de-duplicated and stored next to the days before it, so a jacket that climbs from 40th to 4th over a week shows up as a climb, not a coincidence.",
    out: "A clean daily history for every product",
  },
  {
    k: "Read",
    title: "We read every product",
    body: "Our system reads each product's name and photo and tags it by garment, fit, fabric, print and colour, so thousands of pictures become numbers you can compare.",
    out: "Garment, fit, fabric, print and colour for every item",
  },
  {
    k: "Deliver",
    title: "You see it, ready to act on",
    body: "Your dashboard updates every morning: brands, categories, products, colour and price trends, in rupees. Download any view as a PDF for your next design meeting.",
    out: "Dashboard, downloadable PDFs and a monthly report",
  },
];

export default async function HowItWorks() {
  const [s, d] = await Promise.all([stats(), dates()]);
  return (
    <main>
      <SiteHeader />
      <section className="bg-ink px-6 pb-20 pt-16 text-paper sm:px-10">
        <p className="num text-sm uppercase tracking-widest text-white/50">How it works</p>
        <h1 className="display mt-3 max-w-[15ch] text-[clamp(3.2rem,8vw,7.5rem)]">From their shop window to your design table.</h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-white/75">
          Big retailers show the world what is selling, every day. Trendrail turns that into evidence a Pakistani brand can use before it commits to a sample run.
        </p>
        <Reveal stagger className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-4">
          {[
            [s.snapshots, "bestseller positions recorded"],
            [s.products, "products followed"],
            [s.days, "mornings of history"],
          ].map(([v, l]) => (
            <div key={l as string}>
              <CountUp to={v as number} className="display block text-5xl sm:text-6xl" />
              <span className="mt-1 block text-sm text-white/60">{l}</span>
            </div>
          ))}
          <div>
            <span className="display block text-5xl sm:text-6xl">Daily</span>
            <span className="mt-1 block text-sm text-white/60">last update {prettyDate(d.latest)}</span>
          </div>
        </Reveal>
      </section>

      <section className="px-6 py-20 sm:px-10">
        <div className="relative">
          <span aria-hidden className="flow-line absolute left-0 right-0 top-[38px] hidden h-[2px] md:block" />
          <Reveal stagger className="relative grid gap-12 md:grid-cols-4 md:gap-8">
            {STAGES.map((st, i) => (
              <div key={st.k}>
                <span className="relative z-10 flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 border-ink bg-paper">
                  <span className="display text-3xl">{i + 1}</span>
                </span>
                <p className="mt-6 text-sm uppercase tracking-widest text-dye">{st.k}</p>
                <h2 className="mt-2 text-2xl font-semibold">{st.title}</h2>
                <p className="mt-3 leading-relaxed text-ink-2">{st.body}</p>
                <p className="mt-4 border-l-2 border-tag pl-3 text-sm text-ink-3">{st.out}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="border-t border-line bg-card px-6 py-20 sm:px-10">
        <Reveal><h2 className="display text-6xl sm:text-7xl">What you can ask it</h2></Reveal>
        <Reveal stagger className="mt-12 grid gap-10 md:grid-cols-3">
          {[
            ["“Which colours are London buying this week?”", "Colour share of bestsellers, London against New York, and how it moved since last week."],
            ["“How are retailers doing jeans right now?”", "Pick a category to see each retailer's share, the fits and washes that sell, and the price range in rupees."],
            ["“Is this jacket still climbing?”", "Open any product to follow its position day by day, with its price and stock."],
            ["“What is one retailer pushing?”", "A brand page shows its category mix, colours, prices and markdowns over time."],
            ["“What should we sample?”", "Proven sellers that held the top of the list for a week or more."],
            ["“Who is discounting?”", "Share of each retailer's bestsellers on sale and the average markdown."],
          ].map(([q, a]) => (
            <div key={q}>
              <h3 className="text-xl font-semibold">{q}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{a}</p>
            </div>
          ))}
        </Reveal>
      </section>

      <section className="px-6 py-20 sm:px-10">
        <Reveal className="grid gap-10 md:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="display text-5xl">Public information only</h2>
            <p className="mt-4 max-w-[52ch] leading-relaxed text-ink-2">
              Trendrail only looks at what retailers already show every shopper: their product lists, prices and photos.
              No personal data, no customer accounts, nothing behind a login.
            </p>
          </div>
          <div className="flex flex-wrap content-center gap-4">
            <Link href="/dashboard" className="lift rounded-full bg-ink px-7 py-3 font-semibold text-paper">Try the dashboard preview</Link>
            <Link href="/pricing" className="lift rounded-full bg-tag px-7 py-3 font-semibold text-ink">See plans</Link>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
