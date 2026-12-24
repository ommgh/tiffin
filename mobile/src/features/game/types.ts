/** What the native screen and the game's web view tell each other. Plain JSON only. */

import type { GameResult } from "@/games/core/types";

/** One round. n goes up with every round, so "play again" is a new run even with the same seed. */
export type Run = {
  n: number;
  seed: number;
  /** no ticket from the server: daily puzzles take their seed from the phone's date */
  offline: boolean;
};

export type GameMeta = {
  /** pixi: a canvas game with a live score. react: a pass-the-phone board. */
  kind: "pixi" | "react";
  hideScore: boolean;
  scoreLabel: string;
};

/** A finished round, with the full input log for the server to replay (empty for boards). */
export type Over = { seed: number; ticks: number; inputs: unknown[]; result: GameResult };

/** Names of the cues in ~/lib/haptics. */
export type Buzz = "tap" | "thud" | "cheer" | "nope";
