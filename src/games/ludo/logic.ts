/*
  Ludo rules as pure functions, so they can be tested and replayed.

  Board: a 15 x 15 grid. The shared track has 52 squares; each colour enters it at its own start
  square and walks clockwise. A piece's progress is -1 in its yard, 0..50 on the track (counted from
  its own start), 51..55 up its home column and 56 when it is home.

  Seats: 0 red (top left), 1 green (top right), 2 yellow (bottom right), 3 blue (bottom left).
*/

export type Cell = [col: number, row: number];

const T: Cell[] = [];
const push = (c: number, r: number) => T.push([c, r]);
for (let c = 1; c <= 5; c++) push(c, 6);
for (let r = 5; r >= 0; r--) push(6, r);
push(7, 0);
push(8, 0);
for (let r = 1; r <= 5; r++) push(8, r);
for (let c = 9; c <= 14; c++) push(c, 6);
push(14, 7);
push(14, 8);
for (let c = 13; c >= 9; c--) push(c, 8);
for (let r = 9; r <= 14; r++) push(8, r);
push(7, 14);
push(6, 14);
for (let r = 13; r >= 9; r--) push(6, r);
for (let c = 5; c >= 0; c--) push(c, 8);
push(0, 7);
push(0, 6);

export const TRACK: readonly Cell[] = T;
export const START = [0, 13, 26, 39] as const;
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const HOME_COL: readonly (readonly Cell[])[] = [
  [1, 2, 3, 4, 5].map((c) => [c, 7] as Cell),
  [1, 2, 3, 4, 5].map((r) => [7, r] as Cell),
  [13, 12, 11, 10, 9].map((c) => [c, 7] as Cell),
  [13, 12, 11, 10, 9].map((r) => [7, r] as Cell),
];
export const HOME = 56;
export const YARD = -1;

/** Track square (0..51) for a piece of `seat` at progress p, or null when it is off the shared track. */
export const trackIndex = (seat: number, p: number) => (p >= 0 && p <= 50 ? (START[seat] + p) % 52 : null);

export type LudoState = {
  /** colour seat of each player, in turn order */
  seats: number[];
  /** progress of each piece, per player */
  pieces: number[][];
  turn: number;
  roll: number | null;
  sixes: number;
  /** a 1 also brings a piece out (quick game) */
  easyOut: boolean;
  winner: number | null;
};

export function newGame(seats: number[], tokens: number, easyOut: boolean): LudoState {
  return {
    seats,
    pieces: seats.map(() => Array.from({ length: tokens }, () => YARD)),
    turn: 0,
    roll: null,
    sixes: 0,
    easyOut,
    winner: null,
  };
}

const canLeave = (s: LudoState, roll: number) => roll === 6 || (s.easyOut && roll === 1);

/** Pieces the current player may move with this roll. */
export function legalMoves(s: LudoState, roll: number): number[] {
  const mine = s.pieces[s.turn];
  const out: number[] = [];
  mine.forEach((p, i) => {
    if (p === YARD) {
      if (canLeave(s, roll)) out.push(i);
    } else if (p < HOME && p + roll <= HOME) out.push(i);
  });
  return out;
}

/** The squares a piece passes through, one per step, ending where it lands. */
export function pathFor(p: number, roll: number): number[] {
  if (p === YARD) return [0];
  return Array.from({ length: roll }, (_, i) => p + i + 1);
}

export type MoveResult = {
  state: LudoState;
  captured: { player: number; piece: number }[];
  reachedHome: boolean;
  /** the same player rolls again */
  again: boolean;
};

export function applyMove(s: LudoState, piece: number, roll: number): MoveResult {
  const pieces = s.pieces.map((a) => a.slice());
  const from = pieces[s.turn][piece];
  const to = from === YARD ? 0 : from + roll;
  pieces[s.turn][piece] = to;

  const captured: MoveResult["captured"] = [];
  const at = trackIndex(s.seats[s.turn], to);
  if (at !== null && !SAFE.has(at)) {
    pieces.forEach((list, pl) => {
      if (pl === s.turn) return;
      list.forEach((q, qi) => {
        if (trackIndex(s.seats[pl], q) === at) {
          list[qi] = YARD;
          captured.push({ player: pl, piece: qi });
        }
      });
    });
  }

  const reachedHome = to === HOME;
  const won = pieces[s.turn].every((q) => q === HOME);
  const again = !won && (roll === 6 || captured.length > 0 || reachedHome);
  const next: LudoState = {
    ...s,
    pieces,
    roll: null,
    winner: won ? s.turn : null,
    sixes: again && roll === 6 ? s.sixes : 0,
    turn: won || again ? s.turn : (s.turn + 1) % s.seats.length,
  };
  return { state: next, captured, reachedHome, again };
}

/** Roll bookkeeping: a third six in a row ends the turn with no move. */
export function afterRoll(s: LudoState, roll: number): { state: LudoState; forfeit: boolean } {
  const sixes = roll === 6 ? s.sixes + 1 : 0;
  if (sixes >= 3) return { state: { ...s, roll: null, sixes: 0, turn: (s.turn + 1) % s.seats.length }, forfeit: true };
  return { state: { ...s, roll, sixes }, forfeit: false };
}

/** Pass the turn when a roll has no legal move. */
export function pass(s: LudoState): LudoState {
  return { ...s, roll: null, sixes: 0, turn: (s.turn + 1) % s.seats.length };
}

/** The computer's pick: capture, then get home, then come out, then run from danger, then advance. */
export function botPick(s: LudoState, roll: number): number {
  const moves = legalMoves(s, roll);
  let best = moves[0];
  let bestScore = -Infinity;
  const me = s.turn;
  const seat = s.seats[me];
  const threatAt = (idx: number) => {
    // an opponent piece 1..6 squares behind this track square
    let n = 0;
    s.pieces.forEach((list, pl) => {
      if (pl === me) return;
      list.forEach((q) => {
        const t = trackIndex(s.seats[pl], q);
        if (t === null) return;
        const d = (idx - t + 52) % 52;
        if (d >= 1 && d <= 6) n++;
      });
    });
    return n;
  };
  for (const i of moves) {
    const from = s.pieces[me][i];
    const to = from === YARD ? 0 : from + roll;
    const at = trackIndex(seat, to);
    let score = to * 0.5;
    if (to === HOME) score += 80;
    else if (to > 50) score += 35;
    if (from === YARD) score += 55;
    if (at !== null) {
      const hits = s.pieces.some((list, pl) => pl !== me && list.some((q) => trackIndex(s.seats[pl], q) === at));
      if (hits && !SAFE.has(at)) score += 100;
      if (SAFE.has(at)) score += 15;
      else score -= threatAt(at) * 25;
    }
    const fromAt = trackIndex(seat, from);
    if (fromAt !== null && !SAFE.has(fromAt) && threatAt(fromAt) > 0) score += 20;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/** Board squares (col, row) for a piece; yard spots and finished spots are separate. */
export function cellOf(seat: number, p: number): Cell | null {
  if (p >= 0 && p <= 50) return TRACK[(START[seat] + p) % 52];
  if (p > 50 && p < HOME) return HOME_COL[seat][p - 51];
  return null;
}
