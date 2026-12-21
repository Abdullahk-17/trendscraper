"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { subscribe, type CheckoutState } from "./actions";
import { PLANS, priceFor, rs, type PlanId } from "@/lib/plans";

const METHODS = [
  { id: "bank", label: "Bank transfer", note: "We email an invoice with our account details." },
  { id: "card", label: "Debit or credit card", note: "A secure payment link arrives with the invoice." },
  { id: "jazzcash", label: "JazzCash / Easypaisa", note: "Pay from your mobile wallet against the invoice." },
];

function Pane({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      initial={false}
      animate={show ? { opacity: 1, x: 0 } : { opacity: 0, x: 40 }}
      transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      style={{ display: show ? "block" : "none" }}
      aria-hidden={!show}
    >
      {children}
    </motion.div>
  );
}

export default function CheckoutForm({ initialPlan, initialBilling }: { initialPlan: PlanId; initialBilling: "monthly" | "annual" }) {
  const [planId, setPlanId] = useState<PlanId>(initialPlan);
  const [billing, setBilling] = useState(initialBilling);
  const [method, setMethod] = useState("bank");
  const [step, setStep] = useState(1);
  const [state, action, pending] = useActionState<CheckoutState, FormData>(subscribe, {});
  const p = PLANS.find((x) => x.id === planId)!;
  const total = priceFor(p, billing);

  const steps = ["Plan", "Your brand", "Payment"];
  return (
    <form action={action} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <input type="hidden" name="plan" value={planId} />
      <input type="hidden" name="billing" value={billing} />
      <input type="hidden" name="method" value={method} />

      <div>
        <ol className="flex items-center gap-3 text-sm">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => i + 1 < step && setStep(i + 1)}
                className={`num flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  step > i + 1 ? "border-rise bg-rise text-white" : step === i + 1 ? "border-ink bg-ink text-paper" : "border-ink/30 text-ink-3"
                }`}
                aria-label={`Step ${i + 1}: ${s}`}
              >
                {step > i + 1 ? "✓" : i + 1}
              </button>
              <span className={step === i + 1 ? "font-semibold" : "text-ink-3"}>{s}</span>
              {i < steps.length - 1 && <span className="h-px w-8 bg-ink/20 sm:w-16" />}
            </li>
          ))}
        </ol>

        <div className="relative mt-10 min-h-[360px]">
          {/* all three steps stay mounted so the typed details are still in the form when it is submitted */}
              <Pane show={step === 1}>

                <div>
                  <h2 className="text-2xl font-semibold">Choose your plan</h2>
                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    {PLANS.map((x) => (
                      <button
                        type="button"
                        key={x.id}
                        onClick={() => setPlanId(x.id)}
                        className={`lift p-5 text-left ${planId === x.id ? "bg-ink text-paper" : "border border-ink/20 bg-card"}`}
                      >
                        <span className="block text-lg font-semibold">{x.name}</span>
                        <span className={`num mt-1 block ${planId === x.id ? "text-white/70" : "text-ink-3"}`}>{rs(x.monthly)} / month</span>
                        <span className={`mt-3 block text-sm ${planId === x.id ? "text-white/80" : "text-ink-2"}`}>{x.who}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-8 flex flex-wrap gap-3">
                    {(["monthly", "annual"] as const).map((b) => (
                      <label key={b} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${billing === b ? "border-ink bg-ink text-paper" : "border-ink/30"}`}>
                        <input type="radio" className="sr-only" checked={billing === b} onChange={() => setBilling(b)} />
                        {b === "monthly" ? "Pay monthly" : "Pay yearly, two months free"}
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={() => setStep(2)} className="lift mt-10 rounded-full bg-ink px-7 py-3 font-semibold text-paper">
                    Continue
                  </button>
                </div>
              </Pane>
              <Pane show={step === 2}>

                <div>
                  <h2 className="text-2xl font-semibold">About your brand</h2>
                  <p className="mt-1 text-ink-3">This goes on your invoice and your report cover.</p>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    {[
                      { n: "brand", l: "Brand name", req: true, ph: "e.g. Khaadi" },
                      { n: "name", l: "Your name", req: true, ph: "" },
                      { n: "email", l: "Work email", req: true, ph: "you@brand.pk", type: "email" },
                      { n: "phone", l: "Phone / WhatsApp", ph: "03xx xxxxxxx" },
                      { n: "city", l: "City", ph: "Karachi" },
                    ].map((f) => (
                      <label key={f.n} className="block">
                        <span className="text-sm text-ink-2">{f.l}{f.req && <span className="text-fall"> *</span>}</span>
                        <input
                          name={f.n}
                          type={f.type ?? "text"}
                          placeholder={f.ph}
                          className="mt-1.5 w-full border-b-2 border-ink/25 bg-transparent py-2 text-lg outline-none transition-colors focus:border-dye"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="mt-10 flex gap-3">
                    <button type="button" onClick={() => setStep(1)} className="rounded-full border border-ink/30 px-6 py-3">Back</button>
                    <button type="button" onClick={() => setStep(3)} className="lift rounded-full bg-ink px-7 py-3 font-semibold text-paper">Continue</button>
                  </div>
                </div>
              </Pane>
              <Pane show={step === 3}>

                <div>
                  <h2 className="text-2xl font-semibold">How would you like to pay?</h2>
                  <div className="mt-6 space-y-3">
                    {METHODS.map((m) => (
                      <label key={m.id} className={`flex cursor-pointer items-start gap-4 p-5 transition-colors ${method === m.id ? "bg-ink text-paper" : "border border-ink/20 bg-card hover:bg-paper-2"}`}>
                        <input type="radio" className="mt-1 accent-current" checked={method === m.id} onChange={() => setMethod(m.id)} />
                        <span>
                          <span className="block font-semibold">{m.label}</span>
                          <span className={`text-sm ${method === m.id ? "text-white/70" : "text-ink-3"}`}>{m.note}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="mt-6 rounded-sm bg-tag/60 px-4 py-3 text-sm">
                    Demo checkout for the course project: no payment is taken and no card details are asked for.
                    Confirming creates the subscription in the database and opens your account.
                  </p>
                  {state.error && <p className="mt-4 text-fall">{state.error} <button type="button" className="underline" onClick={() => setStep(2)}>Edit details</button></p>}
                  <div className="mt-8 flex gap-3">
                    <button type="button" onClick={() => setStep(2)} className="rounded-full border border-ink/30 px-6 py-3">Back</button>
                    <button type="submit" disabled={pending} className="lift rounded-full bg-dye px-8 py-3 font-semibold text-white disabled:opacity-60">
                      {pending ? "Activating..." : `Confirm and activate`}
                    </button>
                  </div>
                </div>
              </Pane>
        </div>
      </div>

      <aside className="h-fit bg-ink p-8 text-paper lg:sticky lg:top-24">
        <p className="text-sm uppercase tracking-widest text-white/50">Order summary</p>
        <AnimatePresence mode="wait">
          <motion.div key={planId + billing} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            <h3 className="display mt-4 text-5xl">{p.name}</h3>
            <p className="mt-1 text-white/70">{billing === "annual" ? "Billed yearly" : "Billed monthly"}</p>
            <ul className="mt-6 space-y-2 text-sm text-white/85">
              {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-tag">+</span>{f}</li>)}
            </ul>
            <div className="mt-8 flex items-baseline justify-between border-t border-white/15 pt-5">
              <span className="text-white/70">Due today</span>
              <span className="num text-3xl font-semibold">{rs(total)}</span>
            </div>
            {billing === "annual" && <p className="mt-1 text-right text-sm text-tag">You save {rs(p.monthly * 12 - total)}</p>}
          </motion.div>
        </AnimatePresence>
        <Link href="/pricing" className="mt-8 inline-block text-sm text-white/60 hover:text-white">Compare plans</Link>
      </aside>
    </form>
  );
}
