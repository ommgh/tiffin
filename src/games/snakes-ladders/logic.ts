/*
  Snakes & Ladders rules as pure functions. Squares 1..100, everyone starts off the board at 0.
  Our own layout of snakes and ladders (not copied from any printed board).
  Exact roll to finish: an overshoot bounces back from 100. A six rolls again.
*/

export const LADDERS: Record<number, number> = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
export const SNAKES: Record<number, number> = { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };

/** Grid cell (col, row from the top) for square n, snaking left to right then right to left. */
export function cellOf(n: number): [number, number] {
  const i = n - 1;
  const r = Math.floor(i / 10);
  const c = r % 2 === 0 ? i % 10 : 9 - (i % 10);
  return [c, 9 - r];
}

export type Move = {
  /** squares walked one by one */
  steps: number[];
  /** where the walk ends before any snake or ladder */
  landed: number;
  /** where the piece ends up */
  final: number;
  via: "ladder" | "snake" | null;
};

export function move(from: number, roll: number): Move {
  const steps: number[] = [];
  let p = from;
  let dir = 1;
  for (let k = 0; k < roll; k++) {
    if (p === 100) dir = -1;
    p += dir;
    steps.push(p);
  }
  const landed = p;
  if (LADDERS[landed]) return { steps, landed, final: LADDERS[landed], via: "ladder" };
  if (SNAKES[landed]) return { steps, landed, final: SNAKES[landed], via: "snake" };
  return { steps, landed, final: landed, via: null };
}
