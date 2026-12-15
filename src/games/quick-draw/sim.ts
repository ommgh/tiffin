import { createRng, type Rng } from "@/lib/play/rng";

import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Quick Draw: phone flat between two players. Wait for the bell, then tap your half first.
  Tap before the bell and the point goes to your friend. From round 3 there are fake-outs:
  a yellow flash that is not the bell. First to 3 points.
*/

const TARGET = 3;
const READY_TICKS = 70;
const SHOW_TICKS = 150;
const TIMEOUT_TICKS = 180;
const MAX_ROUNDS = 9;

export type DrawPhase = "ready" | "wait" | "armed" | "show";

export type DrawEvent =
  | { type: "ready"; round: number }
  | { type: "decoy" }
  | { type: "signal" }
  | { type: "early"; p: 0 | 1; points: [number, number] }
  | { type: "hit"; p: 0 | 1; ms: number; points: [number, number] }
  | { type: "none" }
  | { type: "match"; winner: 0 | 1 | -1 };

export class QuickDrawSim implements Sim<DrawEvent> {
  phase: DrawPhase = "ready";
  phaseTick = 0;
  round = 1;
  points: [number, number] = [0, 0];
  best: [number, number] = [0, 0];
  tick = 0;
  over = false;
  private rng!: Rng;
  private delay = 0;
  private decoyAt = -1;
  private events: DrawEvent[] = [];

  get score() {
    return this.points[0];
  }

  init(seed: number) {
    this.rng = createRng(seed);
    this.phase = "ready";
    this.phaseTick = 0;
    this.round = 1;
    this.points = [0, 0];
    this.best = [0, 0];
    this.tick = 0;
    this.over = false;
    this.events = [{ type: "ready", round: 1 }];
  }

  private arm() {
    this.phase = "wait";
    this.phaseTick = 0;
    this.delay = this.rng.range(90, 300) | 0;
    this.decoyAt = this.round >= 3 && this.rng.chance(0.6) ? (this.delay * (30 + this.rng.int(45))) / 100 | 0 : -1;
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "tap") return;
    const p = e.p === 1 ? 1 : 0;
    if (this.phase === "wait") {
      const other = p === 0 ? 1 : 0;
      this.points[other]++;
      this.events.push({ type: "early", p, points: [this.points[0], this.points[1]] });
      this.toShow();
    } else if (this.phase === "armed") {
      // reaction time in ms from the bell; a = the tap's offset inside the tick, in ms (view only, capped)
      const frac = Math.min(16, Math.max(0, e.a ?? 0));
      const ms = Math.round((this.phaseTick * 1000) / 60 + frac);
      this.points[p]++;
      if (!this.best[p] || ms < this.best[p]) this.best[p] = ms;
      this.events.push({ type: "hit", p, ms, points: [this.points[0], this.points[1]] });
      this.toShow();
    }
  }

  private toShow() {
    this.phase = "show";
    this.phaseTick = 0;
    if (this.points[0] >= TARGET || this.points[1] >= TARGET || this.round >= MAX_ROUNDS) {
      this.over = true;
      const [a, b] = this.points;
      this.events.push({ type: "match", winner: a === b ? -1 : a > b ? 0 : 1 });
    }
  }

  step() {
    if (this.over) return;
    this.tick++;
    this.phaseTick++;
    if (this.phase === "ready" && this.phaseTick >= READY_TICKS) this.arm();
    else if (this.phase === "wait") {
      if (this.phaseTick === this.decoyAt) this.events.push({ type: "decoy" });
      if (this.phaseTick >= this.delay) {
        this.phase = "armed";
        this.phaseTick = 0;
        this.events.push({ type: "signal" });
      }
    } else if (this.phase === "armed" && this.phaseTick >= TIMEOUT_TICKS) {
      this.events.push({ type: "none" });
      this.toShow();
    } else if (this.phase === "show" && this.phaseTick >= SHOW_TICKS) {
      this.round++;
      this.phase = "ready";
      this.phaseTick = 0;
      this.events.push({ type: "ready", round: this.round });
    }
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    const [a, b] = this.points;
    const won = a === b ? null : a > b;
    const fast = this.best[0] ? ` Your fastest was ${this.best[0]} ms.` : "";
    return {
      score: a,
      won,
      unit: "points",
      noBest: true,
      line: (won === null ? `A draw, ${a} all.` : won ? `You win ${a} to ${b}.` : `Your friend wins ${b} to ${a}.`) + fast,
    };
  }
}
