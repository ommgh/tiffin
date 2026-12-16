import gsap from "gsap";
import { Container, Graphics, Text, type FederatedPointerEvent } from "pixi.js";

import { P_TONE, TwinLabel } from "../core/duo";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { AirHockeySim, GOAL, H, MALLET, PUCK, W, type HockeyEvent } from "./sim";

/* A classic arcade air hockey table: white playfield, blue rails, red centre line, round mallets. */

const RAIL = 0x2a5bd7;
const RAIL_DEEP = 0x173a94;
const FIELD = 0xf4f8ff;
const LINE = 0xe63950;
const SURROUND = 0x0d1b3e;

export class AirHockeyView implements GameView<AirHockeySim, HockeyEvent> {
  private ctx!: ViewContext;
  private sim!: AirHockeySim;
  private table = new Container();
  private bg = new Graphics();
  private field = new Graphics();
  private trail = new Graphics();
  private pieces = new Graphics();
  private fx = new Container();
  private big!: TwinLabel;
  private hint!: TwinLabel;
  private scoreA!: Text;
  private scoreB!: Text;
  private w = 0;
  private h = 0;
  private s = 1;
  private ox = 0;
  private oy = 0;
  /** which player each finger belongs to, set where it first touched */
  private fingers = new Map<number, 0 | 1>();
  private pending: [{ x: number; y: number } | null, { x: number; y: number } | null] = [null, null];
  private trailPts: { x: number; y: number }[] = [];
  private glow = [0, 0];

  mount(ctx: ViewContext, sim: AirHockeySim) {
    this.ctx = ctx;
    this.sim = sim;
    this.big = new TwinLabel(ctx, 54);
    this.hint = new TwinLabel(ctx, 18, "600");
    this.hint.set("Drag your mallet");
    this.big.a.style.fill = this.big.b.style.fill = 0x0d1b3e;
    this.hint.a.style.fill = this.hint.b.style.fill = 0x0d1b3e;
    this.hint.alpha = 0.55;
    const style = { fontFamily: ctx.font, fontSize: 34, fontWeight: "800" as const, fill: 0x0d1b3e };
    this.scoreA = new Text({ text: "0", style });
    this.scoreB = new Text({ text: "0", style });
    this.scoreA.anchor.set(0.5);
    this.scoreB.anchor.set(0.5);
    this.scoreB.rotation = Math.PI;
    this.scoreA.alpha = this.scoreB.alpha = 0.28;
    this.table.addChild(this.field, this.scoreA, this.scoreB, this.trail, this.pieces, this.fx);
    ctx.stage.addChild(this.bg, this.table, this.hint.root, this.big.root);
    const st = ctx.app.stage;
    st.on("pointerdown", this.onDown);
    st.on("globalpointermove", this.onMove);
    st.on("pointerup", this.onUp);
    st.on("pointerupoutside", this.onUp);
    ctx.sound.preload(["puck-hit", "goal", "countdown-tick", "countdown-go", "win", "lose"]);
  }

  private toTable(gx: number, gy: number) {
    return { x: (gx - this.ox) / this.s, y: (gy - this.oy) / this.s };
  }

  private onDown = (e: FederatedPointerEvent) => {
    const p: 0 | 1 = e.global.y < this.h / 2 ? 1 : 0;
    this.fingers.set(e.pointerId, p);
    this.pending[p] = this.toTable(e.global.x, e.global.y);
  };

  private onMove = (e: FederatedPointerEvent) => {
    const p = this.fingers.get(e.pointerId);
    if (p === undefined) return;
    this.pending[p] = this.toTable(e.global.x, e.global.y);
  };

  private onUp = (e: FederatedPointerEvent) => {
    this.fingers.delete(e.pointerId);
  };

  key(k: string) {
    const m = this.sim.mallets[0];
    const step = 60;
    if (k === "ArrowLeft") this.ctx.send({ k: "m", p: 0, x: m.x - step, y: m.y });
    if (k === "ArrowRight") this.ctx.send({ k: "m", p: 0, x: m.x + step, y: m.y });
    if (k === "ArrowUp") this.ctx.send({ k: "m", p: 0, x: m.x, y: m.y - step });
    if (k === "ArrowDown") this.ctx.send({ k: "m", p: 0, x: m.x, y: m.y + step });
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    const pad = 10;
    this.s = Math.min((w - pad * 2) / (W + 36), (h - pad * 2) / (H + 36));
    this.ox = (w - W * this.s) / 2;
    this.oy = (h - H * this.s) / 2;
    this.table.position.set(this.ox, this.oy);
    this.table.scale.set(this.s);
    this.big.place(w, h, Math.min(150, h * 0.17));
    // below each mallet, between it and the goal, so the hint never sits on the mallet
    this.hint.place(w, h, H * 0.41 * this.s);
    this.scoreA.position.set(W - 46, H / 2 + 44);
    this.scoreB.position.set(46, H / 2 - 44);
    this.drawField();
  }

  private drawField() {
    const b = this.bg.clear();
    b.rect(0, 0, this.w, this.h).fill({ color: SURROUND });
    const g = this.field.clear();
    const r = 18;
    // rail
    g.roundRect(-18, -18, W + 36, H + 36, 46).fill({ color: RAIL_DEEP });
    g.roundRect(-14, -14, W + 28, H + 28, 42).fill({ color: RAIL });
    g.roundRect(0, 0, W, H, 32).fill({ color: FIELD });
    // air holes
    for (let y = 40; y < H; y += 48) for (let x = 36 + ((y / 48) % 2) * 24; x < W - 20; x += 48) g.circle(x, y, 2).fill({ color: 0x9fb4d8, alpha: 0.45 });
    // markings
    g.rect(0, H / 2 - 3, W, 6).fill({ color: LINE, alpha: 0.85 });
    g.circle(W / 2, H / 2, 90).stroke({ color: LINE, width: 5, alpha: 0.85 });
    g.circle(W / 2, H / 2, 10).fill({ color: LINE, alpha: 0.85 });
    for (const y of [0, H]) {
      g.arc(W / 2, y, 150, y === 0 ? 0 : Math.PI, y === 0 ? Math.PI : Math.PI * 2).stroke({ color: 0x3b6fe0, width: 5, alpha: 0.6 });
    }
    // goal slots
    for (const y of [-r, H]) g.roundRect((W - GOAL) / 2, y, GOAL, r, 8).fill({ color: 0x07102a });
  }

  onEvents(events: HockeyEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "count") {
        this.big.set(String(e.n));
        this.pop();
        sound.play("countdown-tick");
      } else if (e.type === "go") {
        this.big.set("Go!");
        this.pop();
        sound.play("countdown-go");
        buzz(15);
        gsap.to(this.big, { alpha: 0, duration: 0.3, delay: 0.4 });
        gsap.to(this.hint, { alpha: 0, duration: 0.6, delay: 2.5 });
      } else if (e.type === "hit") {
        this.glow[e.p] = 1;
        sound.play("puck-hit", { volume: 0.35 + e.speed * 0.6, pitch: 0.9 + e.speed * 0.3 });
        if (e.speed > 0.15) buzz(6);
        const pk = this.sim.puck;
        if (e.speed > 0.35) juice.pulse(pk.x, pk.y, { parent: this.fx, size: 40, color: hex(P_TONE[e.p].face), width: 5 });
      } else if (e.type === "wall") {
        sound.play("puck-hit", { volume: 0.2 + e.speed * 0.3, pitch: 0.7 });
      } else if (e.type === "goal") {
        this.scoreA.text = String(e.goals[0]);
        this.scoreB.text = String(e.goals[1]);
        const say = (p: 0 | 1) => (e.scorer === p ? "Goal!" : "Conceded");
        this.big.set(say(0), say(1));
        gsap.killTweensOf(this.big);
        this.big.alpha = 1;
        this.pop();
        sound.play("goal");
        buzz(30);
        juice.shake(8);
        const y = e.scorer === 0 ? 0 : H;
        juice.burst(W / 2, y, { parent: this.fx, colors: [hex(P_TONE[e.scorer].face), 0xffd02b, 0xffffff], count: 26, speed: 420, size: 9 });
        this.trailPts = [];
        gsap.to(this.big, { alpha: 0, duration: 0.3, delay: 1.2 });
      } else if (e.type === "match") {
        const say = (p: 0 | 1) => (e.winner === -1 ? "It's a draw" : e.winner === p ? "You win" : "You lose");
        gsap.killTweensOf(this.big);
        this.big.set(say(0), say(1));
        this.big.alpha = 1;
        this.pop();
        sound.play(e.winner === 1 ? "lose" : "win");
      }
    }
  }

  private pop() {
    gsap.killTweensOf([this.big.boxA.scale, this.big.boxB.scale]);
    this.big.alpha = 1;
    for (const t of [this.big.boxA, this.big.boxB]) {
      t.scale.set(0.5);
      gsap.to(t.scale, { x: 1, y: 1, duration: 0.28, ease: "back.out(3)" });
    }
  }

  render(dt: number) {
    // send each finger's latest position once a frame
    for (const p of [0, 1] as const) {
      const t = this.pending[p];
      if (t) {
        this.ctx.send({ k: "m", p, x: Math.round(t.x), y: Math.round(t.y) });
        this.pending[p] = null;
      }
    }
    const s = this.sim;
    this.glow[0] = Math.max(0, this.glow[0] - dt * 5);
    this.glow[1] = Math.max(0, this.glow[1] - dt * 5);

    // puck trail
    const sp = Math.sqrt(s.pv.x * s.pv.x + s.pv.y * s.pv.y);
    if (s.phase === "play" && !this.ctx.reducedMotion) {
      this.trailPts.push({ x: s.puck.x, y: s.puck.y });
      if (this.trailPts.length > 8) this.trailPts.shift();
    } else this.trailPts = [];
    const tr = this.trail.clear();
    if (sp > 12) {
      this.trailPts.forEach((pt, i) => {
        tr.circle(pt.x, pt.y, PUCK * (0.4 + (i / this.trailPts.length) * 0.5)).fill({ color: 0x5b7fd8, alpha: 0.05 + (i / this.trailPts.length) * 0.12 });
      });
    }

    const g = this.pieces.clear();
    // puck
    g.ellipse(s.puck.x + 3, s.puck.y + 5, PUCK, PUCK * 0.9).fill({ color: 0x000000, alpha: 0.18 });
    g.circle(s.puck.x, s.puck.y, PUCK).fill({ color: 0x1b1d24 });
    g.circle(s.puck.x, s.puck.y, PUCK - 6).stroke({ color: 0x3a3d48, width: 3 });
    g.circle(s.puck.x - 8, s.puck.y - 9, 6).fill({ color: 0xffffff, alpha: 0.12 });
    // mallets
    for (const p of [0, 1] as const) {
      const m = s.mallets[p];
      const tone = P_TONE[p];
      if (this.glow[p] > 0) g.circle(m.x, m.y, MALLET + 10 * this.glow[p]).fill({ color: hex(tone.face), alpha: 0.25 * this.glow[p] });
      g.ellipse(m.x + 4, m.y + 7, MALLET, MALLET * 0.92).fill({ color: 0x000000, alpha: 0.2 });
      g.circle(m.x, m.y, MALLET).fill({ color: hex(tone.deep) });
      g.circle(m.x, m.y, MALLET - 7).fill({ color: hex(tone.face) });
      g.circle(m.x, m.y, MALLET * 0.42).fill({ color: hex(tone.deep) });
      g.circle(m.x, m.y, MALLET * 0.3).fill({ color: hex(tone.face) });
      g.circle(m.x - 8, m.y - 10, MALLET * 0.14).fill({ color: 0xffffff, alpha: 0.35 });
    }
  }

  destroy() {
    const st = this.ctx.app.stage;
    st.off("pointerdown", this.onDown);
    st.off("globalpointermove", this.onMove);
    st.off("pointerup", this.onUp);
    st.off("pointerupoutside", this.onUp);
    gsap.killTweensOf([this.big, this.hint, this.big.boxA.scale, this.big.boxB.scale]);
    this.bg.destroy();
    this.table.destroy({ children: true });
    this.big.root.destroy({ children: true });
    this.hint.root.destroy({ children: true });
  }
}
