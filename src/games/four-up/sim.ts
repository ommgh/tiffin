import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Four Up: a 7 wide, 6 high wall. Take turns dropping a disc into a column; it falls to the lowest gap.
  Four of your colour in a line (across, up or diagonal) wins. Blue (you) goes first.
*/

export const COLS = 7;
export const ROWS = 6;

export type FourEvent =
  | { type: "drop"; col: number; row: number; p: 0 | 1 }
  | { type: "win"; p: 0 | 1; cells: number[] }
  | { type: "draw" }
  | { type: "full"; col: number };

export class FourUpSim implements Sim<FourEvent> {
  /** row 0 is the bottom; 0 empty, 1 yellow (you), 2 red (friend) */
  grid: number[] = [];
  turn: 0 | 1 = 0;
  moves = 0;
  winner: 0 | 1 | -1 | null = null;
  line: number[] = [];
  tick = 0;
  over = false;
  private events: FourEvent[] = [];

  get score() {
    return this.winner === 0 ? 1 : 0;
  }

  init() {
    this.grid = new Array(COLS * ROWS).fill(0);
    this.turn = 0;
    this.moves = 0;
    this.winner = null;
    this.line = [];
    this.tick = 0;
    this.over = false;
    this.events = [];
  }

  height(col: number) {
    let r = 0;
    while (r < ROWS && this.grid[r * COLS + col]) r++;
    return r;
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "drop") return;
    const col = e.a ?? -1;
    if (col < 0 || col >= COLS) return;
    const row = this.height(col);
    if (row >= ROWS) {
      this.events.push({ type: "full", col });
      return;
    }
    const p = this.turn;
    this.grid[row * COLS + col] = p + 1;
    this.moves++;
    this.events.push({ type: "drop", col, row, p });
    const line = this.findLine(col, row, p + 1);
    if (line) {
      this.winner = p;
      this.line = line;
      this.over = true;
      this.events.push({ type: "win", p, cells: line });
      return;
    }
    if (this.moves >= COLS * ROWS) {
      this.winner = -1;
      this.over = true;
      this.events.push({ type: "draw" });
      return;
    }
    this.turn = p === 0 ? 1 : 0;
  }

  private findLine(col: number, row: number, v: number): number[] | null {
    const dirs = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ];
    for (const [dx, dy] of dirs) {
      const cells = [row * COLS + col];
      for (const s of [1, -1]) {
        let x = col + dx * s;
        let y = row + dy * s;
        while (x >= 0 && x < COLS && y >= 0 && y < ROWS && this.grid[y * COLS + x] === v) {
          cells.push(y * COLS + x);
          x += dx * s;
          y += dy * s;
        }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }

  step() {
    if (!this.over) this.tick++;
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    const won = this.winner === -1 || this.winner === null ? null : this.winner === 0;
    return {
      score: this.score,
      won,
      noBest: true,
      line: won === null ? "A draw. The wall is full." : won ? `You win in ${Math.ceil(this.moves / 2)} moves` : "Your friend wins this one",
    };
  }
}
