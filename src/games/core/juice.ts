import gsap from "gsap";
import { Container, Sprite, Text, Texture, Graphics } from "pixi.js";

/*
  Game feel helpers shared by every view: brick-bit particles, screen shake, floating text and pulses.
  These are visual only. They may use Math.random because they never touch the sim.
*/

type Particle = {
  s: Sprite;
  vx: number;
  vy: number;
  vr: number;
  g: number;
  life: number;
  max: number;
  shrink: boolean;
};

export type BurstOpts = {
  colors: number[];
  count?: number;
  speed?: number;
  /** direction in radians, with spread around it; default is all round */
  angle?: number;
  spread?: number;
  gravity?: number;
  size?: number;
  life?: number;
  parent?: Container;
  shrink?: boolean;
};

export class Juice {
  readonly layer = new Container();
  private parts: Particle[] = [];
  private shakeAmp = 0;
  private target: Container | null = null;
  reduced = false;
  font: string[] = ["sans-serif"];

  attach(root: Container) {
    this.target = root;
  }

  burst(x: number, y: number, o: BurstOpts) {
    const count = Math.round((o.count ?? 14) * (this.reduced ? 0.4 : 1));
    const parent = o.parent ?? this.layer;
    for (let i = 0; i < count; i++) {
      const s = new Sprite(Texture.WHITE);
      const size = (o.size ?? 8) * (0.6 + Math.random() * 0.8);
      s.width = size;
      s.height = size * (0.7 + Math.random() * 0.5);
      s.anchor.set(0.5);
      s.tint = o.colors[i % o.colors.length];
      s.position.set(x, y);
      s.rotation = Math.random() * Math.PI;
      parent.addChild(s);
      const a = o.angle !== undefined ? o.angle + (Math.random() - 0.5) * (o.spread ?? Math.PI) : Math.random() * Math.PI * 2;
      const sp = (o.speed ?? 260) * (0.45 + Math.random() * 0.75);
      const life = (o.life ?? 0.8) * (0.7 + Math.random() * 0.6);
      this.parts.push({
        s,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vr: (Math.random() - 0.5) * 12,
        g: o.gravity ?? 900,
        life,
        max: life,
        shrink: o.shrink ?? true,
      });
    }
  }

  /** Text that pops up and floats away. */
  float(text: string, x: number, y: number, o: { color?: number; size?: number; rise?: number; parent?: Container; stroke?: number } = {}) {
    const t = new Text({
      text,
      style: {
        fontFamily: this.font,
        fontSize: o.size ?? 28,
        fontWeight: "700",
        fill: o.color ?? 0x141519,
        letterSpacing: -0.5,
        stroke: o.stroke !== undefined ? { color: o.stroke, width: Math.max(3, (o.size ?? 28) / 6), join: "round" } : undefined,
      },
    });
    t.anchor.set(0.5);
    t.position.set(x, y);
    t.scale.set(0.4);
    (o.parent ?? this.layer).addChild(t);
    const rise = o.rise ?? 70;
    const tl = gsap.timeline({ onComplete: () => t.destroy() });
    tl.to(t.scale, { x: 1, y: 1, duration: 0.22, ease: "back.out(3)" });
    tl.to(t, { y: y - rise, duration: 0.9, ease: "power2.out" }, 0);
    tl.to(t, { alpha: 0, duration: 0.3 }, 0.65);
    return t;
  }

  /** A square outline that grows and fades, for a perfect hit. */
  pulse(x: number, y: number, o: { color?: number; size?: number; parent?: Container; width?: number } = {}) {
    const g = new Graphics();
    const r = o.size ?? 40;
    g.roundRect(-r, -r, r * 2, r * 2, 6).stroke({ width: o.width ?? 4, color: o.color ?? 0xffffff });
    g.position.set(x, y);
    (o.parent ?? this.layer).addChild(g);
    gsap.fromTo(g.scale, { x: 0.6, y: 0.6 }, { x: 1.6, y: 1.6, duration: 0.45, ease: "power2.out" });
    gsap.to(g, { alpha: 0, duration: 0.45, ease: "power1.in", onComplete: () => g.destroy() });
  }

  shake(amount: number) {
    if (this.reduced) amount *= 0.25;
    this.shakeAmp = Math.max(this.shakeAmp, amount);
  }

  update(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0 || p.s.destroyed) {
        if (!p.s.destroyed) p.s.destroy();
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.vr * dt;
      const k = p.life / p.max;
      p.s.alpha = Math.min(1, k * 2);
      if (p.shrink) p.s.scale.set(p.s.scale.x * (0.985 + 0.015 * k), p.s.scale.y * (0.985 + 0.015 * k));
    }
    if (this.target) {
      if (this.shakeAmp > 0.2) {
        this.target.x = (Math.random() - 0.5) * 2 * this.shakeAmp;
        this.target.y = (Math.random() - 0.5) * 2 * this.shakeAmp;
        this.shakeAmp *= Math.pow(0.0015, dt);
      } else {
        this.shakeAmp = 0;
        this.target.x = 0;
        this.target.y = 0;
      }
    }
  }

  clear() {
    for (const p of this.parts) if (!p.s.destroyed) p.s.destroy();
    this.parts = [];
    gsap.killTweensOf(this.layer.children);
    this.layer.removeChildren().forEach((c) => c.destroy({ children: true }));
  }

  destroy() {
    this.clear();
    this.layer.destroy({ children: true });
  }
}

/** Hex string to a Pixi colour number. */
export const hex = (s: string) => parseInt(s.replace("#", ""), 16);
