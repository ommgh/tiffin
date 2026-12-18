import type { Metadata } from "next";

import { ConsoleBills } from "@/components/console/bills";

export const metadata: Metadata = { title: "Spend card" };

export default function BillsPage() {
  return <ConsoleBills />;
}
