import gsap from "gsap";
import { Container, Graphics, Text, type FederatedPointerEvent } from "pixi.js";

import { mix } from "@/components/bricks/geometry";

import { TONES } from "../core/bricks3d";
import { P_TONE } from "../core/duo";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { COLS, ROWS, type FourEvent, type FourUpSim } from "./sim";

/** A brick seen from the front: the face, a light top edge, a darker right side and a stud on top. */
function drawFrontBrick(g: Graphics, x: number, y: number, s: number, tone: { face: string; deep: string }, alpha = 1) {
  const studW = s * 0.5;
  const studH = s * 0.13;
  const side = Math.max(2, s * 0.09);
  const r = Math.min(4, s * 0.08);
  const sx = x + (s - side - studW) / 2;
  g.roundRect(sx, y - studH + 1, studW, studH + 2, 2).fill({ color: hex(mix(tone.face, "#ffffff", 0.12)), alpha });
  g.rect(sx + studW - side * 0.8, y - studH + 1, side * 0.8, studH + 1).fill({ color: hex(mix(tone.face, tone.deep, 0.6)), alpha });
  g.rect(sx + 2, y - studH + 2, studW * 0.5, Math.max(1, s * 0.03)).fill({ color: 0xffffff, alpha: 0.5 * alpha });
  g.roundRect(x + 1, y + 1, s - 2, s - 2, r).fill({ color: hex(tone.deep), alpha });
  g.roundRect(x + 1, y + 1, s - 2 - side, s - 2, r).fill({ color: hex(tone.face), alpha });
  g.rect(x + r + 1, y + 2.5, s - 2 * r - 2 - side, Math.max(1.5, s * 0.05)).fill({ color: 0xffffff, alpha: 0.45 * alpha });
}

export class FourUpView implements GameView<FourUpSim, FourEvent> {
  private ctx!: ViewContext;
  private sim!: FourUpSim;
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
    this.turnText = new Text({ text: "", style: { fontFamily: ctx.font, fontSize: 20, fontWeight: "700", fill: ctx.ink, letterSpacing: -0.4 } });
    this.turnText.anchor.set(0.5);
    ctx.stage.addChild(this.boardG, this.piecesG, this.fallG, this.lineG, this.aimG, this.fx, this.turnText);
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
            juice.pulse(x + this.cell / 2, y + this.cell / 2, { parent: this.fx, size: this.cell * 0.55, color: hex(P_TONE[e.p].face), width: 4 });
          }
          const a = this.cellXY(e.cells[0] % COLS, (e.cells[0] / COLS) | 0);
          juice.burst(a.x + this.cell / 2, a.y, { parent: this.fx, colors: [hex(P_TONE[e.p].face), hex(TONES.yellow.face), 0xffffff], count: 26, speed: 380, size: 8 });
          juice.float(e.p === 0 ? "Four up! You win" : "Four up! Your friend wins", this.w / 2, this.by - 20, { parent: this.fx, size: 26, color: 0x141519, stroke: 0xffffff, rise: 40 });
          juice.shake(6);
        });
      } else if (e.type === "draw") {
        gsap.delayedCall(0.5, () => !this.dead && juice.float("The wall is full", this.w / 2, this.by - 20, { parent: this.fx, size: 26, color: 0x141519, stroke: 0xffffff, rise: 40 }));
      }
    }
  }

  private drawBoard() {
    const g = this.boardG.clear();
    const c = this.cell;
    const pad = 10;
    const dark = this.ctx.dark;
    const plate = dark ? { face: "#30323a", deep: "#1f2026" } : { face: "#e9edf3", deep: "#c9d0db" };
    const bw = c * COLS;
    const bh = c * ROWS;
    g.roundRect(this.bx - pad, this.by - pad, bw + pad * 2, bh + pad * 2 + 7, 12).fill({ color: hex(plate.deep) });
    g.roundRect(this.bx - pad, this.by - pad, bw + pad * 2, bh + pad * 2, 12).fill({ color: hex(plate.face) });
    const slot = hex(mix(plate.face, plate.deep, 0.45));
    for (let col = 0; col < COLS; col++)
      for (let row = 0; row < ROWS; row++) {
        const { x, y } = this.cellXY(col, row);
        g.roundRect(x + 3, y + 3, c - 6, c - 6, 4).fill({ color: slot });
      }
    this.drawPieces();
  }

  private drawPieces() {
    const g = this.piecesG.clear();
    for (let i = 0; i < COLS * ROWS; i++) {
      const v = this.shown[i];
      if (!v) continue;
      const { x, y } = this.cellXY(i % COLS, (i / COLS) | 0);
      drawFrontBrick(g, x + 2, y + 4, this.cell - 4, P_TONE[v - 1]);
    }
  }

  render(dt: number) {
    this.t += dt;
    const c = this.cell;
    const fg = this.fallG.clear();
    if (this.falling) {
      const f = this.falling;
      const x = this.bx + f.col * c;
      drawFrontBrick(fg, x + 2, f.y + 4, c - 4, P_TONE[f.p]);
    }
    const ag = this.aimG.clear();
    const s = this.sim;
    if (!s.over && !this.falling) {
      const tone = P_TONE[s.turn];
      const x = this.bx + this.aim * c;
      const bob = Math.sin(this.t * 4) * 3;
      drawFrontBrick(ag, x + 2, this.by - c * 1.3 + bob, c - 4, tone, 0.95);
      const full = s.height(this.aim) >= ROWS;
      ag.roundRect(x + c / 2 - 2, this.by - c * 0.25, 4, 8, 2).fill({ color: this.ctx.ink, alpha: full ? 0.1 : 0.3 });
    }
    this.turnText.text = s.over ? "" : s.turn === 0 ? "Your turn, blue" : "Your friend's turn, coral";
    this.turnText.style.fill = s.over ? this.ctx.ink : hex(P_TONE[s.turn].deep);
  }

  destroy() {
    this.dead = true;
    const st = this.ctx.app.stage;
    st.off("pointerdown", this.onDown);
    st.off("pointermove", this.onMove);
    gsap.killTweensOf(this);
    for (const o of [this.boardG, this.piecesG, this.fallG, this.aimG, this.lineG, this.turnText]) o.destroy();
    this.fx.destroy({ children: true });
  }
}
