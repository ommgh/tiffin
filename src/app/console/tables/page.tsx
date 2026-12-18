import type { Metadata } from "next";

import { ConsoleTables } from "@/components/console/tables";

export const metadata: Metadata = { title: "Tables & QR" };

export default function TablesPage() {
  return <ConsoleTables />;
}
