import type { Metadata } from "next";

import { ConsoleRedeem } from "@/components/console/redeem";

export const metadata: Metadata = { title: "Redeem" };

export default function RedeemPage() {
  return <ConsoleRedeem />;
}
