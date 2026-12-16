import { SEATS } from "@/games/board/colors";

import { HOME_COL, SAFE, START, TRACK } from "./logic";

export const QUAD = [
  [0, 0],
  [9, 0],
  [9, 9],
  [0, 9],
] as const;
export const YARD_SPOTS = [
  [2, 2],
  [4, 4],
  [4, 2],
  [2, 4],
] as const;

const STAR = "M0,-0.36 L0.106,-0.146 L0.342,-0.111 L0.171,0.056 L0.212,0.291 L0,0.18 L-0.212,0.291 L-0.171,0.056 L-0.342,-0.111 L-0.106,-0.146 Z";

/** The classic cross-shaped board: four coloured yards, a white track and the home triangles. */
export function BoardArt() {
  const line = { stroke: "#3b3b3b", strokeOpacity: 0.35, strokeWidth: 0.035 };
  return (
    <g>
      {QUAD.map(([ox, oy], seat) => (
        <g key={seat}>
          <rect x={ox} y={oy} width={6} height={6} fill={SEATS[seat].fill} />
          <rect x={ox + 0.8} y={oy + 0.8} width={4.4} height={4.4} rx={0.5} fill="#ffffff" />
          {YARD_SPOTS.map(([sx, sy], i) => (
            <circle key={i} cx={ox + sx} cy={oy + sy} r={0.55} fill={SEATS[seat].soft} stroke={SEATS[seat].fill} strokeWidth={0.08} />
          ))}
        </g>
      ))}
      {TRACK.map(([c, r], i) => {
        const startSeat = START.indexOf(i as (typeof START)[number]);
        return <rect key={`t${i}`} x={c} y={r} width={1} height={1} fill={startSeat >= 0 ? SEATS[startSeat].fill : "#ffffff"} {...line} />;
      })}
      {HOME_COL.map((col, seat) => col.map(([c, r], i) => <rect key={`h${seat}${i}`} x={c} y={r} width={1} height={1} fill={SEATS[seat].fill} {...line} />))}
      {TRACK.map(([c, r], i) =>
        SAFE.has(i) && !START.includes(i as (typeof START)[number]) ? (
          <path key={`s${i}`} d={STAR} transform={`translate(${c + 0.5} ${r + 0.5})`} fill="#a8a29a" />
        ) : null,
      )}
      {START.map((i, seat) => {
        const [c, r] = TRACK[i];
        return <path key={`ss${seat}`} d={STAR} transform={`translate(${c + 0.5} ${r + 0.5})`} fill="#ffffff" opacity={0.85} />;
      })}
      <polygon points="6,6 6,9 7.5,7.5" fill={SEATS[0].fill} />
      <polygon points="6,6 9,6 7.5,7.5" fill={SEATS[1].fill} />
      <polygon points="9,6 9,9 7.5,7.5" fill={SEATS[2].fill} />
      <polygon points="6,9 9,9 7.5,7.5" fill={SEATS[3].fill} />
      <path d="M6,6 L9,9 M9,6 L6,9" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.04} />
      <rect x={0} y={0} width={15} height={15} fill="none" stroke="#3b3b3b" strokeOpacity={0.5} strokeWidth={0.08} />
    </g>
  );
}

