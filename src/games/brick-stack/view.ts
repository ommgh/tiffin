import gsap from "gsap";
import { Container, Graphics, Text } from "pixi.js";

import { DEFAULT_CAMERA } from "@/components/bricks/geometry";

import { drawBox, makeProjector, screen, type Box, type Proj } from "../core/bricks3d";
import { hex } from "../core/juice";
import { vGrad } from "../core/paint";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { BASE, LAYER_H, type BrickStackSim, type Layer, type Piece, type StackEvent } from "./sim";

/*
  The classic stacking look: smooth slabs whose colour drifts through the rainbow as the tower climbs,
  over a sky that darkens from day to dusk to night the higher you go.
*/

function hsl(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
}

const PEDESTAL = { face: "#3b4566", deep: "#1f2740" };
/** slab colour by height: a slow walk round the colour wheel */
const toneAt = (index: number) => {
  const h = (200 + index * 9) % 360;
  return { face: hsl(h, 0.62, 0.64), deep: hsl(h, 0.55, 0.4) };
};
const toneOf = (l: Layer | Piece, y0: number) => (l.tone < 0 ? PEDESTAL : toneAt(Math.round(y0 / LAYER_H)));

/** sky colours, from day at the bottom to night high up */
const SKY: [number, number][] = [
  [0x8fd3ff, 0xe8f6ff],
  [0xffa38a, 0xffe2b8],
  [0x8a5bd6, 0xf29ac0],
  [0x2b2f7a, 0x6a4bb8],
  [0x0b1030, 0x283070],
];

type Debris = { g: Graphics; vx: number; vy: number; vr: number; life: number };

function boxOf(l: Layer | Piece, y0: number): Box {
  const t = toneOf(l, y0);
  return {
    x0: l.cx - l.w / 2,
    x1: l.cx + l.w / 2,
    z0: l.cz - l.d / 2,
    z1: l.cz + l.d / 2,
    y0,
    y1: y0 + LAYER_H,
    face: t.face,
    deep: t.deep,
  };
}

export class BrickStackView implements GameView<BrickStackSim, StackEvent> {
  private ctx!: ViewContext;
  private sim!: BrickStackSim;
  private pr!: Proj;
  private bg = new Container();
  private sky = new Graphics();
  private skyLevel = -1;
  private world = new Container();
  private behind = new Container();
  private towerG = new Graphics();
  private topG = new Graphics();
  private shadowG = new Graphics();
  private curG = new Graphics();
  private front = new Container();
  private hint!: Text;
  private debris: Debris[] = [];
  private clouds: { g: Graphics; speed: number; depth: number }[] = [];
  private settle = { off: 0 };
  private w = 0;
  private h = 0;
  private camY = 0;
  private towerDirty = true;
  private ending = false;
  private t = 0;

  mount(ctx: ViewContext, sim: BrickStackSim) {
    this.ctx = ctx;
    this.sim = sim;
    ctx.stage.addChild(this.sky, this.bg, this.world);
    this.world.addChild(this.behind, this.towerG, this.topG, this.shadowG, this.curG, this.front);
    this.hint = new Text({
      text: "Tap to drop",
      style: { fontFamily: ctx.font, fontSize: 22, fontWeight: "700", fill: 0xffffff, letterSpacing: -0.4, stroke: { color: 0x1b1d3a, width: 4 } },
    });
    this.hint.anchor.set(0.5);
    this.hint.alpha = 0.8;
    ctx.stage.addChild(this.hint);
    ctx.app.stage.on("pointerdown", this.onDown);
    ctx.sound.preload(["brick-place", "brick-perfect", "brick-trim", "tower-fall"]);
  }

  private onDown = () => this.ctx.send({ k: "tap" });

  key(k: string) {
    if (k === " " || k === "Enter" || k === "ArrowDown") this.ctx.send({ k: "tap" });
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    const S = Math.min((w * 0.52) / (BASE * 1.32), h * 0.075);
    this.pr = makeProjector({ ...DEFAULT_CAMERA, scale: S });
    this.world.x = w / 2;
    this.camY = this.targetCam();
    this.world.y = this.camY;
    this.hint.position.set(w / 2, h * 0.2);
    this.makeClouds();
    this.towerDirty = true;
    this.skyLevel = -1;
  }

  private layerScreenH() {
    return LAYER_H * this.pr.cp * this.pr.S;
  }

  private targetCam() {
    const n = this.sim.layers.length;
    return this.h * 0.56 + n * this.layerScreenH();
  }

  private makeClouds() {
    for (const c of this.clouds) c.g.destroy();
    this.clouds = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const g = new Graphics();
      const cw = 60 + Math.random() * 90;
      const ch = 16 + Math.random() * 12;
      g.ellipse(cw / 2, ch / 2, cw / 2, ch / 2).fill({ color: 0xffffff, alpha: 0.5 });
      g.ellipse(cw * 0.42, ch * 0.1, cw * 0.24, ch * 0.6).fill({ color: 0xffffff, alpha: 0.5 });
      g.x = Math.random() * this.w;
      g.y = Math.random() * this.h * 1.2 - this.h * 0.1;
      const depth = 0.15 + Math.random() * 0.35;
      g.alpha = 0.4 + depth;
      this.bg.addChild(g);
      this.clouds.push({ g, speed: 4 + Math.random() * 8, depth });
    }
  }

  onEvents(events: StackEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "place") {
        this.towerDirty = true;
        gsap.killTweensOf(this.settle);
        this.settle.off = 0.32;
        gsap.to(this.settle, { off: 0, duration: 0.22, ease: "back.out(2.5)" });
        if (this.hint.alpha > 0 && e.index >= 1) gsap.to(this.hint, { alpha: 0, duration: 0.3 });
        const y1 = e.index * LAYER_H;
        const c = screen(this.pr, e.layer.cx, y1, e.layer.cz);
        if (e.perfect) {
          sound.play("brick-perfect", { pitch: 1 + Math.min(e.combo - 1, 10) * 0.06 });
          const size = ((e.layer.w + e.layer.d) / 2) * this.pr.S * 0.62;
          juice.pulse(c.x, c.y, { parent: this.front, size, color: 0xffffff, width: 3 });
          if (e.combo >= 2) juice.float(e.grew ? `Perfect x${e.combo}, wider` : `Perfect x${e.combo}`, c.x, c.y - 30, { parent: this.front, size: 22, color: 0xffffff, stroke: 0x1b1d3a });
          else juice.float("Perfect", c.x, c.y - 30, { parent: this.front, size: 22, color: 0xffffff, stroke: 0x1b1d3a });
          const t = toneAt(e.index);
          juice.burst(c.x, c.y, { parent: this.front, colors: [0xffffff, hex(t.face)], count: 12, speed: 220, gravity: 300, size: 6 });
          buzz(12);
        } else {
          sound.play("brick-place");
          buzz(8);
        }
        if (e.cut) {
          sound.play("brick-trim", { volume: 0.8 });
          this.spawnDebris(e.cut, e.layer, false);
          const t = toneAt(e.index);
          const edge = screen(this.pr, e.cut.cx, e.cut.y + LAYER_H / 2, e.cut.cz);
          juice.burst(edge.x, edge.y, { parent: this.front, colors: [hex(t.face), hex(t.deep)], count: 8, speed: 160, size: 5 });
        }
      } else if (e.type === "miss") {
        this.ending = true;
        sound.play("tower-fall");
        juice.shake(10);
        buzz([30, 40, 60]);
        this.spawnDebris(e.piece, this.sim.layers[this.sim.layers.length - 1], true);
        this.reveal();
      }
    }
  }

  private spawnDebris(p: Piece, ref: Layer, whole: boolean) {
    const g = new Graphics();
    const b = boxOf(p, p.y);
    drawBox(g, b, this.pr);
    const c = screen(this.pr, p.cx, p.y + LAYER_H / 2, p.cz);
    g.pivot.set(c.x, c.y);
    g.position.set(c.x, c.y);
    const pd = this.pr.p(p.cx, p.y, p.cz).depth;
    const rd = this.pr.p(ref.cx, p.y, ref.cz).depth;
    (pd < rd ? this.behind : this.front).addChild(g);
    const dir = Math.sign(c.x - screen(this.pr, ref.cx, p.y, ref.cz).x) || 1;
    this.debris.push({ g, vx: dir * (whole ? 70 : 50 + Math.random() * 40), vy: -60, vr: dir * (whole ? 1.2 : 2.5), life: 2.5 });
  }

  /** On a miss, pull the camera back to show the whole tower. */
  private reveal() {
    const n = this.sim.layers.length;
    const towerH = n * this.layerScreenH() + this.pr.S * 2.5;
    const scale = Math.min(1, (this.h * 0.62) / towerH);
    if (scale >= 0.98 || this.ctx.reducedMotion) return;
    const midWorld = (n * this.layerScreenH()) / 2;
    gsap.to(this.world.scale, { x: scale, y: scale, duration: 1.1, ease: "power2.inOut", delay: 0.35 });
    gsap.to(this, { camY: this.h * 0.58 + midWorld * scale, duration: 1.1, ease: "power2.inOut", delay: 0.35 });
  }

  private drawTower() {
    const g = this.towerG;
    g.clear();
    const L = this.sim.layers;
    const from = Math.max(1, L.length - 40);
    // pedestal: the table the tower stands on
    const ped = boxOf({ cx: 0, cz: 0, w: BASE, d: BASE, tone: -1 }, -30);
    ped.y1 = (from - 1) * LAYER_H + LAYER_H;
    if (from === 1) ped.y1 = LAYER_H;
    drawBox(g, ped, this.pr);
    for (let i = from; i < L.length - 1; i++) drawBox(g, boxOf(L[i], i * LAYER_H), this.pr);
    this.towerDirty = false;
  }

  /** Repaint the sky when the tower passes into a new band (every 10 slabs, blended). */
  private paintSky() {
    const k = Math.min(SKY.length - 1.001, this.sim.score / 14);
    const level = Math.round(k * 8);
    if (level === this.skyLevel) return;
    this.skyLevel = level;
    const i = Math.floor(k);
    const f = k - i;
    const mixC = (a: number, b: number) => {
      const ch = (c: number, sh: number) => (c >> sh) & 255;
      const m = (sh: number) => Math.round(ch(a, sh) + (ch(b, sh) - ch(a, sh)) * f) << sh;
      return m(16) | m(8) | m(0);
    };
    const top = mixC(SKY[i][0], SKY[i + 1][0]);
    const bottom = mixC(SKY[i][1], SKY[i + 1][1]);
    this.sky.clear().rect(0, 0, this.w, this.h).fill(vGrad([
      [0, top],
      [1, bottom],
    ]));
    if (i >= 3) {
      // stars come out at night
      for (let s = 0; s < 40; s++) this.sky.circle((s * 97) % this.w, (s * 53) % (this.h * 0.8), 1 + (s % 3) * 0.5).fill({ color: 0xffffff, alpha: 0.3 + f * 0.4 });
    }
  }

  render(dt: number) {
    this.t += dt;
    this.paintSky();
    if (this.towerDirty) this.drawTower();
    const L = this.sim.layers;
    const n = L.length;
    // top layer (settles into place)
    const top = L[n - 1];
    this.topG.clear();
    if (n > 1) drawBox(this.topG, boxOf(top, (n - 1) * LAYER_H + this.settle.off * LAYER_H), this.pr);
    else {
      const b = boxOf(top, 0);
      b.y0 = 0;
      b.y1 = LAYER_H;
      drawBox(this.topG, b, this.pr);
    }

    // moving brick and its shadow on the tower top
    this.curG.clear();
    this.shadowG.clear();
    if (!this.sim.over) {
      const { cx, cz } = this.sim.curCenter();
      const c = this.sim.cur;
      const bob = Math.sin(this.t * 6) * 0.03;
      const piece: Piece = { cx, cz, w: c.w, d: c.d, tone: c.tone, y: n * LAYER_H };
      drawBox(this.curG, { ...boxOf(piece, n * LAYER_H + 0.12 + bob), ...toneAt(n) }, this.pr);
      // shadow where it would land
      const x0 = Math.max(cx - c.w / 2, top.cx - top.w / 2);
      const x1 = Math.min(cx + c.w / 2, top.cx + top.w / 2);
      const z0 = Math.max(cz - c.d / 2, top.cz - top.d / 2);
      const z1 = Math.min(cz + c.d / 2, top.cz + top.d / 2);
      if (x1 > x0 && z1 > z0) {
        const y = n * LAYER_H + 0.001;
        const pts = [this.pr.p(x0, y, z0).s, this.pr.p(x1, y, z0).s, this.pr.p(x1, y, z1).s, this.pr.p(x0, y, z1).s].flat();
        this.shadowG.poly(pts).fill({ color: 0x141519, alpha: 0.16 });
      }
    }

    // debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy += 1300 * dt;
      d.g.x += d.vx * dt;
      d.g.y += d.vy * dt;
      d.g.rotation += d.vr * dt;
      if (d.life < 0.5) d.g.alpha = Math.max(0, d.life * 2);
      if (d.life <= 0) {
        d.g.destroy();
        this.debris.splice(i, 1);
      }
    }

    // camera follows the top of the tower
    if (!this.ending) this.camY += (this.targetCam() - this.camY) * Math.min(1, dt * 6);
    const prev = this.world.y;
    this.world.y = this.camY;
    const dy = this.world.y - prev;
    for (const c of this.clouds) {
      c.g.x -= c.speed * dt;
      c.g.y += dy * c.depth;
      if (c.g.x < -200) c.g.x = this.w + 20;
      if (c.g.y > this.h + 40) c.g.y -= this.h + 120;
    }
    this.hint.y = this.h * 0.2 + Math.sin(this.t * 3) * 3;
  }

  destroy() {
    this.ctx.app.stage.off("pointerdown", this.onDown);
    gsap.killTweensOf(this.settle);
    gsap.killTweensOf(this.world.scale);
    gsap.killTweensOf(this);
    this.bg.destroy({ children: true });
    this.sky.destroy();
    this.world.destroy({ children: true });
    this.hint.destroy();
  }
}
