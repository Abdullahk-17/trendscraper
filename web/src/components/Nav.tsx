"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/bestsellers", label: "Bestseller boards" },
  { href: "/dashboard/rising", label: "Rising and proven" },
  { href: "/dashboard/trends", label: "Trend explorer" },
  { href: "/dashboard/prices", label: "Price intelligence" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.map((i) => {
        const active = i.href === "/dashboard" ? path === i.href : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-[15px] ${
              active ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
