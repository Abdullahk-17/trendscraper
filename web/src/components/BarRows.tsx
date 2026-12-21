import Reveal from "./Reveal";
import { swatchFor } from "@/lib/colors";

/** Horizontal share bars that grow in when revealed; optional outline for last week and colour swatches. */
export default function BarRows({ rows, swatch = false, unit = "%", max }: {
  rows: { label: string; value: number; before?: number | null; note?: string }[]; swatch?: boolean; unit?: string; max?: number;
}) {
  const top = max ?? Math.max(1, ...rows.map((r) => Math.max(r.value, r.before ?? 0)));
  return (
    <Reveal as="ul" className="space-y-2.5">
      {rows.map((r, i) => {
        const delta = r.before != null ? Math.round((r.value - r.before) * 10) / 10 : null;
        return (
          <li key={r.label} className="grid grid-cols-[minmax(90px,140px)_1fr_auto] items-center gap-3">
            <span className="flex items-center gap-2 truncate capitalize">
              {swatch && <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-ink/20" style={{ background: swatchFor(r.label) }} />}
              {r.label}
            </span>
            <span className="relative h-4 bg-paper-2">
              {r.before != null && <span className="absolute inset-y-0 left-0 border border-ink/40" style={{ width: `${(r.before / top) * 100}%` }} />}
              <span className="grow block h-full bg-ink" style={{ width: `${(r.value / top) * 100}%`, ["--d" as string]: `${i * 50}ms` }} />
            </span>
            <span className="num min-w-[86px] text-right text-sm">
              {r.value}{unit}
              {delta != null && delta !== 0 && <span className={`ml-1 ${delta > 0 ? "text-rise" : "text-fall"}`}>{delta > 0 ? "+" : ""}{delta}</span>}
              {r.note && <span className="ml-1 text-ink-3">{r.note}</span>}
            </span>
          </li>
        );
      })}
    </Reveal>
  );
}
