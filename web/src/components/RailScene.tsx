"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, useTexture } from "@react-three/drei";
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

function Card({ angle, index, texture }: { angle: number; index: number; texture: THREE.Texture }) {
  const swing = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!swing.current) return;
    const t = clock.elapsedTime;
    swing.current.rotation.z = Math.sin(t * 0.7 + index * 1.7) * 0.025;
    swing.current.rotation.x = Math.sin(t * 0.5 + index) * 0.02;
  });
  const x = Math.sin(angle) * RADIUS;
  const z = Math.cos(angle) * RADIUS;
  return (
    <group position={[x, RAIL_Y, z]} rotation={[0, angle, 0]}>
      {/* hook */}
      <mesh position={[0, 0.06, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.07, 0.012, 8, 20, Math.PI * 1.4]} />
        <meshStandardMaterial color="#c9ced8" metalness={0.9} roughness={0.25} />
      </mesh>
      <group ref={swing}>
        {/* hanger wire */}
        <mesh position={[0, -0.18, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.32, 6]} />
          <meshStandardMaterial color="#c9ced8" metalness={0.9} roughness={0.3} />
        </mesh>
        {/* hanger shoulders */}
        <mesh position={[0, -0.36, 0.01]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, CARD_W * 0.92, 8]} />
          <meshStandardMaterial color="#d8dce4" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* the product photo */}
        <mesh position={[0, -0.38 - CARD_H / 2, 0.02]}>
          <planeGeometry args={[CARD_W, CARD_H]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        {/* back of the card */}
        <mesh position={[0, -0.38 - CARD_H / 2, 0.015]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[CARD_W, CARD_H]} />
          <meshBasicMaterial color="#1d2742" />
        </mesh>
      </group>
    </group>
  );
}

function Rail({ cards, onFront }: { cards: RailCard[]; onFront: (i: number) => void }) {
  const group = useRef<THREE.Group>(null);
  const textures = useTexture(cards.map((c) => c.src));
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
  }, [gl]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const s = state.current;
    if (!s.dragging) {
      const cruise = s.reduced ? 0 : 0.0018;
      s.velocity += (cruise - s.velocity) * Math.min(1, delta * 1.5);
      g.rotation.y += s.velocity * (delta * 60);
    }
    const step = (Math.PI * 2) / cards.length;
    const front = (((Math.round(-g.rotation.y / step) % cards.length) + cards.length) % cards.length);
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
        <meshStandardMaterial color="#cfd4dd" metalness={0.95} roughness={0.2} />
      </mesh>
      {cards.map((c, i) => (
        <Card key={c.id} index={i} angle={i * step} texture={textures[i]} />
      ))}
    </group>
  );
}

/** Pull the camera back on narrow (portrait) screens so the whole rail stays in view. */
function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const z = aspect < 1 ? 19 / Math.max(aspect, 0.42) : 19;
    camera.position.set(0, 2.2 + (z - 19) * 0.12, z);
    camera.lookAt(0, -1.2, 0);
  }, [camera, size]);
  return null;
}

export default function RailScene({ cards }: { cards: RailCard[] }) {
  const [front, setFront] = useState(0);
  const current = cards[front];
  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{ position: [0, 2.2, 19], fov: 32 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor("#121a2e");
          camera.lookAt(0, -1.2, 0);
        }}
        className="cursor-grab active:cursor-grabbing"
        aria-label="Today's bestsellers hanging on a rotating clothing rail. Drag to spin."
      >
        <ResponsiveCamera />
        <fog attach="fog" args={["#121a2e", 16, 60]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 6, 8]} intensity={1.4} />
        <Suspense fallback={null}>
          <Rail cards={cards} onFront={setFront} />
        </Suspense>
        <ContactShadows position={[0, -1.6, 0]} opacity={0.5} scale={16} blur={2.6} far={4} color="#05070d" />
      </Canvas>

      {current && (
        <div
          className="pointer-events-none absolute bottom-36 right-6 z-20 hidden w-64 text-paper sm:right-10 md:block"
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
