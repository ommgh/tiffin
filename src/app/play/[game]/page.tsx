import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GameScreen } from "@/components/play/game-screen";
import { gameById, games } from "@/lib/games";

export function generateStaticParams() {
  return games.map((g) => ({ game: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/play/[game]">): Promise<Metadata> {
  const { game } = await params;
  const g = gameById(game);
  return { title: g ? g.name : "Game" };
}

export default async function GamePage({ params }: PageProps<"/play/[game]">) {
  const { game } = await params;
  if (!gameById(game)) notFound();
  return <GameScreen id={game} />;
}
