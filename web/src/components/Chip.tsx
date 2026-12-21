import Link from "next/link";

export default function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm ${
        active ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink-2 hover:border-ink"
      }`}
    >
      {children}
    </Link>
  );
}
