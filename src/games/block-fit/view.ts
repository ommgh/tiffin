import gsap from "gsap";
import { Container, Graphics, Text, type FederatedPointerEvent } from "pixi.js";

import { mix } from "@/components/bricks/geometry";

import { TONES } from "../core/bricks3d";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { N, SHAPES, type BlockFitSim, type FitEvent } from "./sim";

const TONE_BY_ID = [TONES.ice, TONES.blue, TONES.yellow, TONES.coral];
const LIFT = 1.6; // cells the dragged shape floats above the finger

function shapeSize(shape: number) {
  let w = 0;
  let h = 0;
  for (const [x, y] of SHAPES[shape]) {
    w = Math.max(w, x + 1);
    h = Math.max(h, y + 1);
  }
  return { w, h };
}

/** One brick seen from above: face, a darker lip along the bottom edge and a stud. */
export function drawTopBrick(g: Graphics, x: number, y: number, s: number, tone: { face: string; deep: string }, alpha = 1) {
  const lip = Math.max(2, s * 0.1);
  const r = Math.min(5, s * 0.12);
  g.roundRect(x + 1, y + 1, s - 2, s - 2, r).fill({ color: hex(tone.deep), alpha });
  g.roundRect(x + 1, y + 1, s - 2, s - 2 - lip, r).fill({ color: hex(tone.face), alpha });
  g.rect(x + r + 1, y + 2.5, s - 2 * r - 2, Math.max(1, s * 0.035)).fill({ color: 0xffffff, alpha: 0.4 * alpha });
  const cx = x + s / 2;
  const cy = y + (s - lip) / 2;
  const sr = s * 0.24;
  g.circle(cx, cy + sr * 0.22, sr).fill({ color: hex(mix(tone.face, tone.deep, 0.65)), alpha });
  g.circle(cx, cy, sr).fill({ color: hex(mix(tone.face, "#ffffff", 0.22)), alpha });
}

export class BlockFitView implements GameView<BlockFitSim, FitEvent> {
  private ctx!: ViewContext;
  private sim!: BlockFitSim;
  private boardG = new Graphics();
  private previewG = new Graphics();
  private fx = new Container();
  private trayG = new Graphics();
  private dragG = new Graphics();
  private info!: Text;
  private hint!: Text;
  private w = 0;
  private h = 0;
  private bx = 0;
  private by = 0;
  private cell = 0;
  private trayY = 0;
  private trayH = 0;
  private dirty = true;
  private trayPop = [1, 1, 1];
  private drag: { slot: number; x: number; y: number; px: number; py: number; back?: boolean } | null = null;
  private lastSnap = "";
  private dimmed = false;

  mount(ctx: ViewContext, sim: BlockFitSim) {
    this.ctx = ctx;
    this.sim = sim;
    const style = { fontFamily: ctx.font, fontSize: 15, fontWeight: "600" as const, fill: ctx.ink, letterSpacing: -0.2 };
    this.info = new Text({ text: "", style });
    this.info.anchor.set(0.5);
    this.info.alpha = 0.7;
    this.hint = new Text({ text: "Drag a shape onto the plate", style: { ...style, fontSize: 18 } });
    this.hint.anchor.set(0.5);
    this.hint.alpha = 0.85;
    ctx.stage.addChild(this.boardG, this.previewG, this.fx, this.trayG, this.info, this.hint, this.dragG);
    const st = ctx.app.stage;
    st.on("pointerdown", this.onDown);
    st.on("pointermove", this.onMove);
    st.on("pointerup", this.onUp);
    st.on("pointerupoutside", this.onUp);
    ctx.sound.preload(["piece-place", "line-clear", "lose", "win"]);
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    const top = 112;
    const trayMin = Math.max(130, h * 0.2);
    const size = Math.min(w - 28, h - top - trayMin - 30, 460);
    this.cell = Math.floor(size / N);
    const B = this.cell * N;
    this.bx = Math.round((w - B) / 2);
    this.by = Math.round(top + Math.max(0, (h - top - trayMin - 30 - B) * 0.35));
    this.trayY = this.by + B + 26;
    this.trayH = Math.min(h - this.trayY - 16, this.cell * 3.6);
    this.info.position.set(w / 2, 90);
    this.hint.position.set(w / 2, this.trayY + this.trayH + 4 > h - 10 ? this.by - 14 : this.trayY + this.trayH + 2);
    this.dirty = true;
  }

  private slotRect(i: number) {
    const sw = this.w / 3;
    return { x: sw * i, y: this.trayY, w: sw, h: this.trayH };
  }

  private trayScale(shape: number) {
    const { w, h } = shapeSize(shape);
    const sw = this.w / 3 - 18;
    return Math.min(this.cell * 0.62, sw / w, (this.trayH - 12) / h);
  }

  // ---- input ----

  private onDown = (e: FederatedPointerEvent) => {
    if (this.sim.over) return;
    const { x, y } = e.global;
    for (let i = 0; i < 3; i++) {
      const r = this.slotRect(i);
      const p = this.sim.tray[i];
      if (p && x >= r.x && x < r.x + r.w && y >= r.y - 10 && y < r.y + r.h + 20) {
        this.drag = { slot: i, x, y, px: x, py: y };
        this.ctx.sound.play("ui-tap", { volume: 0.5, pitch: 1.2 });
        buzz(5);
        this.dirty = true;
        return;
      }
    }
  };

  private onMove = (e: FederatedPointerEvent) => {
    if (!this.drag || this.drag.back) return;
    this.drag.x = e.global.x;
    this.drag.y = e.global.y;
  };

  private onUp = () => {
    const d = this.drag;
    if (!d || d.back) return;
    const snap = this.snap();
    if (snap && snap.ok) {
      this.ctx.send({ k: "place", a: d.slot, x: snap.col, y: snap.row });
      this.drag = null;
    } else {
      // fly back to the tray
      d.back = true;
      const r = this.slotRect(d.slot);
      gsap.to(d, {
        x: r.x + r.w / 2,
        y: r.y + r.h / 2,
        duration: 0.18,
        ease: "power2.out",
        onComplete: () => {
          if (this.drag === d) this.drag = null;
          this.dirty = true;
        },
      });
    }
    this.previewG.clear();
    this.lastSnap = "";
  };

  /** the top-left of the dragged shape, in screen space */
  private dragOrigin() {
    const d = this.drag!;
    const p = this.sim.tray[d.slot]!;
    const { w, h } = shapeSize(p.shape);
    const c = this.cell;
    return { x: d.x - (w * c) / 2, y: d.y - h * c - LIFT * c * 0.6, w, h };
  }

  private snap() {
    if (!this.drag) return null;
    const p = this.sim.tray[this.drag.slot];
    if (!p) return null;
    const o = this.dragOrigin();
    const col = Math.round((o.x - this.bx) / this.cell);
    const row = Math.round((o.y - this.by) / this.cell);
    return { col, row, ok: this.sim.fits(p.shape, col, row), shape: p.shape, tone: p.tone };
  }

  key() {}

  // ---- events ----

  onEvents(events: FitEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "place") {
        this.dirty = true;
        if (this.hint.alpha > 0) gsap.to(this.hint, { alpha: 0, duration: 0.3 });
        const n = e.rows.length + e.cols.length;
        sound.play("piece-place", { pitch: 0.95 + Math.random() * 0.1 });
        buzz(7);
        // the placed bricks settle in with a small bounce
        for (const i of e.cells) this.ghostPop(i, TONE_BY_ID[e.tone], false);
        if (n) {
          sound.play("line-clear", { pitch: 1 + Math.min(e.combo - 1, 6) * 0.07 });
          buzz(n > 1 ? [12, 30, 18] : 14);
          for (const i of e.cleared) this.ghostPop(i, TONE_BY_ID[this.colorAt(e, i)], true);
          for (const r of e.rows) this.lineBurst(this.bx + (N * this.cell) / 2, this.by + (r + 0.5) * this.cell, true);
          for (const c of e.cols) this.lineBurst(this.bx + (c + 0.5) * this.cell, this.by + (N * this.cell) / 2, false);
          const mid = this.cellCenter(e.cells[0]);
          const label = e.combo > 1 ? `Combo x${e.combo}  +${e.points}` : n > 1 ? `${n} lines  +${e.points}` : `+${e.points}`;
          juice.float(label, mid.x, mid.y - 10, { parent: this.fx, size: n > 1 || e.combo > 1 ? 30 : 24, color: 0x141519, stroke: 0xffffff });
          if (n > 1) juice.shake(5);
        }
        this.trayPop[e.slot] = 0;
      } else if (e.type === "refill") {
        this.dirty = true;
        this.trayPop = [0, 0, 0];
        const pop = { k: 0 };
        gsap.to(pop, {
          k: 1,
          duration: 0.4,
          ease: "back.out(2)",
          onUpdate: () => {
            this.trayPop = [Math.min(1, pop.k * 1.4), Math.min(1, Math.max(0, pop.k * 1.4 - 0.2)), Math.max(0, pop.k * 1.4 - 0.4)].map((v) => Math.min(1, v));
            this.dirty = true;
          },
        });
      } else if (e.type === "over") {
        this.drag = null;
        const mid = { x: this.w / 2, y: this.by + (N * this.cell) / 2 };
        const text = e.reason === "full" ? "No room left" : e.reason === "time" ? "Time" : "All placed";
        juice.float(text, mid.x, mid.y, { parent: this.fx, size: 34, color: 0x141519, stroke: 0xffffff, rise: 30 });
        sound.play(e.reason === "done" ? "win" : "lose", { volume: 0.7 });
        if (e.reason !== "done") {
          this.dimmed = true;
          this.dirty = true;
        }
      }
    }
  }

  /** colour of a cleared cell: the tone it had before the clear */
  private colorAt(e: Extract<FitEvent, { type: "place" }>, i: number) {
    if (e.cells.includes(i)) return e.tone;
    return this.prevGrid[i] || 1;
  }

  private prevGrid: number[] = [];

  private cellCenter(i: number) {
    return { x: this.bx + ((i % N) + 0.5) * this.cell, y: this.by + (((i / N) | 0) + 0.5) * this.cell };
  }

  private ghostPop(i: number, tone: { face: string; deep: string }, clear: boolean) {
    const c = this.cellCenter(i);
    const g = new Graphics();
    drawTopBrick(g, -this.cell / 2, -this.cell / 2, this.cell, tone);
    g.position.set(c.x, c.y);
    this.fx.addChild(g);
    if (clear) {
      const delay = this.ctx.reducedMotion ? 0 : (((i % N) + ((i / N) | 0)) % 8) * 0.018;
      gsap.to(g.scale, { x: 1.18, y: 1.18, duration: 0.12, delay, ease: "power2.out" });
      gsap.to(g, { alpha: 0, duration: 0.22, delay: delay + 0.1, onComplete: () => g.destroy() });
      gsap.to(g.scale, { x: 0.3, y: 0.3, duration: 0.22, delay: delay + 0.1, ease: "power2.in" });
    } else {
      g.scale.set(1.12);
      gsap.to(g.scale, { x: 1, y: 1, duration: 0.16, ease: "back.out(3)" });
      gsap.to(g, { alpha: 0, duration: 0.05, delay: 0.16, onComplete: () => g.destroy() });
    }
  }

  private lineBurst(x: number, y: number, horizontal: boolean) {
    const L = N * this.cell;
    const g = new Graphics();
    if (horizontal) g.roundRect(-L / 2, -this.cell / 2, L, this.cell, 6).fill({ color: 0xffffff, alpha: 0.7 });
    else g.roundRect(-this.cell / 2, -L / 2, this.cell, L, 6).fill({ color: 0xffffff, alpha: 0.7 });
    g.position.set(x, y);
    this.fx.addChild(g);
    gsap.to(g, { alpha: 0, duration: 0.35, ease: "power2.out", onComplete: () => g.destroy() });
    gsap.to(g.scale, horizontal ? { y: 1.6, duration: 0.35 } : { x: 1.6, duration: 0.35 });
    const colors = [hex(TONES.blue.face), hex(TONES.yellow.face), hex(TONES.coral.face), 0xffffff];
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4 - 0.5;
      this.ctx.juice.burst(horizontal ? x + t * L : x, horizontal ? y : y + t * L, { parent: this.fx, colors, count: 5, speed: 220, size: 6 });
    }
  }

  // ---- drawing ----

  render() {
    if (this.dirty) this.drawBoard();
    this.drawTray();
    this.drawDrag();
    const s = this.sim;
    if (s.daily) this.info.text = s.over ? "" : `${s.piecesLeft} ${s.piecesLeft === 1 ? "brick" : "bricks"} left`;
    else {
      const sec = Math.max(0, Math.ceil(s.ticksLeft / 60));
      this.info.text = s.over ? "" : `${(sec / 60) | 0}:${String(sec % 60).padStart(2, "0")} left`;
    }
  }

  private drawBoard() {
    this.dirty = false;
    this.prevGrid = this.sim.grid.slice();
    const g = this.boardG.clear();
    const c = this.cell;
    const B = c * N;
    const pad = 8;
    const dark = this.ctx.dark;
    const plate = dark ? { face: "#30323a", deep: "#1f2026" } : { face: "#e9edf3", deep: "#c9d0db" };
    g.roundRect(this.bx - pad, this.by - pad, B + pad * 2, B + pad * 2 + 6, 10).fill({ color: hex(plate.deep) });
    g.roundRect(this.bx - pad, this.by - pad, B + pad * 2, B + pad * 2, 10).fill({ color: hex(plate.face) });
    const studA = hex(mix(plate.face, plate.deep, 0.55));
    const studB = hex(mix(plate.face, "#ffffff", dark ? 0.06 : 0.5));
    for (let i = 0; i < N * N; i++) {
      const x = this.bx + (i % N) * c;
      const y = this.by + ((i / N) | 0) * c;
      const v = this.sim.grid[i];
      if (v) drawTopBrick(g, x, y, c, TONE_BY_ID[v], this.dimmed ? 0.55 : 1);
      else {
        g.circle(x + c / 2, y + c / 2 + c * 0.05, c * 0.22).fill({ color: studA });
        g.circle(x + c / 2, y + c / 2, c * 0.22).fill({ color: studB });
      }
    }
  }

  private drawTray() {
    const g = this.trayG.clear();
    for (let i = 0; i < 3; i++) {
      const p = this.sim.tray[i];
      if (!p || (this.drag && this.drag.slot === i)) continue;
      const r = this.slotRect(i);
      const s = this.trayScale(p.shape) * (0.4 + 0.6 * this.trayPop[i]);
      const { w, h } = shapeSize(p.shape);
      const fits = this.sim.fitsAnywhere(p.shape);
      const ox = r.x + r.w / 2 - (w * s) / 2;
      const oy = r.y + r.h / 2 - (h * s) / 2;
      const alpha = (fits ? 1 : 0.35) * Math.min(1, this.trayPop[i] * 2);
      for (const [dx, dy] of SHAPES[p.shape]) drawTopBrick(g, ox + dx * s, oy + dy * s, s, TONE_BY_ID[p.tone], alpha);
    }
  }

  private drawDrag() {
    const g = this.dragG.clear();
    const d = this.drag;
    if (!d) return;
    const p = this.sim.tray[d.slot];
    if (!p) return;
    const c = this.cell;
    const tone = TONE_BY_ID[p.tone];
    if (d.back) {
      const s = this.trayScale(p.shape);
      const { w, h } = shapeSize(p.shape);
      for (const [dx, dy] of SHAPES[p.shape]) drawTopBrick(g, d.x - (w * s) / 2 + dx * s, d.y - (h * s) / 2 + dy * s, s, tone);
      return;
    }
    const o = this.dragOrigin();
    // shadow, then the lifted shape
    for (const [dx, dy] of SHAPES[p.shape]) g.roundRect(o.x + dx * c + 4, o.y + dy * c + 8, c - 4, c - 4, 5).fill({ color: 0x141519, alpha: 0.12 });
    for (const [dx, dy] of SHAPES[p.shape]) drawTopBrick(g, o.x + dx * c, o.y + dy * c, c, tone);

    const snap = this.snap();
    const key = snap ? `${snap.col},${snap.row},${snap.ok}` : "";
    if (key === this.lastSnap) return;
    this.lastSnap = key;
    const pg = this.previewG.clear();
    if (!snap || !snap.ok) return;
    this.ctx.sound.play("ui-tap", { volume: 0.25, pitch: 1.5 });
    const { rows, cols } = this.sim.wouldClear(snap.shape, snap.col, snap.row);
    for (const r of rows) pg.roundRect(this.bx, this.by + r * c, N * c, c, 6).fill({ color: hex(tone.face), alpha: 0.28 });
    for (const cc of cols) pg.roundRect(this.bx + cc * c, this.by, c, N * c, 6).fill({ color: hex(tone.face), alpha: 0.28 });
    for (const [dx, dy] of SHAPES[snap.shape]) drawTopBrick(pg, this.bx + (snap.col + dx) * c, this.by + (snap.row + dy) * c, c, tone, 0.38);
  }

  destroy() {
    const st = this.ctx.app.stage;
    st.off("pointerdown", this.onDown);
    st.off("pointermove", this.onMove);
    st.off("pointerup", this.onUp);
    st.off("pointerupoutside", this.onUp);
    gsap.killTweensOf(this.hint);
    for (const o of [this.boardG, this.previewG, this.trayG, this.dragG, this.info, this.hint]) o.destroy();
    this.fx.destroy({ children: true });
  }
}
