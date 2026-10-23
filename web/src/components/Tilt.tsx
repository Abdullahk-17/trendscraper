"use client";
import { useRef } from "react";

/** Tilts its child toward the cursor in 3D, with a soft light sheen. Respects reduced motion. */
export default function Tilt({ children, className = "", max = 9 }: { children: React.ReactNode; className?: string; max?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const n = el.current;
    if (!n || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = n.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    n.style.transform = `perspective(900px) rotateY(${x * max}deg) rotateX(${-y * max}deg) scale(1.02)`;
    n.style.setProperty("--sx", `${(x + 0.5) * 100}%`);
    n.style.setProperty("--sy", `${(y + 0.5) * 100}%`);
  };
  const leave = () => {
    if (el.current) el.current.style.transform = "";
  };
  return (
    <div
      ref={el}
      onPointerMove={move}
      onPointerLeave={leave}
      className={`tilt relative transition-transform duration-300 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}
