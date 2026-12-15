import { createRng, type Rng } from "@/lib/play/rng";

import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Timber: a brick trunk with plates sticking out left or right. Tap a side to stand there and knock out
  the bottom brick. Don't stand under a plate. The energy bar drains all the time and each knock tops it up,
  and it drains faster the higher you go. Integers only, so the server can replay it.
*/

export type Side = -1 | 1;
/** -1 left plate, 0 none, 1 right plate */
export type Branch = -1 | 0 | 1;

export const VISIBLE = 8;
export const ENERGY_MAX = 1000;
const ENERGY_START = 720;
const REFILL = 46;

export type TimberEvent =
  | { type: "chop"; side: Side; branch: Branch; score: number; tone: number }
  | { type: "hit"; side: Side; by: "moved" | "fell" }
  | { type: "timeout" };

export class TimberSim implements Sim<TimberEvent> {
  /** segments[0] is the brick at the player's height */
  segments: { branch: Branch; tone: number }[] = [];
  side: Side = -1;
  energy = ENERGY_START;
  tick = 0;
  over = false;
  chops = 0;
  started = false;
  private rng!: Rng;
  private events: TimberEvent[] = [];
  private made = 0;

  get score() {
    return this.chops;
  }

  init(seed: number) {
    this.rng = createRng(seed);
    this.segments = [];
    this.side = -1;
    this.energy = ENERGY_START;
    this.tick = 0;
    this.over = false;
    this.chops = 0;
    this.started = false;
    this.events = [];
    this.made = 0;
    while (this.segments.length < VISIBLE + 2) this.segments.push(this.next());
  }

  private next(): { branch: Branch; tone: number } {
    const i = this.made++;
    const prev = this.segments[this.segments.length - 1];
    let branch: Branch = 0;
    // the first few are clear, and a plate is always followed by a clear brick or one on the same side
    if (i >= 3) {
      if (prev && prev.branch !== 0) branch = this.rng.chance(0.35) ? prev.branch : 0;
      else {
        const r = this.rng.int(100);
        branch = r < 36 ? 0 : r < 68 ? -1 : 1;
      }
    }
    return { branch, tone: i % 2 };
  }

  /** energy lost per tick, out of ENERGY_MAX */
  get drainRate() {
    return Math.min(2 + ((this.chops / 25) | 0), 8);
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "tap" || (e.a !== -1 && e.a !== 1)) return;
    const side = e.a as Side;
    this.started = true;
    this.side = side;
    if (this.segments[0].branch === side) {
      this.over = true;
      this.events.push({ type: "hit", side, by: "moved" });
      return;
    }
    const gone = this.segments.shift()!;
    this.segments.push(this.next());
    this.chops++;
    this.energy = Math.min(ENERGY_MAX, this.energy + REFILL);
    this.events.push({ type: "chop", side, branch: gone.branch, score: this.chops, tone: gone.tone });
    if (this.segments[0].branch === side) {
      this.over = true;
      this.events.push({ type: "hit", side, by: "fell" });
    }
  }

  step() {
    if (this.over) return;
    this.tick++;
    if (!this.started) return; // the clock starts on the first tap
    this.energy -= this.drainRate;
    if (this.energy <= 0) {
      this.energy = 0;
      this.over = true;
      this.events.push({ type: "timeout" });
    }
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    return { score: this.chops, unit: this.chops === 1 ? "brick" : "bricks" };
  }
}
