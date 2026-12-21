import Link from "next/link";

/** Stands in for an analysis panel in preview mode. Draws a generic chart shape only: no real data is sent to the browser. */
export default function Locked({ title, level = 0, height = 260 }: { title: string; level?: number; height?: number }) {
  return (
    <div className="relative overflow-hidden border border-ink/15 bg-card" style={{ height }}>
      <svg aria-hidden viewBox="0 0 400 160" preserveAspectRatio="none" className="absolute inset-0 h-full w-full opacity-25 blur-[2px]">
        {[0, 40, 80, 120].map((y) => <line key={y} x1="0" x2="400" y1={y + 20} y2={y + 20} stroke="#6b7489" strokeDasharray="2 4" />)}
        <path d="M0 120 C60 100 90 60 140 70 S220 110 260 70 330 30 400 40" fill="none" stroke="#121a2e" strokeWidth="3" />
        <path d="M0 90 C50 95 100 120 160 100 S240 60 300 80 360 110 400 95" fill="none" stroke="#3346d3" strokeWidth="3" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-paper/55 p-6 text-center backdrop-blur-[1px]">
        <span aria-hidden className="text-2xl">🔒</span>
        <p className="mt-2 font-semibold">{title}</p>
        <p className="mt-1 max-w-[34ch] text-sm text-ink-2">
          {level === 0 ? "You are viewing the free preview. Subscribe to unlock the full analysis and PDF downloads." : "Included with the Growth and Premium plans."}
        </p>
        <Link href={level === 0 ? "/pricing" : "/account"} className="lift mt-4 rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper">
          {level === 0 ? "See plans" : "Upgrade"}
        </Link>
      </div>
    </div>
  );
}
