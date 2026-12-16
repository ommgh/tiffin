import gsap from "gsap";
import { Container, Graphics, Text, type FederatedPointerEvent } from "pixi.js";

import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { COLS, ROWS, type FourEvent, type FourUpSim } from "./sim";

/*
  The classic four-in-a-row look: a blue upright board with round holes, yellow and red discs dropping in behind it.
  Player 0 (you) is yellow, player 1 (your friend) red.
*/
const DISC = [
  { face: "#ffd02b", deep: "#c99a00" },
  { face: "#e5383b", deep: "#a51d22" },
] as const;
const BOARD = 0x1d4ed8;
const BOARD_DEEP = 0x163c9f;

function drawDisc(g: Graphics, cx: number, cy: number, r: number, tone: { face: string; deep: string }, alpha = 1) {
  g.circle(cx, cy, r).fill({ color: hex(tone.deep), alpha });
  g.circle(cx, cy, r * 0.88).fill({ color: hex(tone.face), alpha });
  g.circle(cx, cy, r * 0.58).stroke({ color: hex(tone.deep), width: Math.max(1.5, r * 0.1), alpha: 0.45 * alpha });
  g.circle(cx - r * 0.35, cy - r * 0.4, r * 0.16).fill({ color: 0xffffff, alpha: 0.45 * alpha });
}

export class FourUpView implements GameView<FourUpSim, FourEvent> {
  private ctx!: ViewContext;
  private sim!: FourUpSim;
  private bgG = new Graphics();
  private boardG = new Graphics();
  private piecesG = new Graphics();
  private fallG = new Graphics();
  private aimG = new Graphics();
  private lineG = new Graphics();
  private fx = new Container();
  private turnText!: Text;
  private w = 0;
  private h = 0;
  private bx = 0;
  private by = 0;
  private cell = 0;
  private aim = 3;
  private falling: { col: number; row: number; p: 0 | 1; y: number } | null = null;
  private shown: number[] = [];
  private t = 0;
  private dead = false;

  mount(ctx: ViewContext, sim: FourUpSim) {
    this.ctx = ctx;
    this.sim = sim;
    this.shown = new Array(COLS * ROWS).fill(0);
    this.turnText = new Text({ text: "", style: { fontFamily: ctx.font, fontSize: 20, fontWeight: "700", fill: 0x0f2a6b, letterSpacing: -0.4 } });
    this.turnText.anchor.set(0.5);
    ctx.stage.addChild(this.bgG, this.piecesG, this.fallG, this.boardG, this.lineG, this.aimG, this.fx, this.turnText);
    const st = ctx.app.stage;
    st.on("pointerdown", this.onDown);
    st.on("pointermove", this.onMove);
    ctx.sound.preload(["drop-land", "win", "lose"]);
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.cell = Math.floor(Math.min((w - 36) / COLS, (h - 260) / (ROWS + 1.2), 64));
    const bw = this.cell * COLS;
    const bh = this.cell * ROWS;
    this.bx = Math.round((w - bw) / 2);
    this.by = Math.round(Math.max(150, (h - bh) / 2 + 30));
    this.turnText.position.set(w / 2, this.by - this.cell * 1.6 - 18);
    this.drawBoard();
  }

  private colAt(x: number) {
    return Math.max(0, Math.min(COLS - 1, Math.floor((x - this.bx) / this.cell)));
  }

  private onMove = (e: FederatedPointerEvent) => {
    if (e.global.y > this.by - this.cell * 2) this.aim = this.colAt(e.global.x);
  };

  private onDown = (e: FederatedPointerEvent) => {
    if (this.sim.over || this.falling) return;
    if (e.global.y < this.by - this.cell * 2.4 || e.global.y > this.by + this.cell * ROWS + 30) return;
    const col = this.colAt(e.global.x);
    this.aim = col;
    this.ctx.send({ k: "drop", a: col });
  };

  key(k: string) {
    if (k === "ArrowLeft") this.aim = Math.max(0, this.aim - 1);
    if (k === "ArrowRight") this.aim = Math.min(COLS - 1, this.aim + 1);
    if ((k === " " || k === "Enter" || k === "ArrowDown") && !this.falling) this.ctx.send({ k: "drop", a: this.aim });
    const n = Number(k);
    if (n >= 1 && n <= COLS && !this.falling) this.ctx.send({ k: "drop", a: n - 1 });
  }

  private cellXY(col: number, row: number) {
    return { x: this.bx + col * this.cell, y: this.by + (ROWS - 1 - row) * this.cell };
  }

  onEvents(events: FourEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "drop") {
        const start = this.by - this.cell * 1.3;
        const end = this.cellXY(e.col, e.row).y;
        const f = { col: e.col, row: e.row, p: e.p, y: start };
        this.falling = f;
        const dist = (end - start) / this.cell;
        gsap.to(f, {
          y: end,
          duration: 0.16 + dist * 0.045,
          ease: this.ctx.reducedMotion ? "power2.in" : "bounce.out",
          onComplete: () => {
            if (this.dead) return;
            this.shown[e.row * COLS + e.col] = e.p + 1;
            if (this.falling === f) this.falling = null;
            this.drawPieces();
          },
        });
        gsap.delayedCall(0.13 + dist * 0.03, () => {
          if (this.dead) return;
          sound.play("drop-land", { pitch: 0.92 + e.row * 0.03 });
          buzz(8);
        });
      } else if (e.type === "full") {
        sound.play("false-start", { volume: 0.4 });
        juice.shake(4);
      } else if (e.type === "win") {
        gsap.delayedCall(0.55, () => {
          if (this.dead) return;
          const g = this.lineG.clear();
          for (const i of e.cells) {
            const { x, y } = this.cellXY(i % COLS, (i / COLS) | 0);
            g.roundRect(x - 2, y - 2, this.cell + 4, this.cell + 4, 6).stroke({ width: 4, color: 0xffffff });
            juice.pulse(x + this.cell / 2, y + this.cell / 2, { parent: this.fx, size: this.cell * 0.55, color: hex(DISC[e.p].face), width: 4 });
          }
          const a = this.cellXY(e.cells[0] % COLS, (e.cells[0] / COLS) | 0);
          juice.burst(a.x + this.cell / 2, a.y, { parent: this.fx, colors: [hex(DISC[e.p].face), 0xffffff, 0x60a5fa], count: 26, speed: 380, size: 8 });
          juice.float(e.p === 0 ? "Four up! You win" : "Four up! Your friend wins", this.w / 2, this.by - 20, { parent: this.fx, size: 26, color: 0xffffff, stroke: 0x0f2a6b, rise: 40 });
          juice.shake(6);
        });
      } else if (e.type === "draw") {
        gsap.delayedCall(0.5, () => !this.dead && juice.float("The board is full", this.w / 2, this.by - 20, { parent: this.fx, size: 26, color: 0x141519, stroke: 0xffffff, rise: 40 }));
      }
    }
  }

  private drawBoard() {
    this.bgG.clear().rect(0, 0, this.w, this.h).fill({ color: 0xd9ecff });
    const g = this.boardG.clear();
    const c = this.cell;
    const pad = 10;
    const bw = c * COLS;
    const bh = c * ROWS;
    // feet, then the board with holes cut through it so the discs show from behind
    g.roundRect(this.bx - pad - 8, this.by + bh + pad - 4, 16, 26, 4).fill({ color: BOARD_DEEP });
    g.roundRect(this.bx + bw + pad - 8, this.by + bh + pad - 4, 16, 26, 4).fill({ color: BOARD_DEEP });
    g.roundRect(this.bx - pad, this.by - pad, bw + pad * 2, bh + pad * 2 + 6, 14).fill({ color: BOARD_DEEP });
    g.roundRect(this.bx - pad, this.by - pad, bw + pad * 2, bh + pad * 2, 14).fill({ color: BOARD });
    for (let col = 0; col < COLS; col++)
      for (let row = 0; row < ROWS; row++) {
        const { x, y } = this.cellXY(col, row);
        g.circle(x + c / 2, y + c / 2, c * 0.4).cut();
      }
    for (let col = 0; col < COLS; col++)
      for (let row = 0; row < ROWS; row++) {
        const { x, y } = this.cellXY(col, row);
        g.circle(x + c / 2, y + c / 2, c * 0.4).stroke({ color: BOARD_DEEP, width: 3 });
      }
    this.drawPieces();
  }

  private drawPieces() {
    const g = this.piecesG.clear();
    const c = this.cell;
    for (let i = 0; i < COLS * ROWS; i++) {
      const v = this.shown[i];
      if (!v) continue;
      const { x, y } = this.cellXY(i % COLS, (i / COLS) | 0);
      drawDisc(g, x + c / 2, y + c / 2, c * 0.42, DISC[v - 1]);
    }
  }

  render(dt: number) {
    this.t += dt;
    const c = this.cell;
    const fg = this.fallG.clear();
    if (this.falling) {
      const f = this.falling;
      const x = this.bx + f.col * c;
      drawDisc(fg, x + c / 2, f.y + c / 2, c * 0.42, DISC[f.p]);
    }
    const ag = this.aimG.clear();
    const s = this.sim;
    if (!s.over && !this.falling) {
      const tone = DISC[s.turn];
      const x = this.bx + this.aim * c;
      const bob = Math.sin(this.t * 4) * 3;
      drawDisc(ag, x + c / 2, this.by - c * 0.8 + bob, c * 0.42, tone, 0.95);
      const full = s.height(this.aim) >= ROWS;
      ag.roundRect(x + c / 2 - 2, this.by - c * 0.25, 4, 8, 2).fill({ color: 0x0f2a6b, alpha: full ? 0.1 : 0.3 });
    }
    this.turnText.text = s.over ? "" : s.turn === 0 ? "Your turn, yellow" : "Your friend's turn, red";
    this.turnText.style.fill = s.over ? 0x0f2a6b : hex(DISC[s.turn].deep);
  }

  destroy() {
    this.dead = true;
    const st = this.ctx.app.stage;
    st.off("pointerdown", this.onDown);
    st.off("pointermove", this.onMove);
    gsap.killTweensOf(this);
    for (const o of [this.bgG, this.boardG, this.piecesG, this.fallG, this.aimG, this.lineG, this.turnText]) o.destroy();
    this.fx.destroy({ children: true });
  }
}
