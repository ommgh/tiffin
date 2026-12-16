import { Container, Graphics, Text } from "pixi.js";

import { hex } from "./juice";
import type { ViewContext } from "./types";

/*
  Helpers for one-phone duo games: the phone lies flat between two players.
  Player 0 sits at the bottom edge (you, blue), player 1 at the top edge (your friend, red).
  Everything meant for player 1 is drawn upside down so they can read it from their side.
*/

/** Player colours: blue for player 0, red for player 1, like most two-player table games. */
export const P_TONE = [
  { face: "#2f7cf0", deep: "#1650b0" },
  { face: "#ec3d4d", deep: "#a8202f" },
] as const;

export function tints(dark: boolean) {
  return dark ? [0x1d2a45, 0x3d2228] : [0xe4edff, 0xffe5e7];
}

/** Two copies of a label, one for each player, the top one turned to face player 1. */
export class TwinLabel {
  readonly root = new Container();
  readonly a: Text;
  readonly b: Text;
  readonly boxA = new Container();
  readonly boxB = new Container();
  private ga = new Graphics();
  private gb = new Graphics();
  private back: [number, number] | null = null;

  constructor(ctx: ViewContext, size: number, weight: "600" | "700" = "700") {
    const style = { fontFamily: ctx.font, fontSize: size, fontWeight: weight, fill: ctx.ink, letterSpacing: -size / 30, align: "center" as const };
    this.a = new Text({ text: "", style });
    this.b = new Text({ text: "", style });
    this.a.anchor.set(0.5);
    this.b.anchor.set(0.5);
    this.boxA.addChild(this.ga, this.a);
    this.boxB.addChild(this.gb, this.b);
    this.boxB.rotation = Math.PI;
    this.root.addChild(this.boxA, this.boxB);
  }

  /** Put a soft backing behind each copy, so a line drawn under the label never cuts through the words. */
  backing(a: number | null, b = a) {
    this.back = a === null || b === null ? null : [a, b];
    this.redraw();
  }

  private redraw() {
    for (const [g, t, i] of [
      [this.ga, this.a, 0],
      [this.gb, this.b, 1],
    ] as const) {
      g.clear();
      if (this.back === null || !t.text) continue;
      const px = 12;
      const py = 6;
      g.roundRect(-t.width / 2 - px, -t.height / 2 - py, t.width + px * 2, t.height + py * 2, 6).fill({ color: this.back[i] });
    }
  }

  /** gap is the distance of each copy from the centre line */
  place(w: number, h: number, gap: number) {
    this.boxA.position.set(w / 2, h / 2 + gap);
    this.boxB.position.set(w / 2, h / 2 - gap);
  }

  set(textA: string, textB = textA) {
    if (this.a.text === textA && this.b.text === textB) return;
    this.a.text = textA;
    this.b.text = textB;
    this.redraw();
  }

  set alpha(v: number) {
    this.root.alpha = v;
  }

  get alpha() {
    return this.root.alpha;
  }
}

/** Round score as dots: filled for rounds won. */
export function drawPips(g: Graphics, x: number, y: number, won: number, total: number, tone: { face: string; deep: string }, r = 9, flip = false) {
  for (let i = 0; i < total; i++) {
    const cx = x + (flip ? -1 : 1) * i * (r * 2.6);
    const on = i < won;
    g.circle(cx, y, r).fill({ color: on ? hex(tone.face) : 0x000000, alpha: on ? 1 : 0.08 });
    if (on) g.circle(cx, y, r).stroke({ color: hex(tone.deep), width: 2 });
  }
}

export const playerOf = (y: number, h: number): 0 | 1 => (y < h / 2 ? 1 : 0);
