import gsap from "gsap";
import { Container, Graphics, type FederatedPointerEvent } from "pixi.js";

import { drawTopBrick } from "../block-fit/view";
import { TONES } from "../core/bricks3d";
import { drawPips, P_TONE, playerOf, tints, TwinLabel } from "../core/duo";
import { hex } from "../core/juice";
import { buzz } from "../core/sound";
import type { GameView, ViewContext } from "../core/types";
import type { DrawEvent, QuickDrawSim } from "./sim";

export class QuickDrawView implements GameView<QuickDrawSim, DrawEvent> {
  private ctx!: ViewContext;
  private sim!: QuickDrawSim;
  private bg = new Graphics();
  private overlay = new Graphics();
  private icon = new Graphics();
  private hud = new Graphics();
  private fx = new Container();
  private big!: TwinLabel;
  private small!: TwinLabel;
  private w = 0;
  private h = 0;
  private wash = { color: 0x2a62e0, a: 0 };
  private halves = [{ color: 0, a: 0 }, { color: 0, a: 0 }];
  private t = 0;

  mount(ctx: ViewContext, sim: QuickDrawSim) {
    this.ctx = ctx;
    this.sim = sim;
    this.big = new TwinLabel(ctx, 50);
    this.small = new TwinLabel(ctx, 18, "600");
    ctx.stage.addChild(this.bg, this.overlay, this.icon, this.hud, this.fx, this.big.root, this.small.root);
    ctx.app.stage.on("pointerdown", this.onDown);
    ctx.sound.preload(["signal-bell", "false-start", "win", "lose", "countdown-tick"]);
  }

  private onDown = (e: FederatedPointerEvent) => {
    this.ctx.send({ k: "tap", p: playerOf(e.global.y, this.h) });
  };

  key(k: string) {
    if (k === "s" || k === "ArrowDown") this.ctx.send({ k: "tap", p: 0 });
    if (k === "k" || k === "ArrowUp") this.ctx.send({ k: "tap", p: 1 });
  }

  layout(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.big.place(w, h, Math.min(150, h * 0.19));
    this.small.place(w, h, Math.min(150, h * 0.19) + 44);
  }

  private setText(a: string, b = a, sa = "", sb = sa) {
    this.big.set(a, b);
    this.small.set(sa, sb);
    gsap.killTweensOf([this.big.a.scale, this.big.b.scale]);
    for (const t of [this.big.a, this.big.b]) {
      t.scale.set(0.6);
      gsap.to(t.scale, { x: 1, y: 1, duration: 0.25, ease: "back.out(3)" });
    }
  }

  private inkText(white: boolean) {
    const c = white ? 0xffffff : this.ctx.ink;
    for (const t of [this.big.a, this.big.b, this.small.a, this.small.b]) t.style.fill = c;
  }

  onEvents(events: DrawEvent[]) {
    const { sound, juice } = this.ctx;
    for (const e of events) {
      if (e.type === "ready") {
        this.inkText(false);
        gsap.to(this.wash, { a: 0, duration: 0.25 });
        for (const hv of this.halves) gsap.to(hv, { a: 0, duration: 0.25 });
        this.setText(`Round ${e.round}`, `Round ${e.round}`, "Hands off. Wait for the bell.");
        sound.play("countdown-tick", { volume: 0.6 });
      } else if (e.type === "decoy") {
        this.wash.color = hex(TONES.yellow.face);
        this.wash.a = 0.9;
        gsap.to(this.wash, { a: 0, duration: 0.45, ease: "power2.in" });
        sound.play("ui-tap", { volume: 0.6, pitch: 0.8 });
      } else if (e.type === "signal") {
        gsap.killTweensOf(this.wash);
        this.wash.color = hex(TONES.action.face);
        this.wash.a = 1;
        this.inkText(true);
        this.setText("Tap!", "Tap!", "", "");
        sound.play("signal-bell");
        buzz(25);
      } else if (e.type === "early") {
        gsap.killTweensOf(this.wash);
        this.wash.a = 0;
        this.inkText(false);
        const say = (p: 0 | 1) => (p === e.p ? "Too early" : "Point to you");
        this.setText(say(0), say(1), e.p === 0 ? "You jumped the bell" : "Your friend jumped the bell", e.p === 1 ? "You jumped the bell" : "Your friend jumped the bell");
        this.flashHalf(e.p, hex(TONES.ink.face), 0.25);
        this.flashHalf(e.p === 0 ? 1 : 0, hex(P_TONE[e.p === 0 ? 1 : 0].face), 0.35);
        sound.play("false-start");
        juice.shake(8);
        buzz([40, 40, 40]);
      } else if (e.type === "hit") {
        gsap.to(this.wash, { a: 0, duration: 0.2 });
        this.inkText(false);
        const say = (p: 0 | 1) => (p === e.p ? `${e.ms} ms` : "Too slow");
        this.setText(say(0), say(1), e.p === 0 ? "Point to you" : "Point to your friend", e.p === 1 ? "Point to you" : "Point to your friend");
        this.flashHalf(e.p, hex(P_TONE[e.p].face), 0.4);
        const y = e.p === 0 ? this.h * 0.75 : this.h * 0.25;
        juice.burst(this.w / 2, y, { parent: this.fx, colors: [hex(P_TONE[e.p].face), hex(TONES.yellow.face), 0xffffff], count: 18, speed: 320, size: 7 });
        sound.play("brick-perfect", { volume: 0.8 });
      } else if (e.type === "none") {
        gsap.to(this.wash, { a: 0, duration: 0.2 });
        this.inkText(false);
        this.setText("Nobody tapped", "Nobody tapped", "No point this round");
      } else if (e.type === "match") {
        const say = (p: 0 | 1) => (e.winner === -1 ? "It's a draw" : e.winner === p ? "You win" : "You lose");
        this.big.set(say(0), say(1));
      }
    }
  }

  private flashHalf(p: 0 | 1, color: number, a: number) {
    const hv = this.halves[p];
    gsap.killTweensOf(hv);
    hv.color = color;
    hv.a = a;
    gsap.to(hv, { a: a * 0.4, duration: 0.6, ease: "power2.out" });
  }

  render(dt: number) {
    this.t += dt;
    const { w, h } = this;
    const [tb, tc] = tints(this.ctx.dark);
    const g = this.bg.clear();
    g.rect(0, 0, w, h / 2).fill({ color: tc });
    g.rect(0, h / 2, w, h / 2).fill({ color: tb });
    for (const p of [0, 1] as const) {
      const hv = this.halves[p];
      if (hv.a > 0.01) g.rect(0, p === 1 ? 0 : h / 2, w, h / 2).fill({ color: hv.color, alpha: hv.a });
    }
    g.rect(0, h / 2 - 1, w, 2).fill({ color: this.ctx.ink, alpha: 0.1 });

    const o = this.overlay.clear();
    if (this.wash.a > 0.01) o.rect(0, 0, w, h).fill({ color: this.wash.color, alpha: this.wash.a });

    // the bell: a stack of bricks in the middle that shakes while you wait and glows on the bell
    const ic = this.icon.clear();
    const s = 30;
    const waiting = this.sim.phase === "wait";
    const jit = waiting && !this.ctx.reducedMotion ? Math.sin(this.t * 40) * 1.2 : 0;
    const cx = w / 2 + jit;
    const armed = this.sim.phase === "armed";
    drawTopBrick(ic, cx - s, h / 2 - s, s, armed ? TONES.yellow : TONES.blue);
    drawTopBrick(ic, cx, h / 2 - s, s, armed ? TONES.yellow : TONES.coral);
    drawTopBrick(ic, cx - s, h / 2, s, armed ? TONES.yellow : TONES.coral);
    drawTopBrick(ic, cx, h / 2, s, armed ? TONES.yellow : TONES.blue);

    const hud = this.hud.clear();
    drawPips(hud, 24, h / 2 + 30, this.sim.points[0], 3, P_TONE[0]);
    drawPips(hud, w - 24, h / 2 - 30, this.sim.points[1], 3, P_TONE[1], 9, true);
  }

  destroy() {
    this.ctx.app.stage.off("pointerdown", this.onDown);
    gsap.killTweensOf([this.wash, ...this.halves, this.big.a.scale, this.big.b.scale]);
    for (const o of [this.bg, this.overlay, this.icon, this.hud]) o.destroy();
    this.fx.destroy({ children: true });
    this.big.root.destroy({ children: true });
    this.small.root.destroy({ children: true });
  }
}
