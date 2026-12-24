import Svg, { Defs, Ellipse, G, LinearGradient, Polygon, Rect, Stop, Text as SvgText } from "react-native-svg";

import { brickOrder, DEFAULT_CAMERA, PALETTE, pointsAttr, projectBrick, type BrickSpec, type Camera, type Projected, type Tone } from "@/components/bricks/geometry";
import { font } from "~/theme";

/* The web app's 3D bricks (src/components/bricks), drawn with react-native-svg from the same geometry. */

export type SceneBrick = BrickSpec & { imprint?: string };

const TONES: Tone[] = ["yellow", "coral", "blue", "ice", "action"];

function bounds(ps: Projected[], pad: number): [number, number, number, number] {
  const minX = Math.min(...ps.map((p) => p.minX)) - pad;
  const minY = Math.min(...ps.map((p) => p.minY)) - pad;
  return [minX, minY, Math.max(...ps.map((p) => p.maxX)) + pad - minX, Math.max(...ps.map((p) => p.maxY)) + pad - minY];
}

/** Bricks scaled to fit width x height. Decorative unless title is set. */
export function BrickScene({
  bricks,
  width,
  height,
  camera,
  pad = 10,
  shadow = true,
  imprintSize = 34,
  title,
}: {
  bricks: SceneBrick[];
  width: number;
  height: number;
  camera?: Partial<Camera>;
  pad?: number;
  shadow?: boolean;
  imprintSize?: number;
  title?: string;
}) {
  const cam = { ...DEFAULT_CAMERA, ...camera };
  const ordered = [...bricks].sort((a, b) => brickOrder(a, cam) - brickOrder(b, cam));
  const projected = ordered.map((b) => projectBrick(b, cam));
  const edge = cam.scale * 0.06;
  const vb = bounds(projected, pad + edge);
  const ground = projected.filter((_, i) => (ordered[i].y ?? 0) === 0);
  const sh = ground.length ? bounds(ground, 0) : null;
  return (
    <Svg width={width} height={height} viewBox={vb.map((n) => n.toFixed(1)).join(" ")} accessible={!!title} accessibilityLabel={title}>
      <Defs>
        {TONES.map((t) => (
          <LinearGradient key={t} id={`stud-${t}`} x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor={PALETTE[t].face} />
            <Stop offset="0.45" stopColor={PALETTE[t].face} />
            <Stop offset="1" stopColor={PALETTE[t].deep} />
          </LinearGradient>
        ))}
      </Defs>
      {shadow && sh && (
        <G opacity={0.16}>
          <Ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - cam.scale * 0.05} rx={sh[2] * 0.52} ry={cam.scale * 0.3} fill="#141519" opacity={0.35} />
          <Ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - cam.scale * 0.08} rx={sh[2] * 0.44} ry={cam.scale * 0.18} fill="#141519" opacity={0.5} />
        </G>
      )}
      {projected.map((p, i) => {
        const b = ordered[i];
        const stud = `url(#stud-${b.tone})`;
        return (
          <G key={i}>
            {p.shapes.map((s, j) =>
              s.kind === "poly" ? (
                <G key={j}>
                  <Polygon points={pointsAttr(s.points)} fill={s.fill} stroke={s.fill} strokeWidth={edge} strokeLinejoin="round" />
                  {s.top && <Polygon points={pointsAttr(s.points)} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={Math.max(1, edge * 0.45)} strokeLinejoin="round" />}
                </G>
              ) : (
                <G key={j}>
                  <Ellipse cx={s.cx} cy={s.base} rx={s.rx} ry={s.ry} fill={stud} />
                  <Rect x={s.cx - s.rx} y={s.top} width={s.rx * 2} height={s.base - s.top} fill={stud} />
                  <Ellipse cx={s.cx} cy={s.top} rx={s.rx} ry={s.ry} fill={s.cap} />
                </G>
              ),
            )}
            {b.imprint && p.face && (
              <G transform={`matrix(${p.face.matrix.map((n) => n.toFixed(4)).join(" ")})`}>
                <SvgText x={p.face.width / 2} y={p.face.height * 0.56 + imprintSize * 0.36} textAnchor="middle" fontFamily={font.heading} fontSize={imprintSize} fill={PALETTE[p.face.tone].ink}>
                  {b.imprint}
                </SvgText>
              </G>
            )}
          </G>
        );
      })}
    </Svg>
  );
}
