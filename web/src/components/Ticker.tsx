/** A slow kinetic strip of real movements from the data. Pauses on hover; static for reduced motion. */
export type TickerItem = { label: string; value: string; tone: "up" | "down" | "flat" };

export default function Ticker({ items }: { items: TickerItem[] }) {
  if (!items.length) return null;
  const row = (
    <ul className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((i, k) => (
        <li key={k} className="flex items-baseline gap-3 whitespace-nowrap">
          <span className="display text-4xl capitalize sm:text-5xl">{i.label}</span>
          <span className={`num text-lg ${i.tone === "up" ? "text-rise" : i.tone === "down" ? "text-fall" : "text-ink-3"}`}>
            {i.value}
          </span>
          <span aria-hidden className="ml-6 inline-block h-2 w-2 rotate-45 bg-ink/30" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="ticker group relative overflow-hidden border-y border-ink/15 bg-tag py-5 text-ink" aria-label="Trends moving this week">
      <div className="ticker-track flex w-max group-hover:[animation-play-state:paused]">
        {row}
        <div aria-hidden className="flex">{row}</div>
      </div>
    </div>
  );
}
