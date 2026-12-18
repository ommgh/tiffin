import type { Metadata } from "next";

import { ConsoleShell } from "@/components/console/shell";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Tiffin console" },
  description: "Run Tiffin at your cafe: games, rewards, tables and redemptions.",
  robots: { index: false, follow: false },
};

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
