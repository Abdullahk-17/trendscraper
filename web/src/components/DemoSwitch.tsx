"use client";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { viewAs } from "@/lib/demo-actions";

const AS = [
  { id: "visitor", label: "Visitor", note: "locked preview" },
  { id: "starter", label: "Starter", note: "Rs 4,900" },
  { id: "growth", label: "Growth", note: "Rs 11,900" },
  { id: "premium", label: "Premium", note: "Rs 24,900" },
];

/** Floating presenter bar (only after /admin/demo turns it on): switch the plan you are viewing as, on the same page. */
export default function DemoSwitch({ current }: { current: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(true);
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="no-print fixed bottom-4 right-4 z-50 rounded-full bg-tag px-4 py-2 text-sm font-semibold text-ink shadow-lg">
        Demo: {AS.find((a) => a.id === current)?.label}
      </button>
    );
  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-full bg-ink p-1.5 pl-4 text-sm text-paper shadow-[0_20px_50px_-15px_rgba(0,0,0,.6)]">
      <span className="num mr-2 text-[11px] uppercase tracking-[0.2em] text-tag">View as</span>
      {AS.map((a) => (
        <form key={a.id} action={viewAs}>
          <input type="hidden" name="as" value={a.id} />
          <input type="hidden" name="back" value={path} />
          <button className={`rounded-full px-3 py-1.5 transition-colors ${current === a.id ? "bg-tag font-semibold text-ink" : "hover:bg-white/10"}`} title={a.note}>
            {a.label}
          </button>
        </form>
      ))}
      <button onClick={() => setOpen(false)} aria-label="Hide" className="ml-1 rounded-full px-2 py-1.5 text-paper/60 hover:text-paper">×</button>
    </div>
  );
}
