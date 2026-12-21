"use client";
import Link from "next/link";

/** Subscribers on Growth or Premium print the page to PDF (print styles hide navigation). Everyone else sees an upgrade link. */
export default function DownloadPdf({ allowed, label = "Download PDF" }: { allowed: boolean; label?: string }) {
  if (!allowed)
    return (
      <Link href="/pricing" className="no-print inline-flex items-center gap-2 rounded-full border border-ink/30 px-4 py-2 text-sm text-ink-2 hover:border-ink">
        <span aria-hidden>🔒</span> {label}
      </Link>
    );
  return (
    <button onClick={() => window.print()} className="no-print lift inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
      <span aria-hidden>↓</span> {label}
    </button>
  );
}
