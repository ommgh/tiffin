/*
  Seeded randomness for game sims. Same seed, same sequence, on every engine:
  only 32-bit integer maths, so a run can be replayed and checked on the server.
*/

/** sfc32: small, fast, good-quality 32-bit PRNG. */
export function createRng(seed: number) {
  let a = 0x9e3779b9;
  let b = 0x243f6a88;
  let c = 0xb7e15162;
  let d = seed >>> 0;
  const next = () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  // warm up so close seeds diverge
  for (let i = 0; i < 12; i++) next();
  return {
    /** float in [0, 1) */
    next,
    /** integer in [0, n) */
    int: (n: number) => Math.floor(next() * n),
    /** float in [lo, hi) */
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)];
    },
    chance: (p: number) => next() < p,
  };
}
export type Rng = ReturnType<typeof createRng>;

/** FNV-1a hash of a string to a 32-bit seed (e.g. a date for the daily puzzle). */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A fresh random seed. Call from an event handler or effect, never during render. */
export function freshSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}
