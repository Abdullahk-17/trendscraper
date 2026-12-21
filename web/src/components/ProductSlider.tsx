"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

export type SlideItem = { id: number; src: string; brand: string; city: string; name: string; rank: number; list: string; price: string; pkr: string };

/**
 * Two rows of today's bestsellers gliding in opposite directions. Hover slows a row to a stop,
 * dragging or swiping scrubs it; it then picks up speed again on its own.
 */
function Row({ items, speed, reverse = false }: { items: SlideItem[]; speed: number; reverse?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const state = useRef({ x: 0, v: speed, target: speed, drag: false, lastX: 0, dragged: 0 });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = state.current;
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      const half = el.scrollWidth / 2;
      if (!s.drag) {
        s.v += (s.target - s.v) * Math.min(1, dt * 3);
        s.x += (reverse ? 1 : -1) * s.v * dt;
      }
      if (half > 0) s.x = ((s.x % half) - half) % half;
      el.style.transform = `translate3d(${s.x}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };
    if (!reduced) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reverse]);

  const s = state.current;
  return (
    <div
      className="overflow-hidden"
      onPointerEnter={() => (s.target = 0)}
      onPointerLeave={() => { s.target = speed; s.drag = false; }}
      onPointerDown={(e) => { s.drag = true; s.lastX = e.clientX; s.dragged = 0; }}
      onPointerMove={(e) => { if (!s.drag) return; const d = e.clientX - s.lastX; s.x += d; s.dragged += Math.abs(d); s.lastX = e.clientX; }}
      onPointerUp={() => (s.drag = false)}
      onClickCapture={(e) => { if (s.dragged > 6) { e.preventDefault(); e.stopPropagation(); } }}
    >
      <div ref={track} className="flex w-max gap-5 will-change-transform">
        {[...items, ...items].map((t, i) => (
          <Link key={`${t.id}-${i}`} href={`/dashboard/product/${t.id}`} draggable={false} aria-hidden={i >= items.length}
            tabIndex={i >= items.length ? -1 : 0}
            className="group relative block w-[200px] shrink-0 select-none sm:w-[230px]">
            <div className="relative aspect-[3/4] overflow-hidden bg-paper-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.src} alt={t.name} draggable={false} loading="lazy"
                className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]" />
              <span className="num absolute left-0 top-0 bg-ink px-2.5 py-1 text-lg leading-none text-paper">#{t.rank}</span>
              <span className="absolute inset-x-0 bottom-0 translate-y-full bg-ink/85 px-3 py-2 text-xs text-paper transition-transform duration-300 group-hover:translate-y-0">
                {t.list} · open its history →
              </span>
            </div>
            <p className="mt-3 text-sm text-ink-3">{t.brand}, {t.city}</p>
            <p className="mt-1 line-clamp-1 leading-snug">{t.name}</p>
            <p className="num mt-1 text-ink-2">{t.price}<span className="ml-2 text-ink-3">{t.pkr}</span></p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ProductSlider({ items }: { items: SlideItem[] }) {
  if (!items.length) return null;
  const mid = Math.ceil(items.length / 2);
  const a = items.slice(0, mid);
  const b = items.slice(mid).length ? items.slice(mid) : items;
  return (
    <div className="relative space-y-8 [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
      <Row items={a} speed={38} />
      <Row items={b} speed={30} reverse />
    </div>
  );
}
