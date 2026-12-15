import type { Graphics } from "pixi.js";

import { mix, projector, type Camera } from "@/components/bricks/geometry";

import { hex } from "./juice";

/*
  Draw a brick (any axis-aligned box with optional studs) into a Pixi Graphics, using the same
  orthographic camera and lighting as the landing page's SVG bricks. Units are studs; one brick is 1.2 tall.
*/

export type Box = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  face: string;
  deep: string;
  /** draw studs on the top face at whole-stud positions that fit inside it */
  studs?: boolean;
  /** stud grid origin, so cut bricks keep their studs where they were */
  studOrigin?: [number, number];
  alpha?: number;
};

const STUD_R = 0.3;
const STUD_H = 0.18;

export type Proj = ReturnType<typeof projector>;

export function makeProjector(cam: Camera) {
  return projector(cam);
}

const SIDES: { n: [number, number]; pick: (b: Box) => [[number, number], [number, number]] }[] = [
  { n: [0, 1], pick: (b) => [[b.x0, b.z1], [b.x1, b.z1]] },
  { n: [0, -1], pick: (b) => [[b.x1, b.z0], [b.x0, b.z0]] },
  { n: [1, 0], pick: (b) => [[b.x1, b.z1], [b.x1, b.z0]] },
  { n: [-1, 0], pick: (b) => [[b.x0, b.z0], [b.x0, b.z1]] },
];

/** Draw one box. Faces are drawn back to front for a single convex box, so order inside is safe. */
export function drawBox(g: Graphics, b: Box, pr: Proj) {
  const alpha = b.alpha ?? 1;
  const P = (x: number, y: number, z: number) => pr.p(x, y, z).s;
  for (const sd of SIDES) {
    const n = pr.n(sd.n[0], sd.n[1]);
    if (n.z <= 0.001) continue;
    const lit = n.x * -0.55 + n.z * 0.83;
    const fill = hex(mix(b.face, b.deep, Math.min(1, Math.max(0, 0.88 - 0.8 * lit))));
    const [a, c] = sd.pick(b);
    const pts = [P(a[0], b.y0, a[1]), P(c[0], b.y0, c[1]), P(c[0], b.y1, c[1]), P(a[0], b.y1, a[1])].flat();
    g.poly(pts).fill({ color: fill, alpha }).stroke({ width: 1, color: fill, alpha, join: "round" });
  }
  const topCol = hex(mix(b.face, "#ffffff", 0.16));
  const top = [P(b.x0, b.y1, b.z0), P(b.x1, b.y1, b.z0), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)].flat();
  g.poly(top).fill({ color: topCol, alpha }).stroke({ width: 1, color: topCol, alpha, join: "round" });
  g.poly(top).stroke({ width: Math.max(1, pr.S * 0.035), color: 0xffffff, alpha: 0.5 * alpha, join: "round" });

  if (b.studs) {
    const [ox, oz] = b.studOrigin ?? [b.x0, b.z0];
    const studs: { x: number; z: number; d: number }[] = [];
    const i0 = Math.ceil(b.x0 - ox - 0.5 + STUD_R + 0.02);
    const i1 = Math.floor(b.x1 - ox - 0.5 - STUD_R - 0.02);
    const j0 = Math.ceil(b.z0 - oz - 0.5 + STUD_R + 0.02);
    const j1 = Math.floor(b.z1 - oz - 0.5 - STUD_R - 0.02);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const x = ox + i + 0.5;
        const z = oz + j + 0.5;
        studs.push({ x, z, d: pr.p(x, b.y1, z).depth });
      }
    studs.sort((s1, s2) => s1.d - s2.d);
    for (const s of studs) drawStud(g, s.x, b.y1, s.z, b.face, b.deep, pr, alpha);
  }
}

export function drawStud(g: Graphics, x: number, y: number, z: number, face: string, deep: string, pr: Proj, alpha = 1) {
  const base = pr.p(x, y, z).s;
  const cap = pr.p(x, y + STUD_H, z).s;
  const rx = STUD_R * pr.S;
  const ry = STUD_R * pr.S * pr.sp;
  const light = hex(mix(face, "#ffffff", 0.05));
  const dark = hex(mix(face, deep, 0.7));
  const capCol = hex(mix(face, "#ffffff", 0.28));
  g.ellipse(base[0], base[1], rx, ry).fill({ color: dark, alpha });
  g.rect(base[0] - rx, cap[1], rx * 2, base[1] - cap[1]).fill({ color: light, alpha });
  g.rect(base[0] + rx * 0.15, cap[1], rx * 0.85, base[1] - cap[1]).fill({ color: dark, alpha });
  g.ellipse(base[0], cap[1], rx, ry).fill({ color: capCol, alpha });
}

/** Screen-space point for a world point. */
export function screen(pr: Proj, x: number, y: number, z: number) {
  const s = pr.p(x, y, z).s;
  return { x: s[0], y: s[1] };
}

export const TONES = {
  blue: { face: "#5b97ff", deep: "#2a62e0" },
  yellow: { face: "#ffd16b", deep: "#e9a93a" },
  coral: { face: "#ff6b77", deep: "#e04a5a" },
  ice: { face: "#eef1f6", deep: "#c3cad6" },
  action: { face: "#2a62e0", deep: "#1c4cbc" },
  ink: { face: "#3a3c44", deep: "#141519" },
} as const;
export type ToneName = keyof typeof TONES;
