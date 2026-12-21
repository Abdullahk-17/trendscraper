"use client";
import dynamic from "next/dynamic";
import type { RailCard } from "./RailScene";

const RailScene = dynamic(() => import("./RailScene"), { ssr: false });

export default function Hero({ cards }: { cards: RailCard[] }) {
  return cards.length ? <RailScene cards={cards} /> : null;
}
