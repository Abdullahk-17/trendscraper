"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, useTexture } from "@react-three/drei";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export type SortItem = { id: number; src: string; colour: string; swatch: string };
export type SortColumn = { colour: string; share: number; swatch: string; delta: number | null };

const W = 0.6;          // card size in the chart
const H = 0.8;
const GAP_X = 1.0;
const GAP_Y = 0.08;
const MAX_STACK = 8;
const GRID_COLS = 12;
const GX = 0.74;
const GY = 1.0;
const BASE = -3.1;      // chart baseline (y)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const seg = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));

type Plan = {
  cloud: THREE.Vector3; rot: THREE.Euler; grid: THREE.Vector3; chart: THREE.Vector3 | null; exit: THREE.Vector3;
  order: number; gridOrder: number;
};

function rand(i: number, k: number) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function plan(items: SortItem[], columns: SortColumn[]) {
  const maxShare = Math.max(...columns.map((c) => c.share), 1);
  const perColumn = columns.map((c) => Math.max(1, Math.round((c.share / maxShare) * MAX_STACK)));
  const width = (columns.length - 1) * GAP_X;
  const chartPos = new Map<number, THREE.Vector3>();
  const used = new Set<number>();
  columns.forEach((col, ci) => {
    items.filter((it) => it.colour === col.colour && !used.has(it.id)).slice(0, perColumn[ci]).forEach((it, k) => {
      used.add(it.id);
      chartPos.set(it.id, new THREE.Vector3(ci * GAP_X - width / 2, BASE + H / 2 + k * (H + GAP_Y), 0));
    });
  });
  const rows = Math.ceil(items.length / GRID_COLS);
  const shuffled = [...items].sort((a, b) => rand(a.id, 9) - rand(b.id, 9));
  const plans = new Map<number, Plan>();
  shuffled.forEach((it, g) => {
    const c = g % GRID_COLS;
    const r = Math.floor(g / GRID_COLS);
    plans.set(it.id, {
      cloud: new THREE.Vector3((rand(it.id, 1) - 0.5) * 18, (rand(it.id, 2) - 0.5) * 9 + 0.5, (rand(it.id, 3) - 0.5) * 8 - 2),
      rot: new THREE.Euler((rand(it.id, 4) - 0.5) * 1.4, (rand(it.id, 5) - 0.5) * 2.6, (rand(it.id, 6) - 0.5) * 1.4),
      grid: new THREE.Vector3((c - (GRID_COLS - 1) / 2) * GX, ((rows - 1) / 2 - r) * GY, 0),
      chart: chartPos.get(it.id) ?? null,
      exit: new THREE.Vector3((rand(it.id, 7) - 0.5) * 22, 7 + rand(it.id, 8) * 4, -6),
      order: [...chartPos.keys()].indexOf(it.id),
      gridOrder: g,
    });
  });
  return { plans, gridWidth: GRID_COLS * GX };
}

function Garment({ texture, item, pl, progress, gridWidth }: {
  texture: THREE.Texture; item: SortItem; pl: Plan; progress: { value: number }; gridWidth: number;
}) {
  const group = useRef<THREE.Group>(null);
  const card = useRef<THREE.MeshBasicMaterial>(null);
  const chip = useRef<THREE.Mesh>(null);
  const chipMat = useRef<THREE.MeshBasicMaterial>(null);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const p = progress.value;
    const j = rand(item.id, 11);
    // 1. cloud -> contact sheet
    const t1 = seg(p, 0.1 + j * 0.06, 0.32 + j * 0.06);
    a.lerpVectors(pl.cloud, pl.grid, t1);
    // 2. contact sheet -> bar chart (or off stage for photos that are not in the chart)
    const k = pl.order >= 0 ? pl.order : pl.gridOrder;
    const t2 = seg(p, 0.5 + k * 0.004, 0.7 + k * 0.004);
    b.copy(pl.chart ?? pl.exit);
    a.lerp(b, t2);
    const float = (1 - t1) * Math.sin(clock.elapsedTime * 0.7 + item.id) * 0.3;
    const arc = Math.sin(t2 * Math.PI) * (pl.chart ? 1.1 : 0);
    g.position.set(a.x, a.y + float + arc, a.z + Math.sin(t2 * Math.PI) * 0.8);
    g.rotation.set(pl.rot.x * (1 - t1), pl.rot.y * (1 - t1) + (pl.chart ? 0 : t2 * 1.5), pl.rot.z * (1 - t1));
    const scale = THREE.MathUtils.lerp(1.12, 1, t2) * (pl.chart ? 1 : 1 - t2 * 0.6);
    g.scale.setScalar(scale);
    if (card.current) card.current.opacity = pl.chart ? 1 : 1 - seg(p, 0.52, 0.66);
    // the scan line reads each photo's colour: a swatch chip appears once it has passed
    const scanX = THREE.MathUtils.lerp(-gridWidth / 2 - 0.6, gridWidth / 2 + 0.6, clamp01((p - 0.33) / 0.14));
    const read = clamp01((scanX - pl.grid.x) * 4);
    if (chipMat.current) chipMat.current.opacity = read * (1 - seg(p, 0.5, 0.58)) * (pl.chart || p < 0.5 ? 1 : 0);
    if (chip.current) chip.current.scale.setScalar(0.4 + read * 0.6);
  });
  return (
    <group ref={group}>
      <mesh>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial ref={card} map={texture} toneMapped={false} side={THREE.DoubleSide} transparent />
      </mesh>
      <mesh ref={chip} position={[W / 2 - 0.08, -H / 2 + 0.08, 0.01]}>
        <circleGeometry args={[0.085, 24]} />
        <meshBasicMaterial ref={chipMat} color={item.swatch} transparent opacity={0} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ScanLine({ progress, gridWidth, rows }: { progress: { value: number }; gridWidth: number; rows: number }) {
  const m = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const p = progress.value;
    const t = clamp01((p - 0.33) / 0.14);
    if (m.current) m.current.position.x = THREE.MathUtils.lerp(-gridWidth / 2 - 0.6, gridWidth / 2 + 0.6, t);
    if (mat.current) mat.current.opacity = p > 0.32 && p < 0.49 ? 0.9 : 0;
  });
  return (
    <mesh ref={m} position={[0, 0, 0.05]}>
      <planeGeometry args={[0.05, rows * GY + 0.6]} />
      <meshBasicMaterial ref={mat} color="#3346d3" transparent opacity={0} toneMapped={false} />
    </mesh>
  );
}

function Scene({ items, columns, progress, stage }: { items: SortItem[]; columns: SortColumn[]; progress: { value: number }; stage: number }) {
  const { plans, gridWidth } = useMemo(() => plan(items, columns), [items, columns]);
  const textures = useTexture(items.map((c) => c.src));
  useMemo(() => textures.forEach((t) => (t.colorSpace = THREE.SRGBColorSpace)), [textures]);
  const { camera, size } = useThree();
  const rows = Math.ceil(items.length / GRID_COLS);
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const p = progress.value;
    const aspect = size.width / size.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(35 / 2));
    const wide = aspect > 1.2;
    const share = wide ? 0.56 : 0.92;                       // fraction of the screen width the picture may use
    const w = Math.max(gridWidth, columns.length * GAP_X) + 0.6;
    const h = Math.max(rows * GY, MAX_STACK * (H + GAP_Y) + 1.4) + 0.8;
    const dist = Math.max(w / (share * 2 * tan * aspect), h / (0.86 * 2 * tan));
    const visW = 2 * dist * tan * aspect;
    if (root.current) root.current.position.x = wide ? visW * 0.19 : 0;
    camera.position.set(Math.sin(p * 2.2) * 0.35, 0.3 + seg(p, 0.78, 1) * 0.6, dist);
    camera.lookAt(0, 0.3, 0);
  });
  const width = (columns.length - 1) * GAP_X;
  return (
    <group ref={root}>
      {items.map((c, i) => (
        <Garment key={c.id} texture={textures[i]} item={c} pl={plans.get(c.id)!} progress={progress} gridWidth={gridWidth} />
      ))}
      <ScanLine progress={progress} gridWidth={gridWidth} rows={rows} />
      {columns.map((c, ci) => (
        <Html key={c.colour} position={[ci * GAP_X - width / 2, BASE - 0.55, 0]} center zIndexRange={[10, 0]}>
          <div className="pointer-events-none flex w-24 flex-col items-center text-center text-ink transition-all duration-700"
               style={{ opacity: stage >= 2 ? 1 : 0, transform: `translateY(${stage >= 2 ? 0 : 10}px)` }}>
            <span className="h-3 w-3 rounded-full border border-ink/25" style={{ background: c.swatch }} />
            <span className="mt-1 text-sm capitalize">{c.colour}</span>
            <span className="num text-xl font-semibold">{c.share}%</span>
            <span className={`num text-sm transition-opacity duration-500 ${c.delta == null || c.delta === 0 ? "text-ink-3" : c.delta > 0 ? "text-rise" : "text-fall"}`}
                  style={{ opacity: stage >= 3 ? 1 : 0 }}>
              {c.delta == null ? "–" : `${c.delta > 0 ? "▲" : c.delta < 0 ? "▼" : ""} ${Math.abs(c.delta)} pts`}
            </span>
          </div>
        </Html>
      ))}
      <mesh position={[0, BASE - 0.03, 0]}>
        <boxGeometry args={[columns.length * GAP_X + 0.4, 0.025, 0.02]} />
        <meshBasicMaterial color="#121a2e" transparent opacity={stage >= 2 ? 0.6 : 0} />
      </mesh>
    </group>
  );
}

const STAGES = [
  { n: "01", title: "We collect.", body: "Every morning, the bestsellers of leading stores in London and New York. Thousands of products, all over the place." },
  { n: "02", title: "We read every photo.", body: "Each picture is lined up and measured for its real colour, not the brand's name for it. Watch the scan." },
  { n: "03", title: "We do the analysis.", body: "Sorted by colour, the photos become a chart. The taller the column, the more of it is selling right now." },
  { n: "04", title: "You get the trend.", body: "" },
];

/**
 * A tall section with a sticky canvas, told in four steps as the reader scrolls: a loose cloud of today's
 * bestsellers, a contact sheet scanned for colour, a bar chart built from the photos, and the week's movement.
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
      const v = reduced ? 1 : clamp01(-r.top / Math.max(total, 1));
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

  const stage = p < 0.3 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3;
  const lead = columns[0];
  const mover = [...columns].filter((c) => c.delta != null).sort((x, y) => (y.delta ?? 0) - (x.delta ?? 0))[0];
  const last = lead
    ? `${lead.colour[0].toUpperCase() + lead.colour.slice(1)} leads at ${lead.share}% of today's bestsellers${mover && mover.delta && mover.delta > 0 ? `, and ${mover.colour} is gaining fastest (+${mover.delta} pts this week)` : ""}. That is what goes in your report.`
    : "";
  const s = { ...STAGES[stage], body: stage === 3 ? last : STAGES[stage].body };

  return (
    <section ref={section} className="relative h-[420vh] bg-paper" aria-label="How Trendrail turns photos into trends">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex w-full max-w-[560px] flex-col justify-center bg-gradient-to-r from-paper via-paper/85 to-transparent px-6 pr-16 sm:px-10 sm:pr-20">
          <div className="mb-8 flex gap-2">
            {STAGES.map((x, i) => (
              <span key={x.n} className="h-1 w-10 overflow-hidden bg-ink/10">
                <span className="block h-full bg-ink transition-all duration-500" style={{ width: i < stage ? "100%" : i === stage ? "60%" : "0%" }} />
              </span>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={stage} initial={{ opacity: 0, y: 24, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -18, filter: "blur(6px)" }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
              <p className="num text-sm uppercase tracking-[0.25em] text-dye">Step {s.n} of 04</p>
              <h2 className="display mt-3 text-6xl sm:text-7xl">{s.title}</h2>
              <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-ink-2">{s.body}</p>
            </motion.div>
          </AnimatePresence>
          <p className="num mt-10 text-xs uppercase tracking-[0.2em] text-ink-3 transition-opacity duration-500" style={{ opacity: stage < 3 ? 1 : 0 }}>Keep scrolling ↓</p>
        </div>
        <div className="absolute inset-0 z-0">
        <Canvas frameloop={active ? "always" : "never"} dpr={[1, 1.75]} camera={{ position: [0, 1, 12], fov: 35 }} gl={{ antialias: true, alpha: true }}>
          <Suspense fallback={null}>
            <Scene items={items} columns={columns} progress={progress} stage={stage} />
          </Suspense>
        </Canvas>
        </div>
      </div>
    </section>
  );
}
