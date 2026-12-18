import type { Metadata } from "next";

import { ConsoleSettings } from "@/components/console/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <ConsoleSettings />;
}
