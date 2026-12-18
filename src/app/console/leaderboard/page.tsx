import type { Metadata } from "next";

import { ConsoleBoards } from "@/components/console/boards";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return <ConsoleBoards />;
}
