import type { Application, Container } from "pixi.js";

import type { Juice } from "./juice";
import type { Sound } from "./sound";

/*
  The shared game interface. Every game is a deterministic sim plus a view.

  - The sim is plain TypeScript: init(seed), input(event), step() at a fixed 60 Hz, result().
    It uses only the seeded RNG and + - * /, so the server can replay the input log and get the same score.
  - The view draws the sim with PixiJS and adds the juice (particles, shake, sound). It never changes the outcome.
*/

export const TICK_HZ = 60;
export const TICK_MS = 1000 / TICK_HZ;

/** One player input. k is the kind, p the player (0 = bottom / you, 1 = top / friend). */
export type InputEvent = { k: string; x?: number; y?: number; p?: number; a?: number; b?: number };
export type LoggedInput = InputEvent & { t: number };

export type SimEvent = { type: string };

export type GameResult = {
  score: number;
  /** duo games: did the phone owner (player 0) win? */
  won?: boolean | null;
  /** short line for the result card, e.g. "Blue wins 2 to 1" */
  line?: string;
  /** a score unit for display, e.g. "chops", "lines" */
  unit?: string;
  /** true when a higher score is not better (no personal best) */
  noBest?: boolean;
};

export interface Sim<E extends SimEvent = SimEvent> {
  init(seed: number): void;
  input(e: InputEvent): void;
  step(): void;
  readonly tick: number;
  readonly over: boolean;
  /** events since the last drain, for the view's juice */
  drain(): E[];
  result(): GameResult;
  /** live score for the HUD */
  readonly score: number;
}

export type ViewContext = {
  app: Application;
  stage: Container;
  width: number;
  height: number;
  /** extra px to leave at the top, when the HUD sits lower to clear a notch (0 on the web) */
  safeTop: number;
  /** send an input to the sim (stamped with the current tick and logged) */
  send(e: InputEvent): void;
  sound: Sound;
  juice: Juice;
  font: string[];
  reducedMotion: boolean;
  /** dark colour scheme: draw text in ink-on-dark colours */
  dark: boolean;
  /** text colour that reads on the current backdrop */
  ink: number;
};

export interface GameView<S extends Sim<E>, E extends SimEvent = SimEvent> {
  mount(ctx: ViewContext, sim: S): void;
  layout(width: number, height: number): void;
  onEvents(events: E[]): void;
  /** called every frame after the sim has stepped; dt in seconds */
  render(dt: number): void;
  /** keyboard support for desktop testing */
  key?(key: string): void;
  destroy(): void;
}

export type HudState = { score: number; label?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PixiGame<S extends Sim<any> = Sim, E extends SimEvent = SimEvent> = {
  kind: "pixi";
  createSim(): S;
  createView(): GameView<S, E>;
  /** how the canvas background looks behind the game */
  backdrop?: "sky" | "plain" | "table" | "scene";
  /** the HUD label next to the score */
  scoreLabel?: string;
  /** hide the score in the HUD (duo games draw their own) */
  hideScore?: boolean;
  /** daily puzzles get a seed from the date, not a fresh one */
  dailySeed?: boolean;
  /** ms to wait after the sim ends before showing the result, so the ending can play */
  overDelay?: number;
};

/** Pass-the-phone party games are plain React screens, not canvas games. */
export type ReactGameProps = {
  seed: number;
  onDone(result: GameResult): void;
  reducedMotion: boolean;
};
export type ReactGame = {
  kind: "react";
  Component: import("react").ComponentType<ReactGameProps>;
};

export type GameModule = PixiGame<Sim<SimEvent>, SimEvent> | ReactGame;
