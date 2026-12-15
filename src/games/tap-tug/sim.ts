import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Tap Tug: one phone flat between two players. Each taps their own half to pull the knot their way.
  Pull it over your line, or have it on your side when the time runs out, to win the round. First to two rounds.
  Player 0 is the bottom half (you, blue), player 1 the top half (your friend, coral).
*/

export const END = 1000;
const PULL = 38;
const COUNT_TICKS = 180;
const ROUND_TICKS = 60 * 15;
const BREAK_TICKS = 130;
const MIN_GAP = 3; // ticks between counted taps per player (about 20 taps a second)
const WINS = 2;
const MAX_ROUNDS = 5;

export type Phase = "count" | "play" | "break" | "done";

export type TugEvent =
  | { type: "count"; n: number }
  | { type: "go"; round: number }
  | { type: "pull"; p: 0 | 1; pos: number }
  | { type: "round"; winner: 0 | 1 | -1; wins: [number, number]; how: "line" | "time" }
  | { type: "match"; winner: 0 | 1 | -1 };

export class TapTugSim implements Sim<TugEvent> {
  /** knot position: positive is toward player 0 (bottom) */
  pos = 0;
  phase: Phase = "count";
  phaseTick = 0;
  round = 1;
  wins: [number, number] = [0, 0];
  taps: [number, number] = [0, 0];
  tick = 0;
  over = false;
  private last: [number, number] = [-99, -99];
  private events: TugEvent[] = [];

  get score() {
    return this.wins[0];
  }

  get timeLeft() {
    return this.phase === "play" ? ROUND_TICKS - this.phaseTick : ROUND_TICKS;
  }

  init() {
    this.pos = 0;
    this.phase = "count";
    this.phaseTick = 0;
    this.round = 1;
    this.wins = [0, 0];
    this.taps = [0, 0];
    this.tick = 0;
    this.over = false;
    this.last = [-99, -99];
    this.events = [{ type: "count", n: 3 }];
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "tap" || this.phase !== "play") return;
    const p = e.p === 1 ? 1 : 0;
    if (this.tick - this.last[p] < MIN_GAP) return;
    this.last[p] = this.tick;
    this.taps[p]++;
    this.pos += p === 0 ? PULL : -PULL;
    this.events.push({ type: "pull", p, pos: this.pos });
    if (this.pos >= END || this.pos <= -END) this.endRound(this.pos > 0 ? 0 : 1, "line");
  }

  private endRound(winner: 0 | 1 | -1, how: "line" | "time") {
    if (winner !== -1) this.wins[winner]++;
    this.events.push({ type: "round", winner, wins: [this.wins[0], this.wins[1]], how });
    if (this.wins[0] >= WINS || this.wins[1] >= WINS || this.round >= MAX_ROUNDS) {
      this.phase = "done";
      this.over = true;
      const w = this.wins[0] === this.wins[1] ? -1 : this.wins[0] > this.wins[1] ? 0 : 1;
      this.events.push({ type: "match", winner: w });
      return;
    }
    this.phase = "break";
    this.phaseTick = 0;
  }

  step() {
    if (this.over) return;
    this.tick++;
    this.phaseTick++;
    if (this.phase === "count") {
      if (this.phaseTick === 60) this.events.push({ type: "count", n: 2 });
      if (this.phaseTick === 120) this.events.push({ type: "count", n: 1 });
      if (this.phaseTick >= COUNT_TICKS) {
        this.phase = "play";
        this.phaseTick = 0;
        this.events.push({ type: "go", round: this.round });
      }
    } else if (this.phase === "play") {
      if (this.phaseTick >= ROUND_TICKS) this.endRound(this.pos > 0 ? 0 : this.pos < 0 ? 1 : -1, "time");
    } else if (this.phase === "break") {
      if (this.phaseTick >= BREAK_TICKS) {
        this.round++;
        this.pos = 0;
        this.phase = "count";
        this.phaseTick = 0;
        this.events.push({ type: "count", n: 3 });
      }
    }
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    const [a, b] = this.wins;
    const won = a === b ? null : a > b;
    return {
      score: a,
      won,
      unit: a === 1 ? "round" : "rounds",
      noBest: true,
      line: won === null ? `A draw, ${a} all` : won ? `You win ${a} to ${b}` : `Your friend wins ${b} to ${a}`,
    };
  }
}
