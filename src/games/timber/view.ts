import gsap from "gsap";
import { Container, Graphics, Text } from "pixi.js";

import { DEFAULT_CAMERA } from "@/components/bricks/geometry";

import { drawBox, makeProjector, screen, TONES, type Box, type Proj } from "../core/bricks3d";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { ENERGY_MAX, VISIBLE, type Side, type TimberEvent, type TimberSim } from "./sim";

const SEG_H = 1.2;
const TRUNK = 1; // half width in studs
const BRANCH_LEN = 2.8;
const PX = 2.7; // player x distance from the trunk centre
const PZ = 0.9;
const TRUNK_TONES = [TONES.yellow, { face: "#ffc24d", deep: "#dd9a2c" }];

type Tone = { face: string; deep: string };

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: Tone, studs = false): Box {
  // whole-stud grid: the trunk is 2x2 studs centred on 0, plates are one stud deep centred on z 0
  const oz = z1 - z0 < 1.5 ? 0.5 : 0;
  return { x0, x1, y0, y1, z0, z1, face: t.face, deep: t.deep, studs, studOrigin: [0, oz] };
}

export class TimberView implements GameView<TimberSim, TimberEvent> {
  private ctx!: ViewContext;
  private sim!: TimberSim;
  private pr!: Proj;
  private world = new Container();
  private groundG = new Graphics();
  private backG = new Graphics();
  private playerG = new Graphics();
  private trunkG = new Graphics();
  private frontG = new Graphics();
  private fx = new Container();
  private bar = new Graphics();
  private hint!: Container;
  private w = 0;
  private h = 0;
  private drop = { v: 0 };
  private swing = { v: 0 };
  private fall = { r: 0, y: 0 };
  private shownSide: Side = -1;
  private flying: { g: Graphics; vx: number; vy: number; vr: number; life: number }[] = [];
  private t = 0;
  private dead = false;
  private lowWarned = false;

  mount(ctx: ViewContext, sim: TimberSim) {
    this.ctx = ctx;
    this.sim = sim;
    this.world.addChild(this.groundG, this.backG, this.playerG, this.trunkG, this.frontG, this.fx);
    ctx.stage.addChild(this.world, this.bar);
    this.hint = this.makeHint();
    ctx.stage.addChild(this.hint);
    ctx.app.stage.on("pointerdown", this.onDown);
    ctx.sound.preload(["chop", "branch-hit", "lose"]);
  }

  private makeHint() {
    const c = new Container();
    const style = { fontFamily: this.ctx.font, fontSize: 20, fontWeight: "600" as const, fill: this.ctx.ink, letterSpacing: -0.3 };
    const l = new Text({ text: "Tap left", style });
    const r = new Text({ text: "Tap right", style });
    l.anchor.set(0.5);
    r.anchor.set(0.5);
    l.label = "l";
    r.label = "r";
    c.addChild(l, r);
    c.alpha = 0.85;
    return c;
  }

  private onDown = (e: { global: { x: number } }) => {
    this.ctx.send({ k: "tap", a: e.global.x < this.w / 2 ? -1 : 1 });
  };

  key(k: string) {
    if (k === "ArrowLeft" || k === "a") this.ctx.send({ k: "tap", a: -1 });
    if (k === "ArrowRight" || k === "d") this.ctx.send({ k: "tap", a: 1 });
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    const tall = (VISIBLE - 0.6) * SEG_H;
    const S = Math.min((h * 0.6) / (tall * 0.89), w / ((TRUNK + BRANCH_LEN) * 2 * 1.15));
    this.pr = makeProjector({ ...DEFAULT_CAMERA, scale: S });
    this.world.x = w / 2 + S * 0.25;
    this.world.y = h * 0.86;
    const [l, r] = this.hint.children as Text[];
    l.position.set(w * 0.22, h * 0.94);
    r.position.set(w * 0.78, h * 0.94);
  }

  onEvents(events: TimberEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "chop") {
        this.shownSide = e.side;
        sound.play("chop", { pitch: 0.94 + Math.random() * 0.12 });
        buzz(6);
        gsap.killTweensOf(this.drop);
        this.drop.v = 1;
        gsap.to(this.drop, { v: 0, duration: 0.1, ease: "power2.in" });
        gsap.killTweensOf(this.swing);
        this.swing.v = 1;
        gsap.to(this.swing, { v: 0, duration: 0.16, ease: "power2.out" });
        this.flyOff(e.side, e.branch, e.tone);
        const c = screen(this.pr, e.side * TRUNK * 0.9, SEG_H * 0.5, 0.4);
        juice.burst(c.x, c.y, { parent: this.fx, colors: [hex(TONES.yellow.face), hex(TONES.yellow.deep), 0xffffff], count: 7, speed: 200, angle: e.side < 0 ? 0 : Math.PI, spread: 1.6, size: 6 });
        if (e.score === 1 && this.hint.alpha > 0) gsap.to(this.hint, { alpha: 0, duration: 0.35 });
        if (e.score % 50 === 0) {
          const top = screen(this.pr, 0, SEG_H * 4, 0);
          juice.float(`${e.score}`, top.x, top.y, { parent: this.fx, size: 34, color: 0x141519, stroke: 0xffffff });
          sound.play("new-best", { volume: 0.6 });
        }
      } else if (e.type === "hit") {
        this.shownSide = e.side;
        this.dead = true;
        sound.play("branch-hit");
        juice.shake(12);
        buzz([40, 30, 60]);
        const c = screen(this.pr, e.side * PX, SEG_H * 1.4, PZ);
        juice.burst(c.x, c.y, { parent: this.fx, colors: [hex(TONES.blue.face), 0xffffff, hex(TONES.coral.face)], count: 14, speed: 260, size: 7 });
        gsap.to(this.fall, { r: e.side * 1.35, y: 0.15, duration: 0.5, ease: "bounce.out", delay: 0.05 });
      } else if (e.type === "timeout") {
        this.dead = true;
        sound.play("lose");
        const c = screen(this.pr, 0, SEG_H * 5, 0);
        juice.float("Out of time", c.x, c.y, { parent: this.fx, size: 28, color: 0x141519, stroke: 0xffffff });
        gsap.to(this.fall, { r: this.shownSide * 0.25, y: 0, duration: 0.4, ease: "power2.out" });
      }
    }
  }

  /** The knocked-out brick flies away from the player, plate and all. */
  private flyOff(side: Side, branch: -1 | 0 | 1, tone: number) {
    const g = new Graphics();
    const t = TRUNK_TONES[tone];
    const parts: Box[] = [];
    if (branch === -1) parts.push(box(-TRUNK - BRANCH_LEN, -TRUNK, SEG_H * 0.42, SEG_H * 0.42 + 0.4, -0.5, 0.5, TONES.blue, true));
    parts.push(box(-TRUNK, TRUNK, 0, SEG_H, -TRUNK, TRUNK, t));
    if (branch === 1) parts.push(box(TRUNK, TRUNK + BRANCH_LEN, SEG_H * 0.42, SEG_H * 0.42 + 0.4, -0.5, 0.5, TONES.blue, true));
    for (const p of parts) drawBox(g, p, this.pr);
    const c = screen(this.pr, 0, SEG_H / 2, 0);
    g.pivot.set(c.x, c.y);
    g.position.set(c.x, c.y);
    this.fx.addChild(g);
    const dir = -side;
    this.flying.push({ g, vx: dir * (520 + Math.random() * 120), vy: -260 - Math.random() * 80, vr: dir * (5 + Math.random() * 3), life: 1.2 });
  }

  render(dt: number) {
    this.t += dt;
    const pr = this.pr;
    const segs = this.sim.segments;
    const off = this.drop.v * SEG_H;

    // ground: a wide plate the trunk stands in
    const ground = this.groundG.clear();
    drawBox(ground, box(-5.2, 5.2, -0.5, 0, -2.4, 2.4, TONES.ice), pr);

    const back = this.backG.clear();
    const trunk = this.trunkG.clear();
    const front = this.frontG.clear();
    const n = Math.min(segs.length, VISIBLE + 1);
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const y0 = i * SEG_H + off;
      const t = TRUNK_TONES[s.tone];
      const top = i === n - 1;
      drawBox(trunk, box(-TRUNK, TRUNK, y0, y0 + SEG_H, -TRUNK, TRUNK, t, top), pr);
      if (s.branch === -1) drawBox(back, box(-TRUNK - BRANCH_LEN, -TRUNK, y0 + SEG_H * 0.42, y0 + SEG_H * 0.42 + 0.4, -0.5, 0.5, TONES.blue, true), pr);
      if (s.branch === 1) drawBox(front, box(TRUNK, TRUNK + BRANCH_LEN, y0 + SEG_H * 0.42, y0 + SEG_H * 0.42 + 0.4, -0.5, 0.5, TONES.blue, true), pr);
    }

    this.drawPlayer();

    // flying bricks
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.life -= dt;
      f.vy += 1500 * dt;
      f.g.x += f.vx * dt;
      f.g.y += f.vy * dt;
      f.g.rotation += f.vr * dt;
      f.g.alpha = Math.min(1, f.life * 3);
      if (f.life <= 0) {
        f.g.destroy();
        this.flying.splice(i, 1);
      }
    }

    this.drawBar();
  }

  private drawPlayer() {
    const g = this.playerG.clear();
    const side = this.shownSide;
    // the left player stands behind the trunk in this camera, the right one in front of everything
    const idx = this.world.getChildIndex(this.playerG);
    const want = side < 0 ? this.world.getChildIndex(this.backG) + 1 : this.world.getChildIndex(this.frontG);
    if (idx !== want) this.world.setChildIndex(this.playerG, Math.min(want, this.world.children.length - 1));
    const lunge = this.swing.v * 0.45;
    const bob = this.dead ? 0 : Math.abs(Math.sin(this.t * 3)) * 0.04;
    const x = side * (PX - lunge);
    const z = PZ;
    const pr = this.pr;
    const legs = box(x - 0.36, x + 0.36, 0, 0.8, z - 0.3, z + 0.3, TONES.ink);
    const body = box(x - 0.48, x + 0.48, 0.8 + bob, 1.85 + bob, z - 0.36, z + 0.36, TONES.coral);
    const head = box(x - 0.36, x + 0.36, 1.9 + bob, 2.55 + bob, z - 0.34, z + 0.34, TONES.yellow, true);
    // mallet: a handle and a head that swings toward the trunk
    const reach = 0.55 + this.swing.v * 0.5;
    const hx = x - side * (0.48 + reach);
    const handle = box(Math.min(x - side * 0.48, hx), Math.max(x - side * 0.48, hx), 1.25 + bob, 1.4 + bob, z - 0.08, z + 0.08, TONES.ink);
    const mallet = box(hx - 0.22, hx + 0.22, 1.05 + bob, 1.6 + bob, z - 0.25, z + 0.25, TONES.blue);
    // painter's order: +x is nearer the camera, so the mallet goes in front only for the left player
    const order = side < 0 ? [legs, body, head, handle, mallet] : [mallet, handle, legs, body, head];
    for (const p of order) drawBox(g, p, pr);
    const foot = screen(pr, x, 0, z);
    g.pivot.set(foot.x, foot.y);
    g.position.set(foot.x, foot.y - this.fall.y * pr.S);
    g.rotation = this.fall.r;
  }

  private drawBar() {
    const g = this.bar.clear();
    const bw = Math.min(this.w * 0.56, 260);
    const bh = 12;
    const x = (this.w - bw) / 2;
    const y = 86;
    const k = this.sim.energy / ENERGY_MAX;
    const low = k < 0.25 && this.sim.started && !this.sim.over;
    if (low && !this.lowWarned) {
      this.lowWarned = true;
      this.ctx.sound.play("countdown-tick", { volume: 0.5 });
    }
    if (!low) this.lowWarned = false;
    const pulse = low ? 0.5 + 0.5 * Math.sin(this.t * 14) : 0;
    g.roundRect(x, y, bw, bh, 4).fill({ color: this.ctx.dark ? 0x2a2c33 : 0xe7e2d8 });
    if (k > 0) g.roundRect(x, y, Math.max(8, bw * k), bh, 4).fill({ color: low ? hex(TONES.coral.face) : hex(TONES.yellow.face) });
    g.roundRect(x, y + bh - 3, Math.max(8, bw * k), 3, 2).fill({ color: low ? hex(TONES.coral.deep) : hex(TONES.yellow.deep), alpha: k > 0 ? 1 : 0 });
    if (pulse) g.roundRect(x - 3, y - 3, bw + 6, bh + 6, 6).stroke({ width: 2, color: hex(TONES.coral.face), alpha: pulse });
  }

  destroy() {
    this.ctx.app.stage.off("pointerdown", this.onDown);
    gsap.killTweensOf([this.drop, this.swing, this.fall, this.hint]);
    this.world.destroy({ children: true });
    this.bar.destroy();
    this.hint.destroy({ children: true });
  }
}
