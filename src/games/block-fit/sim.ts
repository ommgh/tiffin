import { createRng, type Rng } from "@/lib/play/rng";

import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Block Fit: an 8x8 baseplate and a tray of three brick shapes. Drag a shape onto the plate.
  Fill a whole row or column and it clears. Clear again on the next drop for a combo.
  The round ends when nothing in the tray fits, or after three minutes.
  Daily Brick uses the same plate with a date seed: everyone gets the same 24 shapes.
*/

export const N = 8;
const ROUND_TICKS = 60 * 180;
export const DAILY_PIECES = 24;

/** Original shape set: cells as [col, row]. */
export const SHAPES: [number, number][][] = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 1]],
  [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1]],
  [[0, 0], [1, 0], [1, 1], [1, 2]],
  [[2, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[1, 0], [0, 1], [1, 1], [1, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [0, 1], [1, 1], [0, 2]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
];
/** draw weights: small and mid shapes come more often than the big ones */
const WEIGHTS = SHAPES.map((s) => (s.length === 1 ? 3 : s.length <= 3 ? 6 : s.length === 4 ? 5 : s.length === 5 ? 3 : 2));
const WEIGHT_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

export type TrayPiece = { shape: number; tone: number } | null;

export type FitEvent =
  | { type: "place"; cells: number[]; tone: number; rows: number[]; cols: number[]; cleared: number[]; combo: number; points: number; slot: number }
  | { type: "refill" }
  | { type: "over"; reason: "full" | "time" | "done" };

export class BlockFitSim implements Sim<FitEvent> {
  grid: number[] = [];
  tray: TrayPiece[] = [];
  tick = 0;
  over = false;
  points = 0;
  lines = 0;
  combo = 0;
  placed = 0;
  daily: boolean;
  private rng!: Rng;
  private events: FitEvent[] = [];

  constructor(daily = false) {
    this.daily = daily;
  }

  get score() {
    return this.points;
  }

  get piecesLeft() {
    return this.daily ? DAILY_PIECES - this.placed : Infinity;
  }

  get ticksLeft() {
    return this.daily ? Infinity : ROUND_TICKS - this.tick;
  }

  init(seed: number) {
    this.rng = createRng(seed);
    this.grid = new Array(N * N).fill(0);
    this.tick = 0;
    this.over = false;
    this.points = 0;
    this.lines = 0;
    this.combo = 0;
    this.placed = 0;
    this.events = [];
    this.tray = [null, null, null];
    this.refill();
  }

  private draw(): TrayPiece {
    let r = this.rng.int(WEIGHT_SUM);
    let i = 0;
    while (r >= WEIGHTS[i]) r -= WEIGHTS[i++];
    return { shape: i, tone: 1 + this.rng.int(3) };
  }

  private refill() {
    // never deal a hand where nothing fits, if a fitting hand can be found
    let hand: TrayPiece[] = [];
    for (let attempt = 0; attempt < 24; attempt++) {
      hand = [this.draw(), this.draw(), this.draw()];
      if (hand.some((p) => p && this.fitsAnywhere(p.shape))) break;
    }
    if (this.daily) {
      const left = DAILY_PIECES - this.placed;
      for (let i = left; i < 3; i++) hand[i] = null;
    }
    this.tray = hand;
    this.events.push({ type: "refill" });
  }

  fits(shape: number, col: number, row: number) {
    for (const [dx, dy] of SHAPES[shape]) {
      const x = col + dx;
      const y = row + dy;
      if (x < 0 || y < 0 || x >= N || y >= N || this.grid[y * N + x]) return false;
    }
    return true;
  }

  fitsAnywhere(shape: number) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (this.fits(shape, x, y)) return true;
    return false;
  }

  /** rows and columns that would clear if the shape went here (for the view's preview) */
  wouldClear(shape: number, col: number, row: number) {
    const g = this.grid.slice();
    for (const [dx, dy] of SHAPES[shape]) g[(row + dy) * N + col + dx] = 1;
    return lines(g);
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "place") return;
    const slot = e.a ?? -1;
    const col = e.x ?? -99;
    const row = e.y ?? -99;
    const p = this.tray[slot];
    if (!p || !this.fits(p.shape, col, row)) return;
    const cells: number[] = [];
    for (const [dx, dy] of SHAPES[p.shape]) {
      const i = (row + dy) * N + col + dx;
      this.grid[i] = p.tone;
      cells.push(i);
    }
    this.tray[slot] = null;
    this.placed++;
    const { rows, cols } = lines(this.grid);
    const cleared = new Set<number>();
    for (const r of rows) for (let x = 0; x < N; x++) cleared.add(r * N + x);
    for (const c of cols) for (let y = 0; y < N; y++) cleared.add(y * N + c);
    for (const i of cleared) this.grid[i] = 0;
    const n = rows.length + cols.length;
    let points = cells.length;
    if (n) {
      this.combo++;
      this.lines += n;
      points += 10 * n * n + 10 * (this.combo - 1);
    } else this.combo = 0;
    this.points += points;
    this.events.push({ type: "place", cells, tone: p.tone, rows, cols, cleared: [...cleared], combo: this.combo, points, slot });

    if (this.daily && this.placed >= DAILY_PIECES) return this.end("done");
    if (this.tray.every((t) => !t)) this.refill();
    if (!this.tray.some((t) => t && this.fitsAnywhere(t.shape))) this.end("full");
  }

  private end(reason: "full" | "time" | "done") {
    this.over = true;
    this.events.push({ type: "over", reason });
  }

  step() {
    if (this.over) return;
    this.tick++;
    if (!this.daily && this.tick >= ROUND_TICKS) this.end("time");
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    return {
      score: this.points,
      unit: "points",
      line: this.lines ? `${this.lines} ${this.lines === 1 ? "line" : "lines"} cleared` : undefined,
    };
  }
}

function lines(g: number[]) {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let y = 0; y < N; y++) {
    let full = true;
    for (let x = 0; x < N && full; x++) if (!g[y * N + x]) full = false;
    if (full) rows.push(y);
  }
  for (let x = 0; x < N; x++) {
    let full = true;
    for (let y = 0; y < N && full; y++) if (!g[y * N + x]) full = false;
    if (full) cols.push(x);
  }
  return { rows, cols };
}
