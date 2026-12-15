/*
  A tiny 2.5D brick renderer. No WebGL, no images: bricks are boxes with stud cylinders,
  projected orthographically and drawn as SVG polygons in painter's order.

  The camera matches the brand reference's Brick Studio: yaw -24°, pitch ~27°
  (its front-face matrix was matrix(0.9135, 0.1842, 0, 0.8916, ...), i.e. cos 24°, sin 24°·sin 27°, cos 27°).

  Units: one stud pitch = 1. A brick is 1.2 tall, a plate 0.4. Studs: radius 0.3, height 0.18.
*/

export type Tone = "yellow" | "coral" | "blue" | "ice" | "action";

export const PALETTE: Record<Tone, { face: string; deep: string; ink: string }> = {
  yellow: { face: "#ffd16b", deep: "#e9a93a", ink: "#141519" },
  coral: { face: "#ff6b77", deep: "#e04a5a", ink: "#141519" },
  blue: { face: "#5b97ff", deep: "#2a62e0", ink: "#141519" },
  ice: { face: "#eef1f6", deep: "#c3cad6", ink: "#141519" },
  action: { face: "#2a62e0", deep: "#1c4cbc", ink: "#ffffff" },
};

export const BRICK_H = 1.2;
const STUD_R = 0.3;
const STUD_H = 0.18;

export type Camera = { yaw: number; pitch: number; scale: number };
export const DEFAULT_CAMERA: Camera = { yaw: -24, pitch: 27, scale: 40 };

export type BrickSpec = {
  /** studs along x */
  w: number;
  /** studs along z */
  d: number;
  tone: Tone;
  /** world position of the brick's bottom centre, in stud units */
  x?: number;
  y?: number;
  z?: number;
  /** height, defaults to a full brick */
  h?: number;
  studs?: boolean;
};

type V2 = [number, number];

export type Shape =
  | { kind: "poly"; points: V2[]; fill: string; depth: number; edge?: boolean; top?: boolean }
  | { kind: "stud"; cx: number; top: number; base: number; rx: number; ry: number; light: string; dark: string; cap: string; depth: number };

export type Projected = {
  shapes: Shape[];
  /** screen-space bounds */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** affine matrix that maps a (W x H) box onto the most front-facing side, for imprints */
  face?: { matrix: [number, number, number, number, number, number]; width: number; height: number; tone: Tone };
};

/* ---------- colour ---------- */

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/* ---------- projection ---------- */

const rad = (deg: number) => (deg * Math.PI) / 180;

export function projector(cam: Camera) {
  const cy = Math.cos(rad(cam.yaw));
  const sy = Math.sin(rad(cam.yaw));
  const cp = Math.cos(rad(cam.pitch));
  const sp = Math.sin(rad(cam.pitch));
  const S = cam.scale;
  return {
    /** world -> screen (x right, y down) and depth (bigger = nearer the camera) */
    p(x: number, y: number, z: number): { s: V2; depth: number } {
      const xr = x * cy + z * sy;
      const zr = -x * sy + z * cy;
      return { s: [xr * S, (-y * cp + zr * sp) * S], depth: zr * cp + y * sp };
    },
    /** rotated normal (only yaw matters for vertical faces) */
    n(nx: number, nz: number): { x: number; z: number } {
      return { x: nx * cy + nz * sy, z: -nx * sy + nz * cy };
    },
    cp,
    sp,
    S,
  };
}

/** Project one brick into shapes. */
export function projectBrick(b: BrickSpec, cam: Camera): Projected {
  const pr = projector(cam);
  const { face, deep } = PALETTE[b.tone];
  const h = b.h ?? BRICK_H;
  const ox = b.x ?? 0;
  const oy = b.y ?? 0;
  const oz = b.z ?? 0;
  const x0 = ox - b.w / 2;
  const x1 = ox + b.w / 2;
  const z0 = oz - b.d / 2;
  const z1 = oz + b.d / 2;
  const y0 = oy;
  const y1 = oy + h;

  const shapes: Shape[] = [];
  const pts: V2[] = [];
  const P = (x: number, y: number, z: number) => {
    const r = pr.p(x, y, z);
    pts.push(r.s);
    return r;
  };

  // side faces
  const sides: { n: [number, number]; c: [number, number][] }[] = [
    { n: [0, 1], c: [[x0, z1], [x1, z1]] },
    { n: [0, -1], c: [[x1, z0], [x0, z0]] },
    { n: [1, 0], c: [[x1, z1], [x1, z0]] },
    { n: [-1, 0], c: [[x0, z0], [x0, z1]] },
  ];
  let best: { score: number; tl: V2; tr: V2; bl: V2; len: number } | undefined;
  for (const sd of sides) {
    const n = pr.n(sd.n[0], sd.n[1]);
    if (n.z <= 0.001) continue;
    // light from the front-left
    const lit = n.x * -0.55 + n.z * 0.83;
    const fill = mix(face, deep, Math.min(1, Math.max(0, 0.88 - 0.8 * lit)));
    const [a, c] = sd.c;
    const A0 = P(a[0], y0, a[1]);
    const C0 = P(c[0], y0, c[1]);
    const C1 = P(c[0], y1, c[1]);
    const A1 = P(a[0], y1, a[1]);
    shapes.push({
      kind: "poly",
      points: [A0.s, C0.s, C1.s, A1.s],
      fill,
      depth: (A0.depth + C0.depth) / 2 - 1000,
      edge: true,
    });
    const len = Math.hypot(a[0] - c[0], a[1] - c[1]);
    if (!best || n.z * len > best.score) {
      const [l, r] = A1.s[0] <= C1.s[0] ? [A1, C1] : [C1, A1];
      const bl = l === A1 ? A0 : C0;
      best = { score: n.z * len, tl: l.s, tr: r.s, bl: bl.s, len };
    }
  }

  // top face
  const top = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
  shapes.push({ kind: "poly", points: top.map((t) => t.s), fill: mix(face, "#ffffff", 0.16), depth: -500, edge: true, top: true });

  // studs
  if (b.studs !== false) {
    const studs: Shape[] = [];
    for (let i = 0; i < b.w; i++) {
      for (let j = 0; j < b.d; j++) {
        const sx = x0 + i + 0.5;
        const sz = z0 + j + 0.5;
        const base = P(sx, y1, sz);
        const cap = P(sx, y1 + STUD_H, sz);
        P(sx - STUD_R, y1 + STUD_H, sz);
        P(sx + STUD_R, y1 + STUD_H, sz);
        studs.push({
          kind: "stud",
          cx: base.s[0],
          top: cap.s[1],
          base: base.s[1],
          rx: STUD_R * pr.S,
          ry: STUD_R * pr.S * pr.sp,
          light: mix(face, "#ffffff", 0.05),
          dark: mix(face, deep, 0.7),
          cap: mix(face, "#ffffff", 0.28),
          depth: base.depth,
        });
      }
    }
    studs.sort((a, b2) => a.depth - b2.depth);
    shapes.push(...studs);
  }

  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const out: Projected = {
    shapes,
    minX: Math.min(...xs),
    minY: Math.min(...ys) - STUD_R * pr.S * pr.sp,
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
  if (best) {
    const W = best.len * 100;
    const H = h * 100;
    out.face = {
      width: W,
      height: H,
      tone: b.tone,
      matrix: [
        (best.tr[0] - best.tl[0]) / W,
        (best.tr[1] - best.tl[1]) / W,
        (best.bl[0] - best.tl[0]) / H,
        (best.bl[1] - best.tl[1]) / H,
        best.tl[0],
        best.tl[1],
      ],
    };
  }
  return out;
}

/** Depth of a brick's footprint centre, for ordering several bricks. */
export function brickOrder(b: BrickSpec, cam: Camera) {
  const pr = projector(cam);
  return (b.y ?? 0) * 1000 + pr.p(b.x ?? 0, 0, b.z ?? 0).depth;
}

export const pointsAttr = (pts: V2[]) => pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ");
