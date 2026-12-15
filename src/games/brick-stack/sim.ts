import { createRng } from "@/lib/play/rng";

import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Brick Stack: a brick slides over the tower, tap to drop it. Whatever hangs over the edge is cut off.
  Land within a hair of the brick below for a perfect; three perfects in a row grow the brick back a little.
  Axes alternate (x, then z), the slide gets a little faster as the tower climbs.
*/

export const BASE = 4; // studs
export const LAYER_H = 0.72;
const RANGE = 6.2;
const PERFECT = 0.14;
const GROW = 0.35;
const TONE_ORDER = [0, 1, 2] as const; // blue, yellow, coral

export type Layer = { cx: number; cz: number; w: number; d: number; tone: number };
export type Piece = Layer & { y: number };

export type StackEvent =
  | { type: "place"; perfect: boolean; combo: number; layer: Layer; index: number; cut: Piece | null; grew: boolean }
  | { type: "miss"; piece: Piece }
  | { type: "spawn"; axis: 0 | 1 };

export class BrickStackSim implements Sim<StackEvent> {
  layers: Layer[] = [];
  /** moving brick */
  cur = { axis: 0 as 0 | 1, pos: 0, dir: 1, w: BASE, d: BASE, other: 0, tone: 0 };
  tick = 0;
  over = false;
  combo = 0;
  perfects = 0;
  private events: StackEvent[] = [];
  private seedOffset = 0;

  get score() {
    return this.layers.length - 1;
  }

  init(seed: number) {
    const rng = createRng(seed);
    this.seedOffset = rng.int(3);
    this.layers = [{ cx: 0, cz: 0, w: BASE, d: BASE, tone: -1 }];
    this.tick = 0;
    this.over = false;
    this.combo = 0;
    this.perfects = 0;
    this.events = [];
    this.spawn();
  }

  get speed() {
    // studs per tick
    return Math.min(0.068 + this.score * 0.0016, 0.155);
  }

  private spawn() {
    const top = this.layers[this.layers.length - 1];
    const axis = (this.layers.length % 2 === 1 ? 0 : 1) as 0 | 1;
    const tone = TONE_ORDER[(this.layers.length - 1 + this.seedOffset) % 3];
    this.cur = { axis, pos: -RANGE, dir: 1, w: top.w, d: top.d, other: axis === 0 ? top.cz : top.cx, tone };
    this.events.push({ type: "spawn", axis });
  }

  /** world centre of the moving brick */
  curCenter() {
    const top = this.layers[this.layers.length - 1];
    const base = this.cur.axis === 0 ? top.cx : top.cz;
    return this.cur.axis === 0 ? { cx: base + this.cur.pos, cz: this.cur.other } : { cx: this.cur.other, cz: base + this.cur.pos };
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "tap") return;
    const top = this.layers[this.layers.length - 1];
    const { cx, cz } = this.curCenter();
    const axis = this.cur.axis;
    const size = axis === 0 ? this.cur.w : this.cur.d;
    const delta = axis === 0 ? cx - top.cx : cz - top.cz;
    const ad = delta < 0 ? -delta : delta;
    const y = this.layers.length * LAYER_H;
    const tone = this.cur.tone;

    if (ad >= size) {
      this.over = true;
      this.events.push({ type: "miss", piece: { cx, cz, w: this.cur.w, d: this.cur.d, tone, y } });
      return;
    }

    let layer: Layer;
    let cut: Piece | null = null;
    let grew = false;
    const perfect = ad <= PERFECT;
    if (perfect) {
      this.combo++;
      this.perfects++;
      let w = this.cur.w;
      let d = this.cur.d;
      if (this.combo >= 3) {
        if (axis === 0 && w < BASE) {
          w = Math.min(BASE, w + GROW);
          grew = true;
        } else if (axis === 1 && d < BASE) {
          d = Math.min(BASE, d + GROW);
          grew = true;
        }
      }
      layer = { cx: top.cx, cz: top.cz, w, d, tone };
    } else {
      this.combo = 0;
      const keep = size - ad;
      const sign = delta > 0 ? 1 : -1;
      if (axis === 0) {
        layer = { cx: top.cx + delta / 2, cz: top.cz, w: keep, d: this.cur.d, tone };
        cut = { cx: top.cx + sign * (size / 2) + delta / 2, cz: top.cz, w: ad, d: this.cur.d, tone, y };
      } else {
        layer = { cx: top.cx, cz: top.cz + delta / 2, w: this.cur.w, d: keep, tone };
        cut = { cx: top.cx, cz: top.cz + sign * (size / 2) + delta / 2, w: this.cur.w, d: ad, tone, y };
      }
    }
    this.layers.push(layer);
    this.events.push({ type: "place", perfect, combo: this.combo, layer, index: this.layers.length - 1, cut, grew });
    this.spawn();
  }

  step() {
    if (this.over) return;
    this.tick++;
    const c = this.cur;
    c.pos += c.dir * this.speed;
    if (c.pos > RANGE) {
      c.pos = RANGE - (c.pos - RANGE);
      c.dir = -1;
    } else if (c.pos < -RANGE) {
      c.pos = -RANGE + (-RANGE - c.pos);
      c.dir = 1;
    }
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    return { score: this.score, unit: this.score === 1 ? "brick" : "bricks", line: this.perfects ? `${this.perfects} perfect drops` : undefined };
  }
}
