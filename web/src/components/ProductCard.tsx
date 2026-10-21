import Link from "next/link";
import type { BoardItem } from "@/lib/queries";
import { img, money, pkr } from "@/lib/format";

export function Movement({ rank, prev }: { rank: number; prev: number | null }) {
  if (prev == null) return <span className="text-ink-3">new</span>;
  const d = prev - rank;
  if (d === 0) return <span className="text-ink-3">held</span>;
  return d > 0 ? (
    <span className="text-rise">up {d}</span>
  ) : (
    <span className="text-fall">down {-d}</span>
  );
}

export default function ProductCard({ item, showBrand = true }: { item: BoardItem; showBrand?: boolean }) {
  const onSale = item.sale_price != null && item.price != null && item.sale_price < item.price;
  const sellThrough =
    item.sizes_total && item.sizes_in_stock != null && item.sizes_total > 0
      ? Math.round(100 * (1 - item.sizes_in_stock / item.sizes_total))
      : null;
  return (
    <Link href={`/dashboard/product/${item.product_id}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden bg-paper-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img(item)} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        <span className="display absolute left-2 top-1 text-5xl text-white [text-shadow:0_1px_12px_rgba(18,26,46,.55)]">
          {item.rank}
        </span>
        {item.purchases_shown != null && (
          <span className="num absolute bottom-2 left-2 rounded-sm bg-ink/85 px-2 py-0.5 text-xs text-white">
            {item.purchases_shown.toLocaleString()} bought
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate text-ink-3">{showBrand ? item.brand : item.category ?? ""}</span>
        <span className="num shrink-0"><Movement rank={item.rank} prev={item.prev_rank} /></span>
      </div>
      <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug">{item.name}</p>
      <p className="num mt-1 text-sm">
        {onSale ? (
          <>
            <span className="text-fall">{money(item.sale_price, item.currency)}</span>{" "}
            <s className="text-ink-3">{money(item.price, item.currency)}</s>
          </>
        ) : (
          money(item.price, item.currency)
        )}
        <span className="ml-2 text-ink-3">{pkr(item.sale_price ?? item.price, item.currency)}</span>
      </p>
      {sellThrough != null && sellThrough > 0 && (
        <p className="mt-0.5 text-xs text-ink-3">{sellThrough}% of sizes sold out</p>
      )}
    </Link>
  );
}
