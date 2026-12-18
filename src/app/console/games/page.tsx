import type { Metadata } from "next";

import { ConsoleGames } from "@/components/console/games";

export const metadata: Metadata = { title: "Games" };

export default function GamesPage() {
  return <ConsoleGames />;
}
