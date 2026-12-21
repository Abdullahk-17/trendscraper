import SiteHeader from "@/components/SiteHeader";
import CheckoutForm from "./CheckoutForm";
import { plan, type PlanId } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout | Trendrail" };

export default async function Checkout({ searchParams }: { searchParams: Promise<{ plan?: string; billing?: string }> }) {
  const sp = await searchParams;
  const p = plan(sp.plan)?.id ?? "growth";
  return (
    <main>
      <SiteHeader />
      <section className="px-6 py-14 sm:px-10">
        <h1 className="display text-[clamp(3rem,6vw,5.5rem)]">Start your subscription</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-ink-2">Three short steps. Your dashboard opens as soon as you confirm.</p>
        <div className="mt-12">
          <CheckoutForm initialPlan={p as PlanId} initialBilling={sp.billing === "annual" ? "annual" : "monthly"} />
        </div>
      </section>
    </main>
  );
}
