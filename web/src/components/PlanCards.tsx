"use client";
import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ANNUAL_DISCOUNT, PLANS, priceFor, rs } from "@/lib/plans";

export default function PlanCards() {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  return (
    <div>
      <div className="inline-flex rounded-full border border-ink/20 bg-card p-1 text-sm" role="radiogroup" aria-label="Billing">
        {(["monthly", "annual"] as const).map((b) => (
          <button
            key={b}
            role="radio"
            aria-checked={billing === b}
            onClick={() => setBilling(b)}
            className="relative rounded-full px-5 py-2 font-medium"
          >
            {billing === b && (
              <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
            )}
            <span className={`relative ${billing === b ? "text-paper" : "text-ink-2"}`}>
              {b === "monthly" ? "Monthly" : `Yearly, save ${Math.round(ANNUAL_DISCOUNT * 100)}%`}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((p, i) => {
          const price = priceFor(p, billing);
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.1, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
              whileHover={{ y: -6 }}
              className={`relative flex flex-col p-8 ${p.featured ? "bg-ink text-paper shadow-[0_30px_60px_-30px_rgba(18,26,46,.8)]" : "border border-ink/20 bg-card"}`}
            >
              {p.featured && (
                <span className="absolute -top-3 left-8 rounded-sm bg-tag px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink">
                  Most brands pick this
                </span>
              )}
              <h3 className="text-xl font-semibold">{p.name}</h3>
              <p className={p.featured ? "mt-1 text-white/70" : "mt-1 text-ink-3"}>{p.who}</p>
              <div className="mt-8 h-[4.5rem]">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p
                    key={billing}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.3 }}
                    className="display text-5xl"
                  >
                                        {rs(price)}
                    <span className={`ml-2 align-middle text-base font-normal ${p.featured ? "text-white/60" : "text-ink-3"}`} style={{ fontStretch: "100%" }}>
                      {billing === "monthly" ? "a month" : "a year"}
                    </span>
                  </motion.p>
                </AnimatePresence>
              </div>
              <p className={`mt-2 ${p.featured ? "text-white/80" : "text-ink-2"}`}>{p.pitch}</p>
              <ul className="mt-6 flex-1 space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <span aria-hidden className={p.featured ? "text-tag" : "text-dye"}>+</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={`/checkout?plan=${p.id}&billing=${billing}`}
                className={`lift mt-10 rounded-full px-5 py-3 text-center font-semibold ${
                  p.featured ? "bg-tag text-ink hover:bg-white" : "border border-ink hover:bg-ink hover:text-paper"
                }`}
              >
                Choose {p.name}
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
