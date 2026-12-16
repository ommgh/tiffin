import { cn } from "@/lib/utils";

import {
  DEFAULT_CAMERA,
  PALETTE,
  brickOrder,
  pointsAttr,
  projectBrick,
  type BrickSpec,
  type Camera,
  type Projected,
  type Tone,
} from "./geometry";

export type SceneBrick = BrickSpec & { key?: string | number; className?: string; imprint?: string };

type Props = {
  bricks: SceneBrick[];
  camera?: Partial<Camera>;
  /** fixed viewBox [minX, minY, width, height]; otherwise fit to the bricks */
  viewBox?: [number, number, number, number];
  pad?: number;
  shadow?: boolean;
  className?: string;
  title?: string;
  imprintSize?: number;
};

const TONES: Tone[] = ["yellow", "coral", "blue", "ice", "action"];

/** Shared stud gradients (horizontal light-to-dark) for every tone. */
export function StudDefs() {
  return (
    <defs>
      {TONES.map((t) => (
        <linearGradient key={t} id={`tf-stud-${t}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={PALETTE[t].face} />
          <stop offset="0.45" stopColor={PALETTE[t].face} />
          <stop offset="1" stopColor={PALETTE[t].deep} />
        </linearGradient>
      ))}
    </defs>
  );
}

export function BrickShapes({ p, tone, edge }: { p: Projected; tone: Tone; edge: number }) {
  return (
    <>
      {p.shapes.map((s, i) =>
        s.kind === "poly" ? (
          <g key={i}>
            <polygon points={pointsAttr(s.points)} fill={s.fill} stroke={s.fill} strokeWidth={edge} strokeLinejoin="round" />
            {s.top && (
              <polygon
                points={pointsAttr(s.points)}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.5}
                strokeWidth={Math.max(1, edge * 0.45)}
                strokeLinejoin="round"
              />
            )}
          </g>
        ) : (
          <g key={i}>
            <ellipse cx={s.cx} cy={s.base} rx={s.rx} ry={s.ry} fill={`url(#tf-stud-${tone})`} />
            <rect x={s.cx - s.rx} y={s.top} width={s.rx * 2} height={s.base - s.top} fill={`url(#tf-stud-${tone})`} />
            <ellipse cx={s.cx} cy={s.top} rx={s.rx} ry={s.ry} fill={s.cap} />
          </g>
        ),
      )}
    </>
  );
}

export function Imprint({ p, text, size = 34 }: { p: Projected; text: string; size?: number }) {
  if (!p.face || !text) return null;
  const { matrix, width, height, tone } = p.face;
  return (
    <g transform={`matrix(${matrix.map((n) => n.toFixed(4)).join(" ")})`} aria-hidden>
      <text
        x={width / 2}
        y={height * 0.56}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={PALETTE[tone].ink}
        // imprints are brand type: Bungee, one weight
        style={{ font: `400 ${size}px var(--font-heading)`, letterSpacing: "0.01em" }}
      >
        {text}
      </text>
    </g>
  );
}

export function sceneBounds(projected: Projected[], pad: number): [number, number, number, number] {
  const minX = Math.min(...projected.map((p) => p.minX)) - pad;
  const minY = Math.min(...projected.map((p) => p.minY)) - pad;
  const maxX = Math.max(...projected.map((p) => p.maxX)) + pad;
  const maxY = Math.max(...projected.map((p) => p.maxY)) + pad;
  return [minX, minY, maxX - minX, maxY - minY];
}

/** Bricks drawn as flat SVG. Pure and deterministic, so it renders on the server with no client JS. */
export function BrickScene({ bricks, camera, viewBox, pad = 10, shadow = true, className, title, imprintSize }: Props) {
  const cam = { ...DEFAULT_CAMERA, ...camera };
  const ordered = [...bricks].sort((a, b) => brickOrder(a, cam) - brickOrder(b, cam));
  const projected = ordered.map((b) => projectBrick(b, cam));
  const edge = cam.scale * 0.06;
  const vb = viewBox ?? sceneBounds(projected, pad + edge);

  // soft contact shadow under the lowest bricks
  const ground = projected.filter((_, i) => (ordered[i].y ?? 0) === 0);
  const sh = ground.length ? sceneBounds(ground, 0) : undefined;

  return (
    <svg
      viewBox={vb.map((n) => n.toFixed(1)).join(" ")}
      className={cn("block overflow-visible", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <StudDefs />
      {shadow && sh && (
        <g opacity={0.16} fill="#141519">
          <ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - cam.scale * 0.05} rx={sh[2] * 0.52} ry={cam.scale * 0.3} opacity={0.35} />
          <ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - cam.scale * 0.08} rx={sh[2] * 0.44} ry={cam.scale * 0.18} opacity={0.5} />
        </g>
      )}
      {projected.map((p, i) => {
        const b = ordered[i];
        return (
          <g key={b.key ?? i} className={b.className}>
            <BrickShapes p={p} tone={b.tone} edge={edge} />
            {b.imprint && <Imprint p={p} text={b.imprint} size={imprintSize} />}
          </g>
        );
      })}
    </svg>
  );
}

/** One brick, the common case. */
export function Brick3D({
  w = 2,
  d = 2,
  tone,
  yaw,
  scale = 40,
  className,
  title,
}: {
  w?: number;
  d?: number;
  tone: Tone;
  yaw?: number;
  scale?: number;
  className?: string;
  title?: string;
}) {
  return (
    <BrickScene
      bricks={[{ w, d, tone }]}
      camera={{ yaw: yaw ?? DEFAULT_CAMERA.yaw, scale }}
      shadow={false}
      pad={2}
      className={className}
      title={title}
    />
  );
}
