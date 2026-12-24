import type { ReactNode } from "react";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop, Text } from "react-native-svg";

import { SEATS } from "@/games/board/colors";
import { QUAD, YARD_SPOTS } from "@/games/ludo/art";
import { HOME_COL, SAFE, START, TRACK } from "@/games/ludo/logic";
import { center, snakePoints } from "@/games/snakes-ladders/art";
import { cellOf, LADDERS, SNAKES } from "@/games/snakes-ladders/logic";

/*
  Cover art for each game: the native twin of the web app's src/components/play/game-art.tsx, on the
  same 200 x 120 canvas. Every shape here is a native view, so repeated shapes of one colour are
  merged into a single path, built once when the file loads. Keep the two files looking the same.

  Gradient and clip ids are named per game. They only have to be unique inside one Svg.
*/

type Pt = readonly [number, number];
type Art = { colors: [string, string]; draw: () => ReactNode };

/* ---------- path builders ---------- */

const f = (n: number) => String(Math.round(n * 1000) / 1000);

/** Rounded rectangles of one size, as one path. */
function tiles(at: readonly Pt[], w: number, h: number, r = 0): string {
  const a = (dx: number, dy: number) => (r ? `a${r},${r} 0 0 1 ${f(dx)},${f(dy)}` : "");
  return at
    .map(([x, y]) => `M${f(x + r)},${f(y)}h${f(w - 2 * r)}${a(r, r)}v${f(h - 2 * r)}${a(-r, r)}h${f(2 * r - w)}${a(-r, -r)}v${f(2 * r - h)}${a(r, -r)}z`)
    .join("");
}

/** Circles of one size, as one path. */
const dots = (at: readonly Pt[], r: number) => at.map(([x, y]) => `M${f(x - r)},${f(y)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0z`).join("");

const line = (ax: number, ay: number, bx: number, by: number) => `M${f(ax)},${f(ay)}L${f(bx)},${f(by)}`;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Sky({ id, stops }: { id: string; stops: [number, string][] }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([at, color]) => (
            <Stop key={at} offset={at} stopColor={color} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="200" height="120" fill={`url(#${id})`} />
    </>
  );
}

/* ---------- block games ---------- */

const BLOCK_COLOURS = ["#ff5a5f", "#ffb400", "#00c2a8", "#3d9bff", "#a66cff", "#ff7ac6"];

function blockBoard(rows: string[]) {
  const empty: Pt[] = [];
  const full: Pt[] = [];
  const byColour = BLOCK_COLOURS.map(() => [] as Pt[]);
  rows.forEach((row, r) =>
    row.split("").forEach((v, c) => {
      const at: Pt = [48 + c * 13, 16 + r * 13];
      if (v === ".") return empty.push(at);
      full.push(at);
      return byColour[v.charCodeAt(0) - 97].push(at);
    }),
  );
  const shift = (ps: Pt[], dx: number, dy: number) => ps.map(([x, y]) => [x + dx, y + dy] as const);
  return {
    empty: tiles(empty, 12, 12, 2),
    fills: byColour.map((ps, i) => ({ d: tiles(ps, 12, 12, 2.5), fill: BLOCK_COLOURS[i] })).filter((p) => p.d),
    shine: tiles(shift(full, 1.5, 1.5), 9, 4, 1.5),
    shade: tiles(shift(full, 0, 9), 12, 3, 1.5),
  };
}

const BLOCK_FIT = blockBoard(["...aa...", "b..aa.cc", "bbb..dcc", "..eedd..", ".ee..ff."]);
const DAILY = blockBoard(["..ab....", ".aab.cc.", "dddbbcc.", "..e.ff..", "eee.ff.."]);

const TRAY = (
  [
    [64, 92, "#3d9bff", [[0, 0], [1, 0], [2, 0], [2, 1]]],
    [112, 92, "#ffb400", [[0, 0], [1, 0], [0, 1], [1, 1]]],
  ] as [number, number, string, Pt[]][]
).map(([x, y, fill, cells]) => ({
  fill,
  d: tiles(cells.map(([cx, cy]) => [x + cx * 11, y + cy * 11] as const), 10, 10, 2),
  shine: tiles(cells.map(([cx, cy]) => [x + cx * 11 + 1.5, y + cy * 11 + 1.5] as const), 7, 3, 1),
}));

function BlockBoard({ board }: { board: typeof DAILY }) {
  return (
    <>
      <Rect width="200" height="120" fill="#1b2444" />
      <Rect x="44" y="12" width="112" height="72" rx="6" fill="#121a33" />
      <Path d={board.empty} fill="#26304f" />
      {board.fills.map((b) => (
        <Path key={b.fill} d={b.d} fill={b.fill} />
      ))}
      <Path d={board.shine} fill="#ffffff" opacity={0.35} />
      <Path d={board.shade} fill="#000000" opacity={0.18} />
      {TRAY.map((t) => (
        <G key={t.fill}>
          <Path d={t.d} fill={t.fill} />
          <Path d={t.shine} fill="#ffffff" opacity={0.35} />
        </G>
      ))}
    </>
  );
}

/* ---------- four up ---------- */

const FOUR = (() => {
  const rows = ["...Y...", "..RY...", ".YRR...", "RYYRR.Y", "YRRYRYR"];
  const at = (want: string) => rows.flatMap((row, r) => row.split("").flatMap((v, c) => (want.includes(v) ? [[46 + c * 18, 26 + r * 18] as const] : [])));
  return { empty: dots(at("."), 7.4), red: dots(at("R"), 7.4), yellow: dots(at("Y"), 7.4), rings: dots(at("RY"), 4.6) };
})();

/* ---------- ludo ---------- */

const STAR = "M0,-0.36 L0.106,-0.146 L0.342,-0.111 L0.171,0.056 L0.212,0.291 L0,0.18 L-0.212,0.291 L-0.171,0.056 L-0.342,-0.111 L-0.106,-0.146 Z";
const isStart = (i: number) => (START as readonly number[]).includes(i);

const LUDO = {
  track: tiles(TRACK.filter((_, i) => !isStart(i)), 1, 1),
  seats: SEATS.map((s, seat) => ({
    fill: s.fill,
    soft: s.soft,
    yard: QUAD[seat],
    lane: tiles([TRACK[START[seat]], ...HOME_COL[seat]], 1, 1),
    spots: dots(YARD_SPOTS.map(([x, y]) => [QUAD[seat][0] + x, QUAD[seat][1] + y] as const), 0.55),
  })),
  safe: TRACK.filter((_, i) => SAFE.has(i) && !isStart(i)),
  home: ["6,6 6,9 7.5,7.5", "6,6 9,6 7.5,7.5", "9,6 9,9 7.5,7.5", "6,9 9,9 7.5,7.5"],
};

function LudoBoard() {
  const grid = { stroke: "#3b3b3b", strokeOpacity: 0.38, strokeWidth: 0.035 };
  return (
    <>
      {LUDO.seats.map(({ yard: [x, y], ...s }) => (
        <G key={s.fill}>
          <Rect x={x} y={y} width={6} height={6} fill={s.fill} />
          <Rect x={x + 0.8} y={y + 0.8} width={4.4} height={4.4} rx={0.5} fill="#ffffff" />
          <Path d={s.spots} fill={s.soft} stroke={s.fill} strokeWidth={0.08} />
        </G>
      ))}
      <Path d={LUDO.track} fill="#ffffff" {...grid} />
      {LUDO.seats.map((s) => (
        <Path key={s.fill} d={s.lane} fill={s.fill} {...grid} />
      ))}
      {LUDO.safe.map(([c, r]) => (
        <Path key={`${c},${r}`} d={STAR} transform={`translate(${c + 0.5} ${r + 0.5})`} fill="#a8a29a" />
      ))}
      {START.map((i) => (
        <Path key={i} d={STAR} transform={`translate(${TRACK[i][0] + 0.5} ${TRACK[i][1] + 0.5})`} fill="#ffffff" opacity={0.85} />
      ))}
      {LUDO.home.map((points, seat) => (
        <Polygon key={points} points={points} fill={SEATS[seat].fill} />
      ))}
      <Path d="M6,6 L9,9 M9,6 L6,9" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.04} />
      <Rect width={15} height={15} fill="none" stroke="#3b3b3b" strokeOpacity={0.5} strokeWidth={0.08} />
    </>
  );
}

/* ---------- snakes & ladders ---------- */

const CELL_TINTS = ["#ffe3e0", "#fff3c4", "#dcf3e1", "#dce9ff", "#f1e1ff"];
const SNAKE_COLOURS = [
  ["#2e9b4f", "#1a6233", "#9be07a"],
  ["#d9572b", "#8e3012", "#ffb26b"],
  ["#7a4fd1", "#4a2a8e", "#c6a9ff"],
  ["#1f8fb3", "#11576e", "#8fe0f5"],
];

const SNL = (() => {
  // only the six rows the cover shows
  const cells = range(100)
    .map((i) => cellOf(i + 1))
    .filter(([, r]) => r >= 2 && r < 8);
  const tint = ([c, r]: Pt) => ((c + r) % 2 === 0 ? "#fffaf0" : CELL_TINTS[(9 - r) % CELL_TINTS.length]);

  let rungs = "";
  let rails = "";
  let shadows = "";
  for (const [from, to] of Object.entries(LADDERS)) {
    const [ax, ay] = center(Number(from));
    const [bx, by] = center(to);
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (-(by - ay) / len) * 0.2;
    const ny = ((bx - ax) / len) * 0.2;
    const n = Math.max(2, Math.floor(len / 0.42));
    for (const i of range(n)) {
      const t = (i + 0.5) / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      rungs += line(x + nx, y + ny, x - nx, y - ny);
    }
    for (const s of [1, -1]) {
      rails += line(ax + nx * s, ay + ny * s, bx + nx * s, by + ny * s);
      shadows += line(ax + nx * s, ay + ny * s + 0.03, bx + nx * s, by + ny * s + 0.03);
    }
  }

  const snakes = Object.entries(SNAKES).map(([head, tail], i) => {
    const pts = snakePoints(Number(head), tail);
    const [[hx, hy], , [px, py]] = pts;
    return {
      d: `M${pts.map(([x, y]) => `${f(x)},${f(y)}`).join("L")}`,
      head: `translate(${f(hx)} ${f(hy)}) rotate(${f((Math.atan2(hy - py, hx - px) * 180) / Math.PI)})`,
      colours: SNAKE_COLOURS[i % SNAKE_COLOURS.length],
    };
  });

  return {
    cells: ["#fffaf0", ...CELL_TINTS].map((fill) => ({ fill, d: tiles(cells.filter((c) => tint(c) === fill), 1, 1) })),
    rungs,
    rails,
    shadows,
    snakes,
  };
})();

function SnakesBoard() {
  return (
    <>
      {SNL.cells.map((t) => (
        <Path key={t.fill} d={t.d} fill={t.fill} stroke="#d7c7a5" strokeWidth={0.02} />
      ))}
      <Path d={SNL.rungs} stroke="#c98d47" strokeWidth={0.07} strokeLinecap="round" />
      <Path d={SNL.shadows} stroke="#000000" strokeOpacity={0.25} strokeWidth={0.1} strokeLinecap="round" />
      <Path d={SNL.rails} stroke="#8a5a26" strokeWidth={0.09} strokeLinecap="round" />
      {SNL.snakes.map(({ d, head, colours: [body, deep, belly] }) => (
        <G key={head} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <Path d={d} stroke="#000000" strokeOpacity={0.22} strokeWidth={0.3} transform="translate(0.03 0.05)" />
          <Path d={d} stroke={deep} strokeWidth={0.3} />
          <Path d={d} stroke={body} strokeWidth={0.22} />
          <Path d={d} stroke={belly} strokeWidth={0.07} strokeDasharray={[0.12, 0.16]} />
          <G transform={head}>
            <Path d="M0.2,0 l0.16,-0.05 M0.2,0 l0.16,0.05" stroke="#d62828" strokeWidth={0.035} />
            <Ellipse rx={0.27} ry={0.21} fill={deep} />
            <Ellipse rx={0.24} ry={0.18} fill={body} />
            <Path d={dots([[0.07, -0.09], [0.07, 0.09]], 0.055)} fill="#ffffff" />
            <Path d={dots([[0.09, -0.09], [0.09, 0.09]], 0.03)} fill="#111111" />
          </G>
        </G>
      ))}
    </>
  );
}

/* ---------- the covers ---------- */

const ART: Record<string, Art> = {
  "brick-stack": {
    colors: ["#ff9a8b", "#3d2a7a"],
    draw: () => (
      <>
        <Sky id="ga-stack-sky" stops={[[0, "#ff9a8b"], [0.55, "#a466d8"], [1, "#3d2a7a"]]} />
        {[
          { y: 96, w: 64, h: "#4fd1c5" },
          { y: 84, w: 64, h: "#63b3ed" },
          { y: 72, w: 58, h: "#7f9cf5" },
          { y: 60, w: 58, h: "#b794f4" },
          { y: 48, w: 50, h: "#f687b3" },
          { y: 36, w: 50, h: "#fc8181" },
        ].map((s, i) => {
          const x = 100 - s.w / 2 + (i === 5 ? 6 : i === 3 ? -2 : 0);
          return (
            <G key={s.y}>
              <Path d={`M${x},${s.y} l${s.w},0 l14,-8 l-${s.w},0 z`} fill={s.h} opacity={0.75} />
              <Rect x={x} y={s.y} width={s.w} height={12} fill={s.h} />
              <Path d={`M${x + s.w},${s.y} l14,-8 l0,12 l-14,8 z`} fill="#000000" opacity={0.22} />
            </G>
          );
        })}
        <Rect x="58" y="108" width="98" height="12" fill="#2a1d55" />
      </>
    ),
  },
  timber: {
    colors: ["#8fd3ff", "#d9f3ff"],
    draw: () => (
      <>
        <Sky id="ga-timber-sky" stops={[[0, "#8fd3ff"], [1, "#d9f3ff"]]} />
        <Path d="M0,88 C30,70 60,82 90,72 C120,62 160,80 200,70 L200,120 L0,120 Z" fill="#7cc36a" />
        <Path d="M0,100 C40,92 80,104 120,96 C150,90 180,98 200,94 L200,120 L0,120 Z" fill="#4f9e3f" />
        <Path d={tiles([[15, 70], [167, 70]], 6, 22)} fill="#6b4423" />
        <Path d="M18,40 l16,34 l-32,0 z M170,40 l16,34 l-32,0 z" fill="#2f7d32" />
        <Rect x="88" y="0" width="24" height="106" fill="#8b5a2b" />
        <Rect x="92" y="0" width="5" height="106" fill="#a8743f" />
        <Path d="M112,30 l34,-6 l0,8 l-34,6 z M88,62 l-34,-6 l0,8 l34,6 z" fill="#7a4b20" />
        <Ellipse cx="100" cy="106" rx="16" ry="4" fill="#6b4423" />
        <G transform="translate(126 74)">
          <Rect x="-7" y="10" width="14" height="18" rx="3" fill="#d43c2f" />
          <Path d="M-7,14 h14 M-7,19 h14 M-7,24 h14 M-2,10 v18 M3,10 v18" stroke="#8a1f16" strokeWidth="1.2" />
          <Circle cx="0" cy="4" r="7" fill="#f2c39b" />
          <Path d="M-8,1 q8,-10 16,0 z" fill="#2b2b2b" />
          <Path d={tiles([[-5, 28], [1, 28]], 4, 8)} fill="#333344" />
          <Path d="M-8,16 l-14,-10" stroke="#7a4b20" strokeWidth="3" strokeLinecap="round" />
          <Path d="M-24,2 l6,-4 l4,8 z" fill="#c9ced6" />
        </G>
      </>
    ),
  },
  "block-fit": {
    colors: ["#1b2444", "#121a33"],
    draw: () => <BlockBoard board={BLOCK_FIT} />,
  },
  "daily-brick": {
    colors: ["#1b2444", "#121a33"],
    draw: () => (
      <>
        <BlockBoard board={DAILY} />
        <G transform="translate(140 18)">
          <Rect width="40" height="40" rx="6" fill="#ffffff" />
          <Rect width="40" height="12" rx="6" fill="#e94b4b" />
          <Rect y="6" width="40" height="6" fill="#e94b4b" />
          <Text x="20" y="34" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1b2444">
            24
          </Text>
        </G>
      </>
    ),
  },
  "tap-tug": {
    colors: ["#6cbf4f", "#579f3e"],
    draw: () => (
      <>
        <Rect width="200" height="120" fill="#6cbf4f" />
        <Path d={tiles(range(10).map((i) => [i * 20, 0] as const), 10, 120)} fill="#000000" opacity={0.05} />
        <Rect x="98" y="0" width="4" height="120" fill="#ffffff" opacity={0.8} />
        <Path d="M30,64 C70,58 130,70 170,62" stroke="#c49a5a" strokeWidth="7" fill="none" strokeLinecap="round" />
        <Path d="M30,64 C70,58 130,70 170,62" stroke="#a37b40" strokeWidth="7" fill="none" strokeDasharray={[4, 5]} strokeLinecap="round" />
        <Path d="M100,62 l0,-26 l20,7 l-20,7" fill="#ff3b30" stroke="#b3261e" strokeWidth="1.5" />
        <Rect x="98.5" y="34" width="3" height="32" fill="#5b4636" />
        {(
          [
            [26, 66, "#1f74dd", "#0e3f7d"],
            [174, 60, "#e23b3b", "#8a1c1c"],
          ] as const
        ).map(([x, y, fill, edge]) => (
          <G key={fill}>
            <Circle cx={x} cy={y} r="16" fill={fill} stroke={edge} strokeWidth="3" />
            <Circle cx={x - 5} cy={y - 5} r="5" fill="#ffffff" opacity={0.35} />
          </G>
        ))}
      </>
    ),
  },
  "quick-draw": {
    colors: ["#ff7b54", "#ffd56b"],
    draw: () => (
      <>
        <Sky id="ga-qd-sky" stops={[[0, "#ff7b54"], [1, "#ffd56b"]]} />
        <Circle cx="100" cy="74" r="28" fill="#fff1b8" />
        <Path d="M0,88 L40,78 L70,86 L110,76 L150,86 L200,78 L200,120 L0,120 Z" fill="#b5532e" />
        <Rect y="96" width="200" height="24" fill="#d9774a" />
        <Path d={tiles([[30, 50], [158, 50]], 12, 46, 6)} fill="#2e7d4f" />
        <Path d={tiles([[18, 64], [174, 64]], 8, 18, 4)} fill="#2e7d4f" />
        <Path d={tiles([[22, 78], [168, 78]], 10, 6, 3)} fill="#2e7d4f" />
        <Circle cx="100" cy="44" r="16" fill="#ffffff" />
        <Text x="100" y="53" textAnchor="middle" fontSize="26" fontWeight="900" fill="#d62828">
          !
        </Text>
      </>
    ),
  },
  "four-up": {
    colors: ["#d9ecff", "#b4d4f7"],
    draw: () => (
      <>
        <Rect width="200" height="120" fill="#d9ecff" />
        <Rect x="34" y="12" width="132" height="98" rx="8" fill="#1d4ed8" />
        <Rect x="34" y="104" width="132" height="6" fill="#163c9f" />
        <Path d={FOUR.empty} fill="#d9ecff" />
        <Path d={FOUR.red} fill="#e5383b" />
        <Path d={FOUR.yellow} fill="#ffd02b" />
        <Path d={FOUR.rings} fill="none" stroke="#000000" strokeOpacity={0.15} strokeWidth="1.4" />
      </>
    ),
  },
  ludo: {
    colors: ["#1d6a40", "#134a2c"],
    draw: () => (
      <>
        <Rect width="200" height="120" fill="#1d6a40" />
        <G transform="translate(50 6) scale(7.2)">
          <Rect x="-0.25" y="-0.25" width="15.5" height="15.5" rx="0.5" fill="#5b3a1e" />
          <Rect width="15" height="15" fill="#ffffff" />
          <LudoBoard />
          {(
            [
              [2, 2, "#e23b3b", "#a51d22"],
              [6.5, 1.5, "#22a052", "#146b35"],
              [12.5, 8.5, "#f5c211", "#b48800"],
              [3.5, 6.5, "#1f74dd", "#11498f"],
            ] as const
          ).map(([x, y, fill, deep]) => (
            <G key={fill}>
              <Circle cx={x} cy={y + 0.04} r="0.38" fill={deep} />
              <Circle cx={x} cy={y} r="0.34" fill={fill} stroke="#ffffff" strokeWidth="0.06" />
            </G>
          ))}
        </G>
        <G transform="translate(160 76) rotate(-12)">
          <Rect x="-13" y="-13" width="26" height="26" rx="6" fill="#ffffff" stroke="#d7d0c3" />
          <Path d={dots([[-6, -6], [6, -6], [0, 0], [-6, 6], [6, 6]], 2.6)} fill="#1d1d1f" />
        </G>
      </>
    ),
  },
  "snakes-ladders": {
    colors: ["#1d6a40", "#134a2c"],
    draw: () => (
      <>
        <Rect width="200" height="120" fill="#1d6a40" />
        <Defs>
          <ClipPath id="ga-sl-clip">
            <Rect x="0" y="2" width="10" height="6" rx="0.3" />
          </ClipPath>
        </Defs>
        <G transform="translate(25 -10) scale(15)">
          <Rect x="-0.15" y="1.85" width="10.3" height="6.3" rx="0.35" fill="#5b3a1e" />
          <G clipPath="url(#ga-sl-clip)">
            <SnakesBoard />
          </G>
        </G>
      </>
    ),
  },
  "air-hockey": {
    colors: ["#0d1b3e", "#081229"],
    draw: () => (
      <>
        <Rect width="200" height="120" fill="#0d1b3e" />
        <Rect x="38" y="8" width="124" height="104" rx="14" fill="#e8f4ff" stroke="#6ea8ff" strokeWidth="4" />
        <Line x1="40" y1="60" x2="160" y2="60" stroke="#ff4d6d" strokeWidth="2" opacity={0.7} />
        <Circle cx="100" cy="60" r="16" fill="none" stroke="#ff4d6d" strokeWidth="2" opacity={0.7} />
        <Path d={tiles([[82, 6], [82, 109]], 36, 5, 2)} fill="#0d1b3e" />
        {(
          [
            [78, 30, "#b3261e", "#ff4d4d"],
            [118, 90, "#11498f", "#3b8cff"],
          ] as const
        ).map(([x, y, deep, face]) => (
          <G key={face}>
            <Circle cx={x} cy={y} r="13" fill={deep} />
            <Circle cx={x} cy={y} r="10" fill={face} />
            <Circle cx={x} cy={y} r="5" fill={deep} />
          </G>
        ))}
        <Circle cx="104" cy="62" r="6.5" fill="#1d1d1f" />
        <Path d="M92,74 l-10,10 M88,70 l-12,6" stroke="#6ea8ff" strokeWidth="2" strokeLinecap="round" opacity={0.7} />
      </>
    ),
  },
};

/** The game's backdrop as two gradient stops, top to bottom. */
export const artColors = (id: string): [string, string] => ART[id]?.colors ?? ["#1d1d1f", "#1d1d1f"];

/** Cover art that fills width x height, cropping the edges like object-fit: cover. Decorative, so screen readers skip it. */
export function GameArt({ id, width, height }: { id: string; width: number | `${number}%`; height: number | `${number}%` }) {
  const art = ART[id];
  if (!art) return null;
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 200 120"
      preserveAspectRatio="xMidYMid slice"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {art.draw()}
    </Svg>
  );
}
