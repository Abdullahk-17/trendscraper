"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MeshReflectorMaterial, useTexture } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export type RailCard = {
  id: number;
  src: string;
  brand: string;
  region: string;
  name: string;
  rank: number;
  listLabel: string;
  price: string;
};

const RADIUS = 6.8;
const CARD_W = 1.5;
const CARD_H = 2.0;
const RAIL_Y = 1.85;
const FLOOR_Y = -1.75;
const BG = "#121a2e";

/** The garment photo is a soft plane: pinned at the hanger, rippling toward the hem like fabric. */
function useClothMaterial(texture: THREE.Texture, phase: number, shared: { value: number }) {
  return useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.FrontSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shared;
      shader.uniforms.uPhase = { value: phase };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uPhase;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           float hang = 1.0 - uv.y;                      // 0 at the hanger, 1 at the hem
           float wave = sin(uv.x * 3.2 + uTime * 1.6 + uPhase) * 0.5 + sin(uv.y * 5.0 - uTime * 1.1 + uPhase) * 0.5;
           transformed.z += wave * 0.09 * hang * hang;
           transformed.x += sin(uTime * 0.9 + uPhase) * 0.035 * hang * hang;`,
        );
    };
    return m;
  }, [texture, phase, shared]);
}

function Card({ angle, index, texture, time, intro }: {
  angle: number; index: number; texture: THREE.Texture; time: { value: number }; intro: { value: number };
}) {
  const swing = useRef<THREE.Group>(null);
  const drop = useRef<THREE.Group>(null);
  const material = useClothMaterial(texture, index * 1.37, time);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (swing.current) {
      swing.current.rotation.z = Math.sin(t * 0.7 + index * 1.7) * 0.025;
      swing.current.rotation.x = Math.sin(t * 0.5 + index) * 0.02;
    }
    if (drop.current) {
      // each garment drops onto the rail in turn, with a small overshoot
      const local = THREE.MathUtils.clamp((intro.value - 0.25 - index * 0.045) / 0.5, 0, 1);
      const eased = 1 - Math.pow(1 - local, 3) + Math.sin(local * Math.PI) * 0.08;
      drop.current.position.y = (1 - eased) * 7;
      drop.current.scale.setScalar(0.6 + 0.4 * Math.min(1, local * 1.4));
    }
  });
  return (
    <group position={[Math.sin(angle) * RADIUS, RAIL_Y, Math.cos(angle) * RADIUS]} rotation={[0, angle, 0]}>
      <group ref={drop}>
        <mesh position={[0, 0.06, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.07, 0.012, 8, 20, Math.PI * 1.4]} />
          <meshStandardMaterial color="#c9ced8" metalness={0.9} roughness={0.25} />
        </mesh>
        <group ref={swing}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.32, 6]} />
            <meshStandardMaterial color="#c9ced8" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.36, 0.01]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, CARD_W * 0.92, 8]} />
            <meshStandardMaterial color="#d8dce4" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.38 - CARD_H / 2, 0.02]} material={material}>
            <planeGeometry args={[CARD_W, CARD_H, 10, 14]} />
          </mesh>
          <mesh position={[0, -0.38 - CARD_H / 2, 0.012]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial color="#1d2742" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Rail({ cards, onFront, intro }: { cards: RailCard[]; onFront: (i: number) => void; intro: { value: number } }) {
  const group = useRef<THREE.Group>(null);
  const textures = useTexture(cards.map((c) => c.src));
  const time = useMemo(() => ({ value: 0 }), []);
  const { gl } = useThree();
  const state = useRef({ velocity: 0.0018, dragging: false, lastX: 0, front: -1, reduced: false });

  useMemo(() => {
    textures.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    });
  }, [textures]);

  useEffect(() => {
    state.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (state.current.reduced) intro.value = 2;
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      state.current.dragging = true;
      state.current.lastX = e.clientX;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!state.current.dragging) return;
      const dx = e.clientX - state.current.lastX;
      state.current.lastX = e.clientX;
      state.current.velocity = dx * 0.0009;
      if (group.current) group.current.rotation.y += dx * 0.004;
    };
    const up = () => (state.current.dragging = false);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [gl, intro]);

  useFrame((_, delta) => {
    time.value += delta;
    const g = group.current;
    if (!g) return;
    const s = state.current;
    if (!s.dragging) {
      const cruise = s.reduced ? 0 : 0.0018;
      s.velocity += (cruise - s.velocity) * Math.min(1, delta * 1.5);
      g.rotation.y += s.velocity * (delta * 60);
    }
    const step = (Math.PI * 2) / cards.length;
    const front = ((Math.round(-g.rotation.y / step) % cards.length) + cards.length) % cards.length;
    if (front !== s.front) {
      s.front = front;
      onFront(front);
    }
  });

  const step = (Math.PI * 2) / cards.length;
  return (
    <group ref={group}>
      <mesh position={[0, RAIL_Y + 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RADIUS, 0.03, 12, 160]} />
        <meshStandardMaterial color="#e2e6ee" metalness={1} roughness={0.15} emissive="#3346d3" emissiveIntensity={0.15} />
      </mesh>
      {cards.map((c, i) => (
        <Card key={c.id} index={i} angle={i * step} texture={textures[i]} time={time} intro={intro} />
      ))}
    </group>
  );
}

/** Camera: swoops down from above on load, then drifts with the cursor. Pulls back on portrait screens. */
function CameraRig({ intro }: { intro: { value: number } }) {
  const { camera, size } = useThree();
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);
  useFrame((_, delta) => {
    intro.value = Math.min(2, intro.value + delta * 0.55);
    const aspect = size.width / size.height;
    const baseZ = aspect < 1 ? 19 / Math.max(aspect, 0.42) : 19;
    const k = 1 - Math.pow(1 - Math.min(1, intro.value), 3);         // ease-out
    const targetZ = THREE.MathUtils.lerp(baseZ + 10, baseZ, k);
    const targetY = THREE.MathUtils.lerp(11, 2.2 + (baseZ - 19) * 0.12, k) - pointer.current.y * 0.6;
    const targetX = pointer.current.x * 1.6;
    camera.position.x += (targetX - camera.position.x) * Math.min(1, delta * 2.2);
    camera.position.y += (targetY - camera.position.y) * Math.min(1, delta * 3);
    camera.position.z += (targetZ - camera.position.z) * Math.min(1, delta * 3);
    camera.lookAt(0, -1.2, 0);
  });
  return null;
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]}>
      <planeGeometry args={[60, 60]} />
      <MeshReflectorMaterial
        resolution={512}
        blur={[400, 120]}
        mixBlur={1}
        mixStrength={18}
        mirror={0.6}
        roughness={0.9}
        depthScale={1}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.3}
        color="#0d1424"
        metalness={0.4}
      />
    </mesh>
  );
}

export default function RailScene({ cards }: { cards: RailCard[] }) {
  const [front, setFront] = useState(0);
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  const intro = useMemo(() => ({ value: 0 }), []);
  const current = cards[front];

  // stop rendering when the hero is scrolled out of view
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 11, 29], fov: 32 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        onCreated={({ gl }) => gl.setClearColor(BG)}
        className="cursor-grab active:cursor-grabbing"
        aria-label="Today's bestsellers hanging on a rotating clothing rail. Drag to spin."
      >
        <CameraRig intro={intro} />
        <fog attach="fog" args={[BG, 18, 48]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 6, 8]} intensity={1.4} />
        <pointLight position={[0, 6, 0]} intensity={30} color="#7d8cff" distance={18} />
        <Suspense fallback={null}>
          <Rail cards={cards} onFront={setFront} intro={intro} />
          <Floor />
        </Suspense>
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.35} luminanceThreshold={0.82} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette offset={0.25} darkness={0.65} />
        </EffectComposer>
      </Canvas>

      {current && (
        <div
          key={current.id}
          className="rail-label pointer-events-none absolute bottom-36 right-6 z-20 hidden w-64 text-paper sm:right-10 md:block"
          aria-live="polite"
        >
          <div className="flex items-baseline gap-3 border-b border-white/20 pb-2">
            <span className="display text-6xl text-tag">{current.rank}</span>
            <span className="text-sm text-white/70">
              on {current.brand} {current.listLabel.toLowerCase()}
              <br />
              {current.region === "UK" ? "London" : "New York"} store
            </span>
          </div>
          <p className="mt-2 text-sm leading-snug text-white/90">{current.name}</p>
          <p className="num mt-1 text-lg text-white">{current.price}</p>
        </div>
      )}
    </div>
  );
}
