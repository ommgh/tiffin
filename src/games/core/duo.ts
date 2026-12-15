import { Container, Graphics, Text } from "pixi.js";

import { hex } from "./juice";
import { TONES } from "./bricks3d";
import type { ViewContext } from "./types";

/*
  Helpers for one-phone duo games: the phone lies flat between two players.
  Player 0 sits at the bottom edge (you, blue), player 1 at the top edge (your friend, coral).
  Everything meant for player 1 is drawn upside down so they can read it from their side.
*/

export const P_TONE = [TONES.blue, TONES.coral] as const;

export function tints(dark: boolean) {
  return dark ? [0x1d2a45, 0x3d2228] : [0xe4edff, 0xffe5e7];
}

/** Two copies of a label, one for each player, the top one turned to face player 1. */
export class TwinLabel {
  readonly root = new Container();
  readonly a: Text;
  readonly b: Text;

  constructor(ctx: ViewContext, size: number, weight: "600" | "700" = "700") {
    const style = { fontFamily: ctx.font, fontSize: size, fontWeight: weight, fill: ctx.ink, letterSpacing: -size / 30, align: "center" as const };
    this.a = new Text({ text: "", style });
    this.b = new Text({ text: "", style });
    this.a.anchor.set(0.5);
    this.b.anchor.set(0.5);
    this.b.rotation = Math.PI;
    this.root.addChild(this.a, this.b);
  }

  /** gap is the distance of each copy from the centre line */
  place(w: number, h: number, gap: number) {
    this.a.position.set(w / 2, h / 2 + gap);
    this.b.position.set(w / 2, h / 2 - gap);
  }

  set(textA: string, textB = textA) {
    this.a.text = textA;
    this.b.text = textB;
  }

  set alpha(v: number) {
    this.root.alpha = v;
  }

  get alpha() {
    return this.root.alpha;
  }
}

/** Round score as studs: filled for rounds won. */
export function drawPips(g: Graphics, x: number, y: number, won: number, total: number, tone: { face: string; deep: string }, r = 9, flip = false) {
  for (let i = 0; i < total; i++) {
    const cx = x + (flip ? -1 : 1) * i * (r * 2.6);
    const on = i < won;
    g.circle(cx, y + r * 0.25, r).fill({ color: on ? hex(tone.deep) : 0x000000, alpha: on ? 1 : 0.08 });
    g.circle(cx, y, r).fill({ color: on ? hex(tone.face) : 0x000000, alpha: on ? 1 : 0.06 });
  }
}

export const playerOf = (y: number, h: number): 0 | 1 => (y < h / 2 ? 1 : 0);
