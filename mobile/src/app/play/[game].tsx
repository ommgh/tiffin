import { useLocalSearchParams } from "expo-router";

import { GameScreen } from "~/features/game/game-screen";

export default function Game() {
  const { game } = useLocalSearchParams<{ game: string }>();
  return <GameScreen id={game} />;
}
