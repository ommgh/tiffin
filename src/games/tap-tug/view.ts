import gsap from "gsap";
import { Container, Graphics, type FederatedPointerEvent } from "pixi.js";

import { drawPips, P_TONE, playerOf, TwinLabel } from "../core/duo";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import { END, type TapTugSim, type TugEvent } from "./sim";

export class TapTugView implements GameView<TapTugSim, TugEvent> {
  private ctx!: ViewContext;
  private sim!: TapTugSim;
  private bg = new Graphics();
  private rope = new Graphics();
  private fx = new Container();
  private hud = new Graphics();
  private big!: TwinLabel;
  private tapHere!: TwinLabel;
  private w = 0;
  private h = 0;
  private knot = 0;
  private knotV = 0;
  private flash = [0, 0];
  private t = 0;

  mount(ctx: ViewContext, sim: TapTugSim) {
    this.ctx = ctx;
    this.sim = sim;
    this.big = new TwinLabel(ctx, 56);
    this.tapHere = new TwinLabel(ctx, 20, "600");
    this.tapHere.set("Tap your half as fast as you can");
    this.tapHere.a.alpha = this.tapHere.b.alpha = 0.6;
    // a tug of war on a mown field: dark text on white chalk boards
    for (const l of [this.tapHere, this.big]) {
      l.a.style.fill = l.b.style.fill = 0x1f3a14;
      l.backing(0xffffff);
    }
    ctx.stage.addChild(this.bg, this.rope, this.hud, this.tapHere.root, this.fx, this.big.root);
    ctx.app.stage.on("pointerdown", this.onDown);
    ctx.sound.preload(["tug-tap", "countdown-tick", "countdown-go", "win", "lose"]);
  }

  private onDown = (e: FederatedPointerEvent) => {
    const p = playerOf(e.global.y, this.h);
    this.ctx.send({ k: "tap", p });
    if (this.sim.phase === "play") {
      const tone = P_TONE[p];
      this.ctx.juice.pulse(e.global.x, e.global.y, { parent: this.fx, size: 26, color: hex(tone.face), width: 4 });
    }
  };

  key(k: string) {
    if (k === "s" || k === "ArrowDown") this.ctx.send({ k: "tap", p: 0 });
    if (k === "k" || k === "ArrowUp") this.ctx.send({ k: "tap", p: 1 });
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.big.place(w, h, Math.min(170, h * 0.2));
    this.tapHere.place(w, h, h * 0.36);
  }

  private reach() {
    return this.h / 2 - 96;
  }

  onEvents(events: TugEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "count") {
        this.big.set(String(e.n));
        this.pop();
        sound.play("countdown-tick");
      } else if (e.type === "go") {
        this.big.set("Pull!");
        this.pop();
        sound.play("countdown-go");
        buzz(20);
        gsap.to(this.big, { alpha: 0, duration: 0.3, delay: 0.5 });
        if (e.round > 1) this.tapHere.alpha = 0;
      } else if (e.type === "pull") {
        this.flash[e.p] = 1;
        sound.play("tug-tap", { volume: 0.45, pitch: 0.9 + Math.random() * 0.25 + (e.p ? 0.08 : 0) });
        this.knotV += (e.p === 0 ? 1 : -1) * 80;
        if (e.p === 0) buzz(4);
      } else if (e.type === "round") {
        const mine = (p: 0 | 1) => (e.winner === -1 ? "Even round" : e.winner === p ? "Round won" : "Round lost");
        this.big.set(mine(0), mine(1));
        gsap.killTweensOf(this.big);
        this.big.alpha = 1;
        this.pop();
        if (e.winner !== -1) {
          const y = e.winner === 0 ? this.h - 70 : 70;
          juice.burst(this.w / 2, y, { parent: this.fx, colors: [hex(P_TONE[e.winner].face), 0xffd02b, 0xffffff], count: 22, speed: 340, size: 8 });
          juice.shake(6);
        }
      } else if (e.type === "match") {
        const say = (p: 0 | 1) => (e.winner === -1 ? "It's a draw" : e.winner === p ? "You win" : "You lose");
        this.big.set(say(0), say(1));
        this.pop();
      }
    }
  }

  private pop() {
    gsap.killTweensOf([this.big.boxA.scale, this.big.boxB.scale, this.big]);
    this.big.alpha = 1;
    for (const t of [this.big.boxA, this.big.boxB]) {
      t.scale.set(0.5);
      gsap.to(t.scale, { x: 1, y: 1, duration: 0.28, ease: "back.out(3)" });
    }
  }

  render(dt: number) {
    this.t += dt;
    const { w, h } = this;
    const s = this.sim;
    const target = (s.pos / END) * this.reach();
    // a springy knot that leans into each pull
    this.knotV += (target - this.knot) * 90 * dt;
    this.knotV *= Math.pow(0.0008, dt);
    this.knot += this.knotV * dt;
    this.flash[0] = Math.max(0, this.flash[0] - dt * 6);
    this.flash[1] = Math.max(0, this.flash[1] - dt * 6);

    const g = this.bg.clear();
    const mid = h / 2 + this.knot;
    // mown grass stripes
    g.rect(0, 0, w, h).fill({ color: 0x5fb548 });
    for (let y = 0; y < h; y += 64) g.rect(0, y, w, 32).fill({ color: 0x6cc152 });
    // each side's ground, tinted by team, shows who is winning
    g.rect(0, 0, w, mid).fill({ color: hex(P_TONE[1].face), alpha: 0.12 + 0.2 * this.flash[1] });
    g.rect(0, mid, w, h - mid).fill({ color: hex(P_TONE[0].face), alpha: 0.12 + 0.2 * this.flash[0] });
    // chalk: the centre mark and each team's line
    g.rect(0, h / 2 - 2, w, 4).fill({ color: 0xffffff, alpha: 0.45 });
    const R = this.reach();
    for (const [y, p] of [
      [h / 2 + R, 0],
      [h / 2 - R, 1],
    ] as const) {
      g.rect(0, y - 3, w, 6).fill({ color: 0xffffff, alpha: 0.9 });
      const fx = p === 0 ? 22 : w - 22;
      const dir = p === 0 ? -1 : 1;
      g.rect(fx - 1.5, y + dir * 26, 3, 26).fill({ color: 0x5b4636 });
      g.poly([fx, y + dir * 26, fx + (p === 0 ? 20 : -20), y + dir * 20, fx, y + dir * 13]).fill({ color: hex(P_TONE[p].face) });
    }

    // the rope, with a twist that slides as it moves
    const r = this.rope.clear();
    const rx = w / 2;
    r.roundRect(rx - 6, 24, 12, h - 48, 6).fill({ color: 0xc9a063 });
    const off = ((this.knot % 14) + 14) % 14;
    for (let y = 24 + off - 14; y < h - 24; y += 14) {
      const y0 = Math.max(24, y);
      const y1 = Math.min(h - 24, y + 6);
      if (y1 > y0) r.poly([rx - 6, y0, rx + 6, y0 + 4, rx + 6, Math.min(y1 + 4, h - 24), rx - 6, y1]).fill({ color: 0x9c7a44 });
    }
    // a red ribbon tied round the middle of the rope
    const k = 54;
    r.poly([rx, mid, rx - 24, mid - 16, rx - 24, mid + 16]).fill({ color: 0xd62839 });
    r.poly([rx, mid, rx + 24, mid - 16, rx + 24, mid + 16]).fill({ color: 0xd62839 });
    r.poly([rx - 3, mid, rx - 14, mid + 28, rx - 6, mid + 26]).fill({ color: 0xb01e2d });
    r.poly([rx + 3, mid, rx + 14, mid - 28, rx + 6, mid - 26]).fill({ color: 0xb01e2d });
    r.circle(rx, mid, 8).fill({ color: 0xb01e2d });

    // timer bar across the knot and round pips
    const hud = this.hud.clear();
    if (s.phase === "play") {
      const left = s.timeLeft / (60 * 15);
      const bw = w * 0.5 * left;
      hud.roundRect(w / 2 - bw / 2 - k, mid - 2, bw / 2, 4, 2).fill({ color: 0xffffff, alpha: 0.7 });
      hud.roundRect(w / 2 + k, mid - 2, bw / 2, 4, 2).fill({ color: 0xffffff, alpha: 0.7 });
    }
    drawPips(hud, 24, h / 2 + 34, s.wins[0], 2, P_TONE[0]);
    drawPips(hud, w - 24, h / 2 - 34, s.wins[1], 2, P_TONE[1], 9, true);
  }

  destroy() {
    this.ctx.app.stage.off("pointerdown", this.onDown);
    gsap.killTweensOf([this.big, this.big.boxA.scale, this.big.boxB.scale]);
    for (const o of [this.bg, this.rope, this.hud]) o.destroy();
    this.fx.destroy({ children: true });
    this.big.root.destroy({ children: true });
    this.tapHere.root.destroy({ children: true });
  }
}
