"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export type SortItem = { id: number; src: string; colour: string };
export type SortColumn = { colour: string; share: number; swatch: string };

const W = 0.78;
const H = 1.04;
const GAP_X = 1.25;
const GAP_Y = 0.2;

type Layout = { from: THREE.Vector3; fromRot: THREE.Euler; to: THREE.Vector3; column: number };

function plan(items: SortItem[], columns: SortColumn[]) {
  const maxShare = Math.max(...columns.map((c) => c.share), 1);
  const perColumn = columns.map((c) => Math.max(1, Math.round((c.share / maxShare) * 5)));
  const used = new Set<number>();
  const layout = new Map<number, Layout>();
  const rand = (i: number, k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const width = (columns.length - 1) * GAP_X;
  columns.forEach((col, ci) => {
    const mine = items.filter((it) => it.colour === col.colour && !used.has(it.id)).slice(0, perColumn[ci]);
    mine.forEach((it, k) => {
      used.add(it.id);
      layout.set(it.id, {
        column: ci,
        from: new THREE.Vector3((rand(it.id, 1) - 0.5) * 14, (rand(it.id, 2) - 0.5) * 7 + 1, (rand(it.id, 3) - 0.5) * 6 - 1),
        fromRot: new THREE.Euler((rand(it.id, 4) - 0.5) * 1.2, (rand(it.id, 5) - 0.5) * 2.4, (rand(it.id, 6) - 0.5) * 1.2),
        to: new THREE.Vector3(ci * GAP_X - width / 2, -2.2 + H / 2 + k * (H + GAP_Y), 0),
      });
    });
  });
  return { layout, chosen: items.filter((i) => used.has(i.id)) };
}

function Garment({ texture, l, index, progress }: { texture: THREE.Texture; l: Layout; index: number; progress: { value: number } }) {
  const mesh = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    // each garment starts its flight a little after the one before, so they land in sequence
    const p = THREE.MathUtils.clamp((progress.value - 0.08 - index * 0.012) / 0.55, 0, 1);
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    tmp.lerpVectors(l.from, l.to, e);
    const float = (1 - e) * Math.sin(clock.elapsedTime * 0.8 + index) * 0.25;
    m.position.set(tmp.x, tmp.y + float + Math.sin(e * Math.PI) * 1.2, tmp.z);
    m.rotation.set(l.fromRot.x * (1 - e), l.fromRot.y * (1 - e), l.fromRot.z * (1 - e));
  });
  return (
    <mesh ref={mesh}>
      <planeGeometry args={[W, H]} />
      <meshBasicMaterial map={texture} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function Scene({ items, columns, progress, labelsOn }: { items: SortItem[]; columns: SortColumn[]; progress: { value: number }; labelsOn: boolean }) {
  const { layout, chosen } = useMemo(() => plan(items, columns), [items, columns]);
  const textures = useTexture(chosen.map((c) => c.src));
  useMemo(() => textures.forEach((t) => (t.colorSpace = THREE.SRGBColorSpace)), [textures]);
  const { camera, size } = useThree();
  useFrame(() => {
    const width = columns.length * GAP_X + 1;
    const height = 5 * (H + GAP_Y) + 2.4;               // tallest column + labels
    const aspect = size.width / size.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(35 / 2));
    const dist = Math.max(width / (2 * tan * aspect), height / (2 * tan)) + 1.5;
    // on wide screens, shift the chart right so the headline keeps the left third
    const shift = aspect > 1.3 ? -width * 0.22 : 0;
    camera.position.set(shift + Math.sin(progress.value * 0.8) * 0.5, 1.6 - progress.value * 0.5, dist);
    camera.lookAt(shift, 0.9, 0);
  });
  return (
    <>
      {chosen.map((c, i) => (
        <Garment key={c.id} texture={textures[i]} l={layout.get(c.id)!} index={i} progress={progress} />
      ))}
      {columns.map((c, ci) => (
        <Html key={c.colour} position={[ci * GAP_X - ((columns.length - 1) * GAP_X) / 2, -2.75, 0]} center zIndexRange={[10, 0]}>
          <div className="pointer-events-none flex w-24 flex-col items-center text-center text-ink transition-all duration-700"
               style={{ opacity: labelsOn ? 1 : 0, transform: `translateY(${labelsOn ? 0 : 8}px)` }}>
            <span className="h-3 w-3 rounded-full border border-ink/25" style={{ background: c.swatch }} />
            <span className="mt-1 text-sm capitalize">{c.colour}</span>
            <span className="num text-xl font-semibold">{c.share}%</span>
          </div>
        </Html>
      ))}
      {/* the baseline the columns stand on */}
      <mesh position={[0, -2.24, 0]}>
        <boxGeometry args={[columns.length * GAP_X + 0.6, 0.02, 0.02]} />
        <meshBasicMaterial color="#c3cad6" />
      </mesh>
    </>
  );
}

/**
 * A tall section with a sticky canvas: as the reader scrolls, today's bestsellers fly in from a loose
 * cloud and stack into colour columns, so the photos themselves become a bar chart of colour share.
 */
export default function ColourSort({ items, columns }: { items: SortItem[]; columns: SortColumn[] }) {
  const section = useRef<HTMLElement>(null);
  const progress = useMemo(() => ({ value: 0 }), []);
  const [p, setP] = useState(0);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onScroll = () => {
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const v = reduced ? 1 : THREE.MathUtils.clamp(-r.top / Math.max(total, 1), 0, 1);
      progress.value = v;
      setP(Math.round(v * 100) / 100);
      setActive(r.top < window.innerHeight && r.bottom > 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [progress]);

  const labelsOn = p > 0.62;
  return (
    <section ref={section} className="relative h-[260vh] bg-paper" aria-label="Today's bestsellers sorted by colour">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-6 pt-16 sm:px-10">
          <h2 className="display max-w-[14ch] text-6xl sm:text-7xl">We read every photo.</h2>
          <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-ink-2">
            {p < 0.55
              ? "Each product photo is measured for its real colour, not the brand's name for it. Keep scrolling."
              : "Here are today's bestsellers stacked by colour. The taller the column, the more of it is selling."}
          </p>
        </div>
        <Canvas
          frameloop={active ? "always" : "never"}
          dpr={[1, 1.75]}
          camera={{ position: [0, 1, 10], fov: 35 }}
          gl={{ antialias: true, alpha: true }}
        >
          <Suspense fallback={null}>
            <Scene items={items} columns={columns} progress={progress} labelsOn={labelsOn} />
          </Suspense>
        </Canvas>
      </div>
    </section>
  );
}
