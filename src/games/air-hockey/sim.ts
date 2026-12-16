import type { GameResult, InputEvent, Sim } from "../core/types";

/*
  Air Hockey: one phone flat between two players. Each drags their own mallet in their own half
  and knocks the puck into the other player's goal. First to 5 goals, or the most goals after 3 minutes.
  The table is a fixed 600 x 1000 box; the view scales it to the screen.
  Player 0 defends the bottom goal, player 1 the top goal.
*/

export const W = 600;
export const H = 1000;
export const MALLET = 52;
export const PUCK = 28;
export const GOAL = 230; // goal mouth width
export const WIN = 5;

const MAX_MALLET = 30; // units per tick
const MAX_PUCK = 42;
const FRICTION = 0.996;
const WALL_BOUNCE = 0.9;
const HIT_BOUNCE = 0.92;
const COUNT_TICKS = 150;
const GOAL_TICKS = 100;
const MATCH_TICKS = 60 * 180;
const SUBSTEPS = 3;

export type HockeyEvent =
  | { type: "count"; n: number }
  | { type: "go" }
  | { type: "hit"; p: 0 | 1; speed: number }
  | { type: "wall"; speed: number }
  | { type: "goal"; scorer: 0 | 1; goals: [number, number] }
  | { type: "match"; winner: 0 | 1 | -1 };

type V = { x: number; y: number };

export class AirHockeySim implements Sim<HockeyEvent> {
  puck: V = { x: W / 2, y: H / 2 };
  pv: V = { x: 0, y: 0 };
  mallets: [V, V] = [
    { x: W / 2, y: H - 140 },
    { x: W / 2, y: 140 },
  ];
  mv: [V, V] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  goals: [number, number] = [0, 0];
  phase: "count" | "play" | "goal" | "done" = "count";
  phaseTick = 0;
  playTicks = 0;
  tick = 0;
  over = false;
  private target: [V, V] = [
    { x: W / 2, y: H - 140 },
    { x: W / 2, y: 140 },
  ];
  private serveTo: 0 | 1 = 0;
  private events: HockeyEvent[] = [];
  private wallCool = 0;

  get score() {
    return this.goals[0];
  }

  get timeLeft() {
    return Math.max(0, MATCH_TICKS - this.playTicks);
  }

  init(seed: number) {
    this.goals = [0, 0];
    this.tick = 0;
    this.playTicks = 0;
    this.over = false;
    this.serveTo = (seed & 1) as 0 | 1;
    this.resetPositions();
    this.phase = "count";
    this.phaseTick = 0;
    this.events = [{ type: "count", n: 3 }];
  }

  private resetPositions() {
    this.mallets = [
      { x: W / 2, y: H - 140 },
      { x: W / 2, y: 140 },
    ];
    this.target = [
      { x: W / 2, y: H - 140 },
      { x: W / 2, y: 140 },
    ];
    this.mv = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    // the puck waits just inside the half of the player who serves
    this.puck = { x: W / 2, y: this.serveTo === 0 ? H / 2 + 110 : H / 2 - 110 };
    this.pv = { x: 0, y: 0 };
  }

  input(e: InputEvent) {
    if (this.over || e.k !== "m" || e.x === undefined || e.y === undefined) return;
    const p = e.p === 1 ? 1 : 0;
    this.target[p] = { x: e.x, y: e.y };
  }

  private clampMallet(p: 0 | 1, v: V): V {
    const x = Math.min(W - MALLET, Math.max(MALLET, v.x));
    const y = p === 0 ? Math.min(H - MALLET, Math.max(H / 2 + MALLET, v.y)) : Math.min(H / 2 - MALLET, Math.max(MALLET, v.y));
    return { x, y };
  }

  private moveMallets() {
    for (const p of [0, 1] as const) {
      const m = this.mallets[p];
      const t = this.clampMallet(p, this.target[p]);
      let dx = t.x - m.x;
      let dy = t.y - m.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > MAX_MALLET) {
        dx = (dx / d) * MAX_MALLET;
        dy = (dy / d) * MAX_MALLET;
      }
      this.mv[p] = { x: dx, y: dy };
      this.mallets[p] = { x: m.x + dx, y: m.y + dy };
    }
  }

  private physics() {
    const n = SUBSTEPS;
    for (let s = 0; s < n; s++) {
      this.puck.x += this.pv.x / n;
      this.puck.y += this.pv.y / n;
      // mallets
      for (const p of [0, 1] as const) {
        const m = this.mallets[p];
        const dx = this.puck.x - m.x;
        const dy = this.puck.y - m.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = MALLET + PUCK;
        if (d < min && d > 0.0001) {
          const nx = dx / d;
          const ny = dy / d;
          this.puck.x = m.x + nx * min;
          this.puck.y = m.y + ny * min;
          const rvx = this.pv.x - this.mv[p].x;
          const rvy = this.pv.y - this.mv[p].y;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            this.pv.x -= (1 + HIT_BOUNCE) * vn * nx;
            this.pv.y -= (1 + HIT_BOUNCE) * vn * ny;
            this.events.push({ type: "hit", p, speed: Math.min(1, -vn / MAX_PUCK) });
          }
        }
      }
      // side walls
      if (this.puck.x < PUCK) {
        this.puck.x = PUCK;
        this.bounceWall("x");
      } else if (this.puck.x > W - PUCK) {
        this.puck.x = W - PUCK;
        this.bounceWall("x");
      }
      // end walls, with a goal mouth in the middle
      const inMouth = this.puck.x > (W - GOAL) / 2 + PUCK * 0.4 && this.puck.x < (W + GOAL) / 2 - PUCK * 0.4;
      if (this.puck.y < PUCK) {
        if (inMouth) {
          if (this.puck.y < -PUCK) return this.scored(0);
        } else {
          this.puck.y = PUCK;
          this.bounceWall("y");
        }
      } else if (this.puck.y > H - PUCK) {
        if (inMouth) {
          if (this.puck.y > H + PUCK) return this.scored(1);
        } else {
          this.puck.y = H - PUCK;
          this.bounceWall("y");
        }
      }
    }
    const sp = Math.sqrt(this.pv.x * this.pv.x + this.pv.y * this.pv.y);
    if (sp > MAX_PUCK) {
      this.pv.x = (this.pv.x / sp) * MAX_PUCK;
      this.pv.y = (this.pv.y / sp) * MAX_PUCK;
    }
    this.pv.x *= FRICTION;
    this.pv.y *= FRICTION;
  }

  private bounceWall(axis: "x" | "y") {
    if (axis === "x") this.pv.x = -this.pv.x * WALL_BOUNCE;
    else this.pv.y = -this.pv.y * WALL_BOUNCE;
    const sp = Math.sqrt(this.pv.x * this.pv.x + this.pv.y * this.pv.y);
    if (this.wallCool <= 0 && sp > 3) {
      this.events.push({ type: "wall", speed: Math.min(1, sp / MAX_PUCK) });
      this.wallCool = 4;
    }
  }

  private scored(scorer: 0 | 1) {
    this.goals[scorer]++;
    this.events.push({ type: "goal", scorer, goals: [this.goals[0], this.goals[1]] });
    this.pv = { x: 0, y: 0 };
    this.serveTo = scorer === 0 ? 1 : 0;
    if (this.goals[scorer] >= WIN) return this.finish();
    this.phase = "goal";
    this.phaseTick = 0;
  }

  private finish() {
    this.phase = "done";
    this.over = true;
    const [a, b] = this.goals;
    this.events.push({ type: "match", winner: a === b ? -1 : a > b ? 0 : 1 });
  }

  step() {
    if (this.over) return;
    this.tick++;
    this.phaseTick++;
    if (this.wallCool > 0) this.wallCool--;
    if (this.phase === "count") {
      this.moveMallets();
      if (this.phaseTick === 50) this.events.push({ type: "count", n: 2 });
      if (this.phaseTick === 100) this.events.push({ type: "count", n: 1 });
      if (this.phaseTick >= COUNT_TICKS) {
        this.phase = "play";
        this.phaseTick = 0;
        this.events.push({ type: "go" });
      }
      return;
    }
    if (this.phase === "goal") {
      if (this.phaseTick >= GOAL_TICKS) {
        this.resetPositions();
        this.phase = "count";
        this.phaseTick = 50;
        this.events.push({ type: "count", n: 2 });
      }
      return;
    }
    this.playTicks++;
    this.moveMallets();
    this.physics();
    if (this.phase === "play" && this.playTicks >= MATCH_TICKS) this.finish();
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): GameResult {
    const [a, b] = this.goals;
    const won = a === b ? null : a > b;
    return {
      score: a,
      won,
      unit: a === 1 ? "goal" : "goals",
      noBest: true,
      line: won === null ? `A draw, ${a} all` : won ? `You win ${a} to ${b}` : `Your friend wins ${b} to ${a}`,
    };
  }
}
