import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { board, brands, type Gender, type ListType } from "@/lib/queries";
import { LIST_LABEL } from "@/lib/format";

type SP = Promise<{ brand?: string; gender?: string; list?: string }>;

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm ${
        active ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink-2 hover:border-ink"
      }`}
    >
      {children}
    </Link>
  );
}

export default async function Bestsellers({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const brandList = await brands();
  const brand = brandList.find((b) => b.name === sp.brand)?.name ?? brandList[0]?.name;
  const gender: Gender = sp.gender === "men" ? "men" : "women";
  const list: ListType = (["bestseller", "new_in", "featured"] as const).includes(sp.list as ListType)
    ? (sp.list as ListType)
    : "bestseller";
  const items = brand ? await board({ brand, gender, listType: list, limit: 120 }) : [];

  const href = (o: Partial<{ brand: string; gender: string; list: string }>) => {
    const q = new URLSearchParams({ brand: brand ?? "", gender, list, ...o });
    return `/dashboard/bestsellers?${q.toString()}`;
  };

  return (
    <div>
      <h1 className="display text-6xl sm:text-7xl">Bestseller boards</h1>
      <div className="mt-6 space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {brandList.map((b) => (
            <Chip key={b.name} href={href({ brand: b.name })} active={b.name === brand}>
              {b.name} <span className="opacity-60">{b.region}</span>
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip href={href({ gender: "women" })} active={gender === "women"}>Women</Chip>
          <Chip href={href({ gender: "men" })} active={gender === "men"}>Men</Chip>
          <span className="mx-2 w-px bg-line" aria-hidden />
          {(["bestseller", "new_in", "featured"] as const).map((l) => (
            <Chip key={l} href={href({ list: l })} active={l === list}>{LIST_LABEL[l]}</Chip>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-16 max-w-[50ch] text-lg text-ink-2">
          {brand} has no {LIST_LABEL[list].toLowerCase()} list for {gender} today. Try another list, or check the
          last scrape on the overview page.
        </p>
      ) : (
        <>
          <p className="mt-6 text-ink-3">{items.length} products, in the order {brand} shows them.</p>
          <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {items.map((i) => <ProductCard key={i.product_id} item={i} showBrand={false} />)}
          </div>
        </>
      )}
    </div>
  );
}
