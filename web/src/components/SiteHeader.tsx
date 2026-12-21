import Link from "next/link";
import { site } from "@/lib/site";
import { currentSubscription } from "@/lib/account";
import NavLinks from "./NavLinks";

/** Header for every public page except the landing hero, which draws its own over the 3D rail. */
export default async function SiteHeader({ dark = false }: { dark?: boolean }) {
  const sub = await currentSubscription();
  return (
    <header
      className={`no-print sticky top-0 z-40 flex items-center justify-between gap-4 px-6 py-4 backdrop-blur-md sm:px-10 ${
        dark ? "bg-ink/80 text-paper" : "border-b border-line/70 bg-paper/80"
      }`}
    >
      <Link href="/" className="display text-3xl">{site.name}</Link>
      <nav className="flex items-center gap-5 text-sm">
        <NavLinks dark={dark} />
        {sub ? (
          <Link href="/account" className={`lift rounded-full px-4 py-2 font-medium ${dark ? "bg-paper text-ink" : "bg-ink text-paper"}`}>
            {sub.brand_name}
          </Link>
        ) : (
          <Link href="/pricing" className={`lift rounded-full px-4 py-2 font-medium ${dark ? "bg-tag text-ink" : "bg-ink text-paper"}`}>
            Get started
          </Link>
        )}
      </nav>
    </header>
  );
}
