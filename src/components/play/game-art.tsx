import type { ReactNode } from "react";

import { BoardArt } from "@/games/ludo/art";
import { SnakesBoardArt } from "@/games/snakes-ladders/art";

/*
  Cover art for each game, in the look people expect from that kind of game (not the Tiffin brand).
  Pure SVG on a 200 x 120 canvas with its own background, so it renders on the server.
  Keep the subject inside the middle 120 x 100 so it survives cropping.
*/

type Art = { bg: string; draw: () => ReactNode };

const ART: Record<string, Art> = {
  "brick-stack": {
    bg: "#3d2a7a",
    draw: () => (
      <>
        <defs>
          <linearGradient id="ga-stack-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff9a8b" />
            <stop offset="0.55" stopColor="#a466d8" />
            <stop offset="1" stopColor="#3d2a7a" />
          </linearGradient>
        </defs>
        <rect width="200" height="120" fill="url(#ga-stack-sky)" />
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
            <g key={i}>
              <path d={`M${x},${s.y} l${s.w},0 l14,-8 l-${s.w},0 z`} fill={s.h} opacity={0.75} />
              <rect x={x} y={s.y} width={s.w} height={12} fill={s.h} />
              <path d={`M${x + s.w},${s.y} l14,-8 l0,12 l-14,8 z`} fill="#000" opacity={0.22} />
            </g>
          );
        })}
        <rect x="58" y="108" width="98" height="12" fill="#2a1d55" />
      </>
    ),
  },
  timber: {
    bg: "#8fd3ff",
    draw: () => (
      <>
        <defs>
          <linearGradient id="ga-timber-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fd3ff" />
            <stop offset="1" stopColor="#d9f3ff" />
          </linearGradient>
        </defs>
        <rect width="200" height="120" fill="url(#ga-timber-sky)" />
        <path d="M0,88 C30,70 60,82 90,72 C120,62 160,80 200,70 L200,120 L0,120 Z" fill="#7cc36a" />
        <path d="M0,100 C40,92 80,104 120,96 C150,90 180,98 200,94 L200,120 L0,120 Z" fill="#4f9e3f" />
        {[18, 170].map((x) => (
          <g key={x}>
            <rect x={x - 3} y={70} width={6} height={22} fill="#6b4423" />
            <path d={`M${x},40 l16,34 l-32,0 z`} fill="#2f7d32" />
          </g>
        ))}
        <rect x="88" y="0" width="24" height="106" fill="#8b5a2b" />
        <rect x="92" y="0" width="5" height="106" fill="#a8743f" />
        <path d="M112,30 l34,-6 l0,8 l-34,6 z" fill="#7a4b20" />
        <path d="M88,62 l-34,-6 l0,8 l34,6 z" fill="#7a4b20" />
        <ellipse cx="100" cy="106" rx="16" ry="4" fill="#6b4423" />
        <g transform="translate(126 74)">
          <rect x="-7" y="10" width="14" height="18" rx="3" fill="#d43c2f" />
          <path d="M-7,14 h14 M-7,19 h14 M-7,24 h14 M-2,10 v18 M3,10 v18" stroke="#8a1f16" strokeWidth="1.2" />
          <circle cx="0" cy="4" r="7" fill="#f2c39b" />
          <path d="M-8,1 q8,-10 16,0 z" fill="#2b2b2b" />
          <rect x="-5" y="28" width="4" height="8" fill="#334" />
          <rect x="1" y="28" width="4" height="8" fill="#334" />
          <path d="M-8,16 l-14,-10" stroke="#7a4b20" strokeWidth="3" strokeLinecap="round" />
          <path d="M-24,2 l6,-4 l4,8 z" fill="#c9ced6" />
        </g>
      </>
    ),
  },
  "block-fit": {
    bg: "#1b2444",
    draw: () => <BlockBoard />,
  },
  "daily-brick": {
    bg: "#1b2444",
    draw: () => (
      <>
        <BlockBoard daily />
        <g transform="translate(140 18)">
          <rect width="40" height="40" rx="6" fill="#ffffff" />
          <rect width="40" height="12" rx="6" fill="#e94b4b" />
          <rect y="6" width="40" height="6" fill="#e94b4b" />
          <text x="20" y="34" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1b2444">
            24
          </text>
        </g>
      </>
    ),
  },
  "tap-tug": {
    bg: "#6cbf4f",
    draw: () => (
      <>
        <rect width="200" height="120" fill="#6cbf4f" />
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={i * 20} y="0" width="10" height="120" fill="#000" opacity="0.05" />
        ))}
        <rect x="98" y="0" width="4" height="120" fill="#ffffff" opacity="0.8" />
        <path d="M30,64 C70,58 130,70 170,62" stroke="#c49a5a" strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M30,64 C70,58 130,70 170,62" stroke="#a37b40" strokeWidth="7" fill="none" strokeDasharray="4 5" strokeLinecap="round" />
        <path d="M100,62 l0,-26 l20,7 l-20,7" fill="#ff3b30" stroke="#b3261e" strokeWidth="1.5" />
        <rect x="98.5" y="34" width="3" height="32" fill="#5b4636" />
        <g transform="translate(26 66)">
          <circle r="16" fill="#1f74dd" />
          <circle r="16" fill="none" stroke="#0e3f7d" strokeWidth="3" />
          <circle cx="-5" cy="-5" r="5" fill="#ffffff" opacity="0.35" />
        </g>
        <g transform="translate(174 60)">
          <circle r="16" fill="#e23b3b" />
          <circle r="16" fill="none" stroke="#8a1c1c" strokeWidth="3" />
          <circle cx="-5" cy="-5" r="5" fill="#ffffff" opacity="0.35" />
        </g>
      </>
    ),
  },
  "quick-draw": {
    bg: "#f7a35c",
    draw: () => (
      <>
        <defs>
          <linearGradient id="ga-qd-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff7b54" />
            <stop offset="1" stopColor="#ffd56b" />
          </linearGradient>
        </defs>
        <rect width="200" height="120" fill="url(#ga-qd-sky)" />
        <circle cx="100" cy="74" r="28" fill="#fff1b8" />
        <path d="M0,88 L40,78 L70,86 L110,76 L150,86 L200,78 L200,120 L0,120 Z" fill="#b5532e" />
        <rect y="96" width="200" height="24" fill="#d9774a" />
        {[
          [36, 1],
          [164, -1],
        ].map(([x, d]) => (
          <g key={x} transform={`translate(${x} 96) scale(${d} 1)`}>
            <rect x="-6" y="-46" width="12" height="46" rx="6" fill="#2e7d4f" />
            <rect x="-18" y="-32" width="8" height="18" rx="4" fill="#2e7d4f" />
            <rect x="-14" y="-18" width="10" height="6" rx="3" fill="#2e7d4f" />
          </g>
        ))}
        <g transform="translate(100 44)">
          <circle r="16" fill="#ffffff" />
          <text y="9" textAnchor="middle" fontSize="26" fontWeight="900" fill="#d62828">
            !
          </text>
        </g>
      </>
    ),
  },
  "four-up": {
    bg: "#d9ecff",
    draw: () => {
      const cols = 7;
      const rows = 5;
      const grid = [
        "...Y...",
        "..RY...",
        ".YRR...",
        "RYYRR.Y",
        "YRRYRYR",
      ];
      return (
        <>
          <rect width="200" height="120" fill="#d9ecff" />
          <rect x="34" y="12" width="132" height="98" rx="8" fill="#1d4ed8" />
          <rect x="34" y="104" width="132" height="6" fill="#163c9f" />
          {Array.from({ length: rows * cols }, (_, k) => {
            const r = Math.floor(k / cols);
            const c = k % cols;
            const v = grid[r][c];
            const cx = 46 + c * 18;
            const cy = 26 + r * 18;
            return (
              <g key={k}>
                <circle cx={cx} cy={cy} r="7.4" fill={v === "R" ? "#e5383b" : v === "Y" ? "#ffd02b" : "#d9ecff"} />
                {v !== "." && <circle cx={cx} cy={cy} r="4.6" fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth="1.4" />}
              </g>
            );
          })}
        </>
      );
    },
  },
  ludo: {
    bg: "#1d6a40",
    draw: () => (
      <>
        <rect width="200" height="120" fill="#1d6a40" />
        <g transform="translate(50 6) scale(7.2)">
          <rect x="-0.25" y="-0.25" width="15.5" height="15.5" rx="0.5" fill="#5b3a1e" />
          <rect width="15" height="15" fill="#ffffff" />
          <BoardArt />
          {[
            [2, 2, "#e23b3b", "#a51d22"],
            [6.5, 1.5, "#22a052", "#146b35"],
            [12.5, 8.5, "#f5c211", "#b48800"],
            [3.5, 6.5, "#1f74dd", "#11498f"],
          ].map(([x, y, f, d], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="0.38" cy="0.04" fill={d as string} />
              <circle r="0.34" fill={f as string} stroke="#fff" strokeWidth="0.06" />
            </g>
          ))}
        </g>
        <g transform="translate(160 76) rotate(-12)">
          <rect x="-13" y="-13" width="26" height="26" rx="6" fill="#ffffff" stroke="#d7d0c3" />
          {[
            [-6, -6],
            [6, -6],
            [0, 0],
            [-6, 6],
            [6, 6],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.6" fill="#1d1d1f" />
          ))}
        </g>
      </>
    ),
  },
  "snakes-ladders": {
    bg: "#1d6a40",
    draw: () => (
      <>
        <rect width="200" height="120" fill="#1d6a40" />
        <defs>
          <clipPath id="ga-sl-clip">
            <rect x="0" y="2" width="10" height="6" rx="0.3" />
          </clipPath>
        </defs>
        <g transform="translate(25 -10) scale(15)">
          <rect x="-0.15" y="1.85" width="10.3" height="6.3" rx="0.35" fill="#5b3a1e" />
          <g clipPath="url(#ga-sl-clip)">
            <rect width="10" height="10" fill="#f6ecd6" />
            <SnakesBoardArt numbers={false} />
          </g>
        </g>
      </>
    ),
  },
  "air-hockey": {
    bg: "#0d1b3e",
    draw: () => (
      <>
        <rect width="200" height="120" fill="#0d1b3e" />
        <rect x="38" y="8" width="124" height="104" rx="14" fill="#e8f4ff" stroke="#6ea8ff" strokeWidth="4" />
        <line x1="40" y1="60" x2="160" y2="60" stroke="#ff4d6d" strokeWidth="2" opacity="0.7" />
        <circle cx="100" cy="60" r="16" fill="none" stroke="#ff4d6d" strokeWidth="2" opacity="0.7" />
        <rect x="82" y="6" width="36" height="5" rx="2" fill="#0d1b3e" />
        <rect x="82" y="109" width="36" height="5" rx="2" fill="#0d1b3e" />
        <g transform="translate(78 30)">
          <circle r="13" fill="#b3261e" />
          <circle r="10" fill="#ff4d4d" />
          <circle r="5" fill="#b3261e" />
        </g>
        <g transform="translate(118 90)">
          <circle r="13" fill="#11498f" />
          <circle r="10" fill="#3b8cff" />
          <circle r="5" fill="#11498f" />
        </g>
        <circle cx="104" cy="62" r="6.5" fill="#1d1d1f" />
        <path d="M92,74 l-10,10 M88,70 l-12,6" stroke="#6ea8ff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </>
    ),
  },
};

function BlockBoard({ daily = false }: { daily?: boolean }) {
  const colours = ["#ff5a5f", "#ffb400", "#00c2a8", "#3d9bff", "#a66cff", "#ff7ac6"];
  const filled = daily
    ? ["..ab....", ".aab.cc.", "dddbbcc.", "..e.ff..", "eee.ff.."]
    : ["...aa...", "b..aa.cc", "bbb..dcc", "..eedd..", ".ee..ff."];
  return (
    <>
      <rect width="200" height="120" fill="#1b2444" />
      <rect x="44" y="12" width="112" height="72" rx="6" fill="#121a33" />
      {filled.flatMap((row, r) =>
        row.split("").map((v, c) => {
          const x = 48 + c * 13;
          const y = 16 + r * 13;
          if (v === ".") return <rect key={`${r}${c}`} x={x} y={y} width="12" height="12" rx="2" fill="#26304f" />;
          const col = colours[v.charCodeAt(0) - 97];
          return (
            <g key={`${r}${c}`}>
              <rect x={x} y={y} width="12" height="12" rx="2.5" fill={col} />
              <rect x={x + 1.5} y={y + 1.5} width="9" height="4" rx="1.5" fill="#ffffff" opacity="0.35" />
              <rect x={x} y={y + 9} width="12" height="3" rx="1.5" fill="#000000" opacity="0.18" />
            </g>
          );
        }),
      )}
      {[
        [64, 92, "#3d9bff", [[0, 0], [1, 0], [2, 0], [2, 1]]],
        [112, 92, "#ffb400", [[0, 0], [1, 0], [0, 1], [1, 1]]],
      ].map(([x, y, col, cells], i) => (
        <g key={i}>
          {(cells as number[][]).map(([cx, cy], k) => (
            <g key={k}>
              <rect x={(x as number) + cx * 11} y={(y as number) + cy * 11} width="10" height="10" rx="2" fill={col as string} />
              <rect x={(x as number) + cx * 11 + 1.5} y={(y as number) + cy * 11 + 1.5} width="7" height="3" rx="1" fill="#ffffff" opacity="0.35" />
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

export const artBg = (id: string) => ART[id]?.bg ?? "transparent";

export function GameArt({ id, className, fit = "meet" }: { id: string; className?: string; fit?: "meet" | "slice" }) {
  const a = ART[id];
  if (!a) return null;
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio={`xMidYMid ${fit}`} className={className} aria-hidden>
      {a.draw()}
    </svg>
  );
}
