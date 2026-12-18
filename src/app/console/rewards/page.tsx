import type { Metadata } from "next";

import { ConsoleRewards } from "@/components/console/rewards";

export const metadata: Metadata = { title: "Rewards" };

export default function RewardsPage() {
  return <ConsoleRewards />;
}
