import "server-only";
import { currentSubscription } from "./account";

/** level 0 = preview (no plan), 1 = Starter, 2 = Growth / Premium (full analysis + PDF downloads). */
export async function access() {
  const sub = await currentSubscription();
  const level = !sub ? 0 : sub.plan.id === "starter" ? 1 : 2;
  return { sub, level, full: level >= 2, pdf: !!sub?.plan.access.pdf };
}
