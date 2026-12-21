"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

const GROUPS = [
  { label: "", items: [{ href: "/dashboard", label: "Overview" }] },
  {
    label: "Analyse",
    items: [
      { href: "/dashboard/designs", label: "Design trends" },
      { href: "/dashboard/brands", label: "Brands" },
      { href: "/dashboard/categories", label: "Categories" },
      { href: "/dashboard/bestsellers", label: "Products" },
    ],
  },
  {
    label: "Trends",
    items: [
      { href: "/dashboard/rising", label: "Rising and proven" },
      { href: "/dashboard/trends", label: "Colour and style" },
      { href: "/dashboard/prices", label: "Prices" },
    ],
  },
];

/** `allowed` = tabs the visitor's plan unlocks; undefined means preview mode. */
export default function Nav({ allowed, preview }: { allowed?: string[]; preview?: boolean }) {
  const path = usePathname();
  const full = ["/dashboard/rising", "/dashboard/trends", "/dashboard/prices"];
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {GROUPS.map((g) => (
        <div key={g.label} className="flex gap-1 md:mb-3 md:flex-col">
          {g.label && <p className="hidden px-3 pb-1 pt-2 text-[11px] uppercase tracking-widest text-ink-3 md:block">{g.label}</p>}
          {g.items.map((i) => {
            const active = i.href === "/dashboard" ? path === i.href : path.startsWith(i.href) || (i.href === "/dashboard/bestsellers" && path.startsWith("/dashboard/product"));
            const locked = preview ? full.includes(i.href) : allowed ? !allowed.includes(i.href) : false;
            return (
              <Link
                key={i.href}
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-[15px] transition-colors ${
                  active ? "text-paper" : locked ? "text-ink-3" : "text-ink-2 hover:bg-paper-2"
                }`}
              >
                {active && <motion.span layoutId="dash-nav" className="absolute inset-0 rounded-md bg-ink" transition={{ type: "spring", stiffness: 450, damping: 36 }} />}
                <span className="relative">{i.label}</span>
                {locked && <span className="relative ml-3 text-[11px]" aria-label="Locked">🔒</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
