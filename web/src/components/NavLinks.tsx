"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/dashboard", label: "Dashboard" },
];

export default function NavLinks({ dark = false }: { dark?: boolean }) {
  const path = usePathname();
  return (
    <>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={path.startsWith(l.href) ? "page" : undefined}
          className={`draw hidden sm:inline ${dark ? "text-white/80 hover:text-white" : "text-ink-2 hover:text-ink"}`}
        >
          {l.label}
        </Link>
      ))}
    </>
  );
}
