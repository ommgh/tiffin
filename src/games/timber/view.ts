import gsap from "gsap";
import { Container, Graphics, Text } from "pixi.js";

import { buzz } from "../core/sound";
import { vGrad } from "../core/paint";
import type { GameView, ViewContext } from "../core/types";
import { ENERGY_MAX, VISIBLE, type Side, type TimberEvent, type TimberSim } from "./sim";

/*
  The classic lumberjack look: a tall tree in a sunny forest, branches with leaves, a bearded woodcutter with an axe.
  Everything is drawn in screen space from a few sizes worked out in layout().
*/

const BARK = [0x8b5a2b, 0x7c4f25];
const BARK_DARK = 0x5e3a19;
const BARK_LIGHT = 0xa8743f;
const BRANCH = 0x6b4423;
const LEAF = [0x3f9b3a, 0x2f7d32, 0x58b947];
const CHIPS = [0xc8925a, 0x8b5a2b, 0xf1d3a8];

export class TimberView implements GameView<TimberSim, TimberEvent> {
  private ctx!: ViewContext;
  private sim!: TimberSim;
  private world = new Container();
  private bgG = new Graphics();
  private clouds = new Graphics();
  private backG = new Graphics();
  private trunkG = new Graphics();
  private frontG = new Graphics();
  private player = new Container();
  private body = new Graphics();
  private axe = new Graphics();
  private fx = new Container();
  private bar = new Graphics();
  private hint!: Container;
  private w = 0;
  private h = 0;
  private cx = 0;
  private gy = 0;
  private tw = 80;
  private segH = 66;
  private bl = 140;
  private u = 1;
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
    this.player.addChild(this.body, this.axe);
    this.world.addChild(this.bgG, this.clouds, this.backG, this.trunkG, this.frontG, this.player, this.fx);
    ctx.stage.addChild(this.world, this.bar);
    this.hint = this.makeHint();
    ctx.stage.addChild(this.hint);
    ctx.app.stage.on("pointerdown", this.onDown);
    ctx.sound.preload(["chop", "branch-hit", "lose"]);
  }

  private makeHint() {
    const c = new Container();
    const style = { fontFamily: this.ctx.font, fontSize: 20, fontWeight: "700" as const, fill: 0xffffff, letterSpacing: -0.3, stroke: { color: 0x2b4a1d, width: 4 } };
    const l = new Text({ text: "Tap left", style });
    const r = new Text({ text: "Tap right", style });
    l.anchor.set(0.5);
    r.anchor.set(0.5);
    c.addChild(l, r);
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
    this.cx = w / 2;
    this.gy = h * 0.82;
    this.tw = Math.max(64, Math.min(w * 0.2, 104));
    this.segH = Math.min((this.gy - 130) / (VISIBLE - 0.3), this.tw * 1.02);
    this.bl = Math.min(w / 2 - this.tw / 2 - 4, this.tw * 1.9);
    this.u = (this.segH * 1.5) / 100;
    const [l, r] = this.hint.children as Text[];
    l.position.set(w * 0.2, h * 0.93);
    r.position.set(w * 0.8, h * 0.93);
    this.drawBackground();
  }

  private drawBackground() {
    const { w, h, gy } = this;
    const g = this.bgG.clear();
    g.rect(0, 0, w, gy).fill(vGrad([
      [0, 0x6ec1f2],
      [1, 0xd8f1ff],
    ]));
    g.circle(w * 0.82, h * 0.2, Math.min(w, h) * 0.07).fill({ color: 0xfff3b0 });
    g.circle(w * 0.82, h * 0.2, Math.min(w, h) * 0.1).fill({ color: 0xfff3b0, alpha: 0.25 });
    // far hills
    g.moveTo(0, gy * 0.72);
    for (let x = 0; x <= w; x += w / 8) g.lineTo(x, gy * 0.72 - Math.sin(x * 0.012 + 1) * 24 - 10);
    g.lineTo(w, gy).lineTo(0, gy).closePath().fill({ color: 0x9fd39a });
    // pines
    const pine = (x: number, base: number, s: number, c: number) => {
      g.rect(x - s * 0.06, base - s * 0.18, s * 0.12, s * 0.2).fill({ color: 0x5b3a1e });
      for (let i = 0; i < 3; i++) {
        const y = base - s * 0.15 - i * s * 0.26;
        const hw = s * (0.32 - i * 0.07);
        g.poly([x - hw, y, x + hw, y, x, y - s * 0.42]).fill({ color: c });
      }
    };
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.3) * (w / 8.5);
      if (Math.abs(x - this.cx) < this.tw * 0.9) continue;
      pine(x, gy * 0.88, 70 + ((i * 37) % 30), 0x5c9f55);
    }
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.1) * (w / 5.2);
      if (Math.abs(x - this.cx) < this.tw * 1.2) continue;
      pine(x, gy + 6, 96 + ((i * 53) % 34), 0x2f7a3a);
    }
    // ground
    g.rect(0, gy, w, h - gy).fill(vGrad([
      [0, 0x6fbf4a],
      [0.12, 0x5aa83c],
      [0.13, 0x8a5a33],
      [1, 0x6b4426],
    ]));
    for (let x = 6; x < w; x += 14) g.poly([x, gy + 2, x + 4, gy - 7, x + 8, gy + 2]).fill({ color: 0x5aa83c });
    // stump roots
    const { cx, tw } = this;
    g.poly([cx - tw * 0.75, gy + 6, cx - tw / 2, gy - 18, cx + tw / 2, gy - 18, cx + tw * 0.75, gy + 6]).fill({ color: BARK_DARK });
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
        gsap.to(this.swing, { v: 0, duration: 0.18, ease: "power2.out" });
        this.flyOff(e.side, e.branch, e.tone);
        juice.burst(this.cx + e.side * this.tw * 0.45, this.gy - this.segH * 0.5, { parent: this.fx, colors: CHIPS, count: 8, speed: 220, angle: e.side < 0 ? 0 : Math.PI, spread: 1.6, size: 6 });
        if (e.score === 1 && this.hint.alpha > 0) gsap.to(this.hint, { alpha: 0, duration: 0.35 });
        if (e.score % 50 === 0) {
          juice.float(`${e.score}`, this.cx, this.gy - this.segH * 4, { parent: this.fx, size: 36, color: 0xffffff, stroke: 0x2b4a1d });
          sound.play("new-best", { volume: 0.6 });
        }
      } else if (e.type === "hit") {
        this.shownSide = e.side;
        this.dead = true;
        sound.play("branch-hit");
        juice.shake(12);
        buzz([40, 30, 60]);
        juice.burst(this.playerX(e.side), this.gy - this.segH * 1.3, { parent: this.fx, colors: [...LEAF, 0xffffff], count: 16, speed: 260, size: 8 });
        gsap.to(this.fall, { r: e.side * 1.45, y: 0, duration: 0.5, ease: "bounce.out", delay: 0.05 });
      } else if (e.type === "timeout") {
        this.dead = true;
        sound.play("lose");
        juice.float("Out of time", this.cx, this.gy - this.segH * 5, { parent: this.fx, size: 30, color: 0xffffff, stroke: 0x2b4a1d });
        gsap.to(this.fall, { r: this.shownSide * 0.3, y: 0, duration: 0.4, ease: "power2.out" });
      }
    }
  }

  private playerX(side: Side) {
    return this.cx + side * (this.tw / 2 + 50 * this.u);
  }

  /** One log of the trunk, with its branch if it has one, bottom edge at y. */
  private drawLog(g: Graphics, y: number, tone: number, x0 = this.cx - this.tw / 2) {
    const { tw, segH } = this;
    const top = y - segH;
    g.rect(x0, top, tw, segH + 0.5).fill({ color: BARK[tone % 2] });
    g.rect(x0, top, tw * 0.14, segH + 0.5).fill({ color: BARK_LIGHT, alpha: 0.55 });
    g.rect(x0 + tw * 0.86, top, tw * 0.14, segH + 0.5).fill({ color: BARK_DARK, alpha: 0.6 });
    // bark grooves, offset per log so the trunk doesn't look tiled
    const off = tone % 2 ? 0.12 : 0;
    for (const k of [0.3, 0.55, 0.75]) {
      const gx = x0 + tw * (k + off * (k > 0.5 ? -1 : 1));
      g.roundRect(gx, top + segH * 0.12, Math.max(2, tw * 0.035), segH * 0.62, 2).fill({ color: BARK_DARK, alpha: 0.55 });
    }
  }

  private drawBranch(g: Graphics, y: number, side: -1 | 1, x0 = this.cx) {
    const { tw, segH, bl } = this;
    const by = y - segH * 0.55;
    const bh = segH * 0.22;
    const start = x0 + side * (tw / 2 - 2);
    const end = start + side * bl;
    g.poly([start, by - bh / 2, end, by - bh * 0.28, end, by + bh * 0.28, start, by + bh / 2]).fill({ color: BRANCH });
    g.poly([start, by - bh / 2, end, by - bh * 0.28, end, by - bh * 0.1, start, by - bh * 0.15]).fill({ color: BARK_LIGHT, alpha: 0.5 });
    // a twig and leaves at the end
    const lx = end - side * bl * 0.12;
    g.circle(lx, by - bh * 0.4, segH * 0.3).fill({ color: LEAF[1] });
    g.circle(lx + side * segH * 0.22, by - bh * 0.1, segH * 0.26).fill({ color: LEAF[0] });
    g.circle(lx - side * segH * 0.2, by - bh * 0.6, segH * 0.22).fill({ color: LEAF[2] });
    g.circle(start + side * bl * 0.55, by - bh * 0.9, segH * 0.16).fill({ color: LEAF[0] });
  }

  /** The chopped log flies off away from the player, branch and all. */
  private flyOff(side: Side, branch: -1 | 0 | 1, tone: number) {
    const g = new Graphics();
    const y = this.gy;
    this.drawLog(g, y, tone);
    if (branch !== 0) this.drawBranch(g, y, branch);
    const cy = y - this.segH / 2;
    g.pivot.set(this.cx, cy);
    g.position.set(this.cx, cy);
    this.fx.addChild(g);
    const dir = -side;
    this.flying.push({ g, vx: dir * (560 + Math.random() * 120), vy: -280 - Math.random() * 80, vr: dir * (5 + Math.random() * 3), life: 1.2 });
  }

  render(dt: number) {
    this.t += dt;
    const segs = this.sim.segments;
    const { gy, segH } = this;

    const cl = this.clouds.clear();
    for (let i = 0; i < 3; i++) {
      const x = ((this.t * (8 + i * 4) + i * 260) % (this.w + 240)) - 120;
      const y = this.h * (0.12 + i * 0.09);
      const s = 1 - i * 0.18;
      cl.circle(x, y, 22 * s).circle(x + 24 * s, y - 10 * s, 26 * s).circle(x + 52 * s, y, 20 * s).fill({ color: 0xffffff, alpha: 0.85 });
    }

    const back = this.backG.clear();
    const trunk = this.trunkG.clear();
    const front = this.frontG.clear();
    const n = Math.min(segs.length, VISIBLE + 1);
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const y = gy - (i + this.drop.v) * segH;
      this.drawLog(trunk, y, s.tone);
      if (s.branch !== 0) this.drawBranch(s.branch === this.shownSide ? front : back, y, s.branch);
    }
    // a seam line at the ground and leafy crown off the top
    trunk.rect(this.cx - this.tw / 2, gy - 1, this.tw, 2).fill({ color: BARK_DARK });

    this.drawPlayer();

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

  /** The woodcutter, drawn facing right; mirrored when standing on the right. */
  private drawPlayer() {
    const side = this.shownSide;
    const u = this.u;
    const bob = this.dead ? 0 : Math.abs(Math.sin(this.t * 3)) * 1.2;
    const g = this.body.clear();
    // boots and legs
    g.roundRect(-15, -8, 13, 8, 3).fill({ color: 0x3b2414 });
    g.roundRect(2, -8, 15, 8, 3).fill({ color: 0x3b2414 });
    g.rect(-13, -40, 11, 33).fill({ color: 0x2d4f8a });
    g.rect(2, -40, 11, 33).fill({ color: 0x2d4f8a });
    // plaid shirt
    const top = -80 - bob;
    g.roundRect(-18, top, 36, 44 + bob, 9).fill({ color: 0xd43c2f });
    for (const yy of [12, 24, 36]) g.rect(-18, top + yy, 36, 3).fill({ color: 0x8a1f16, alpha: 0.6 });
    for (const xx of [-9, 3]) g.rect(xx, top + 2, 3, 40).fill({ color: 0x8a1f16, alpha: 0.5 });
    g.rect(-18, -42, 36, 5).fill({ color: 0x3b2414 });
    // head, beard, beanie
    const hy = top - 12;
    g.circle(0, hy, 13).fill({ color: 0xf2c39b });
    g.poly([-12, hy + 1, 12, hy + 1, 9, hy + 13, 0, hy + 17, -9, hy + 13]).fill({ color: 0x7a4a25 });
    g.circle(6, hy - 2, 1.8).fill({ color: 0x1d1d1f });
    g.roundRect(-14, hy - 16, 28, 11, 5).fill({ color: 0xc9302c });
    g.rect(-14, hy - 8, 28, 4).fill({ color: 0x8a1f16 });
    g.circle(0, hy - 17, 4).fill({ color: 0xf5f5f5 });

    // arm and axe: raised behind the head at rest, swung flat into the trunk on a chop
    const a = this.axe.clear();
    const ang = -2.3 + 2.45 * this.swing.v;
    const sx = 4;
    const sy = top + 10;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const along = (d: number, n = 0) => [sx + cos * d - sin * n, sy + sin * d + cos * n] as const;
    const [hx, hy2] = along(22);
    a.moveTo(sx, sy).lineTo(hx, hy2).stroke({ color: 0xd43c2f, width: 9, cap: "round" });
    a.circle(hx, hy2, 5).fill({ color: 0xf2c39b });
    const [ex, ey] = along(62);
    a.moveTo(hx - cos * 6, hy2 - sin * 6).lineTo(ex, ey).stroke({ color: 0x8b5a2b, width: 5, cap: "round" });
    const p1 = along(48, -3);
    const p2 = along(64, -3);
    const p3 = along(68, 16);
    const p4 = along(44, 14);
    a.poly([...p1, ...p2, ...p3, ...p4]).fill({ color: 0xb9c2cc });
    a.moveTo(...p3).lineTo(...p4).stroke({ color: 0xeef2f6, width: 2.5 });

    this.player.scale.set(side < 0 ? u : -u, u);
    this.player.position.set(this.playerX(side), this.gy - this.fall.y);
    this.player.rotation = this.fall.r;
  }

  private drawBar() {
    const g = this.bar.clear();
    const bw = Math.min(this.w * 0.56, 260);
    const bh = 14;
    const x = (this.w - bw) / 2;
    const y = 86 + this.ctx.safeTop;
    const k = this.sim.energy / ENERGY_MAX;
    const low = k < 0.25 && this.sim.started && !this.sim.over;
    if (low && !this.lowWarned) {
      this.lowWarned = true;
      this.ctx.sound.play("countdown-tick", { volume: 0.5 });
    }
    if (!low) this.lowWarned = false;
    const pulse = low ? 0.5 + 0.5 * Math.sin(this.t * 14) : 0;
    g.roundRect(x - 3, y - 3, bw + 6, bh + 6, 9).fill({ color: 0x3b2414 });
    g.roundRect(x, y, bw, bh, 7).fill({ color: 0x5e3a19 });
    if (k > 0) g.roundRect(x, y, Math.max(10, bw * k), bh, 7).fill({ color: low ? 0xff4d3d : 0xffc83d });
    if (k > 0) g.roundRect(x + 3, y + 2, Math.max(4, bw * k - 6), 4, 2).fill({ color: 0xffffff, alpha: 0.35 });
    if (pulse) g.roundRect(x - 6, y - 6, bw + 12, bh + 12, 11).stroke({ width: 2.5, color: 0xff4d3d, alpha: pulse });
  }

  destroy() {
    this.ctx.app.stage.off("pointerdown", this.onDown);
    gsap.killTweensOf([this.drop, this.swing, this.fall, this.hint]);
    this.world.destroy({ children: true });
    this.bar.destroy();
    this.hint.destroy({ children: true });
  }
}
