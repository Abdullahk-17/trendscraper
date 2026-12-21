import { cookies } from "next/headers";
import DemoSwitch from "./DemoSwitch";
import { currentSubscription } from "@/lib/account";

export default async function DemoSwitchServer() {
  if ((await cookies()).get("tr_demo")?.value !== "1") return null;
  const sub = await currentSubscription();
  return <DemoSwitch current={sub?.plan.id ?? "visitor"} />;
}
