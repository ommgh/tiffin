import { cellOf, LADDERS, SNAKES } from "./logic";

export type Pt = [number, number];

export const center = (n: number): Pt => {
  const [c, r] = cellOf(n);
  return [c + 0.5, r + 0.5];
};

/** A wavy line from head to tail, as points in board units. */
export function snakePoints(head: number, tail: number, n = 48): Pt[] {
  const [hx, hy] = center(head);
  const [tx, ty] = center(tail);
  const dx = tx - hx;
  const dy = ty - hy;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const waves = Math.max(1.5, Math.round(len / 2.2) + 0.5);
  const amp = Math.min(0.55, 0.18 + len * 0.05);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const o = Math.sin(t * Math.PI * waves) * amp * (1 - t * 0.45);
    return [hx + dx * t + nx * o, hy + dy * t + ny * o] as Pt;
  });
}

const toPath = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)},${y.toFixed(3)}`).join(" ");

const SNAKE_COLOURS = [
  ["#2e9b4f", "#1a6233", "#9be07a"],
  ["#d9572b", "#8e3012", "#ffb26b"],
  ["#7a4fd1", "#4a2a8e", "#c6a9ff"],
  ["#1f8fb3", "#11576e", "#8fe0f5"],
];
const CELL_TINTS = ["#ffe3e0", "#fff3c4", "#dcf3e1", "#dce9ff", "#f1e1ff"];

/** The numbered board with our snakes and ladders, drawn in board units (one square = 1). */
export function SnakesBoardArt({ numbers = true }: { numbers?: boolean }) {
  const cells = [];
  for (let n = 1; n <= 100; n++) {
    const [c, r] = cellOf(n);
    const tint = (c + r) % 2 === 0 ? "#fffaf0" : CELL_TINTS[(9 - r) % CELL_TINTS.length];
    cells.push(
      <g key={n}>
        <rect x={c} y={r} width={1} height={1} fill={tint} stroke="#d7c7a5" strokeWidth={0.02} />
        {numbers && (
          <text x={c + 0.08} y={r + 0.27} fontSize={0.22} fontWeight={700} fill="#8a7a5c">
            {n}
          </text>
        )}
      </g>,
    );
  }
  return (
    <g>
      {cells}
      {numbers && (
        <g>
          <rect x={cellOf(100)[0] + 0.12} y={cellOf(100)[1] + 0.3} width={0.76} height={0.5} rx={0.08} fill="#f5c211" />
          <text x={cellOf(100)[0] + 0.5} y={cellOf(100)[1] + 0.66} fontSize={0.26} fontWeight={800} fill="#5a4300" textAnchor="middle">
            WIN
          </text>
        </g>
      )}
      {Object.entries(LADDERS).map(([a, b]) => (
        <Ladder key={a} from={Number(a)} to={Number(b)} />
      ))}
      {Object.entries(SNAKES).map(([a, b], i) => (
        <Snake key={a} head={Number(a)} tail={Number(b)} colours={SNAKE_COLOURS[i % SNAKE_COLOURS.length]} />
      ))}
    </g>
  );
}

function Ladder({ from, to }: { from: number; to: number }) {
  const [ax, ay] = center(from);
  const [bx, by] = center(to);
  const len = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const w = 0.2;
  const rungs = Math.max(2, Math.floor(len / 0.42));
  return (
    <g strokeLinecap="round">
      {Array.from({ length: rungs }, (_, i) => {
        const t = (i + 0.5) / rungs;
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        return <line key={i} x1={x + nx * w} y1={y + ny * w} x2={x - nx * w} y2={y - ny * w} stroke="#c98d47" strokeWidth={0.07} />;
      })}
      {[1, -1].map((s) => (
        <g key={s}>
          <line x1={ax + nx * w * s} y1={ay + ny * w * s + 0.03} x2={bx + nx * w * s} y2={by + ny * w * s + 0.03} stroke="rgba(0,0,0,0.25)" strokeWidth={0.1} />
          <line x1={ax + nx * w * s} y1={ay + ny * w * s} x2={bx + nx * w * s} y2={by + ny * w * s} stroke="#8a5a26" strokeWidth={0.09} />
        </g>
      ))}
    </g>
  );
}

function Snake({ head, tail, colours }: { head: number; tail: number; colours: readonly string[] }) {
  const pts = snakePoints(head, tail);
  const d = toPath(pts);
  const [hx, hy] = pts[0];
  const [px, py] = pts[2];
  const ang = (Math.atan2(hy - py, hx - px) * 180) / Math.PI;
  const [body, deep, belly] = colours;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={d} fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth={0.3} transform="translate(0.03 0.05)" />
      <path d={d} fill="none" stroke={deep} strokeWidth={0.3} />
      <path d={d} fill="none" stroke={body} strokeWidth={0.22} />
      <path d={d} fill="none" stroke={belly} strokeWidth={0.07} strokeDasharray="0.12 0.16" />
      <g transform={`translate(${hx} ${hy}) rotate(${ang})`}>
        <path d="M0.2,0 l0.16,-0.05 M0.2,0 l0.16,0.05" stroke="#d62828" strokeWidth={0.035} />
        <ellipse cx={0} cy={0} rx={0.27} ry={0.21} fill={deep} />
        <ellipse cx={0} cy={0} rx={0.24} ry={0.18} fill={body} />
        <circle cx={0.07} cy={-0.09} r={0.055} fill="#ffffff" />
        <circle cx={0.07} cy={0.09} r={0.055} fill="#ffffff" />
        <circle cx={0.09} cy={-0.09} r={0.03} fill="#111111" />
        <circle cx={0.09} cy={0.09} r={0.03} fill="#111111" />
      </g>
    </g>
  );
}

