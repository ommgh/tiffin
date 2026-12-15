/* Determinism check: play each sim with a bot, then replay the input log and compare. Run: pnpm test:sims */
import { replay } from "../src/games/core/replay";
import type { LoggedInput, Sim } from "../src/games/core/types";
import { BrickStackSim } from "../src/games/brick-stack/sim";
import { TimberSim } from "../src/games/timber/sim";
import { BlockFitSim, N } from "../src/games/block-fit/sim";

type Bot = (sim: Sim, tick: number, seed: number) => LoggedInput | null;
const cases: { name: string; make: () => Sim; bot: Bot }[] = [
  {
    name: "brick-stack",
    make: () => new BrickStackSim(),
    bot: (sim, t, seed) => {
      const s = sim as BrickStackSim;
      const top = s.layers[s.layers.length - 1];
      const c = s.curCenter();
      const d = s.cur.axis === 0 ? c.cx - top.cx : c.cz - top.cz;
      const aim = ((seed + s.layers.length * 7) % 9) / 30 - 0.13;
      return Math.abs(d - aim) < s.speed * 0.6 && t % 2 === 0 ? { k: "tap", t } : null;
    },
  },
  {
    name: "timber",
    make: () => new TimberSim(),
    bot: (sim, t, seed) => {
      const s = sim as TimberSim;
      if (t % (6 + (seed % 5)) !== 0 || s.chops > 120 + seed * 3) return null;
      const safe = ([-1, 1] as const).filter((d) => s.segments[0].branch !== d && s.segments[1].branch !== d);
      const pick = safe.length ? safe[(t >> 3) % safe.length] : s.segments[0].branch === -1 ? 1 : -1;
      return { k: "tap", a: pick, t };
    },
  },
  ...[false, true].map((daily) => ({
    name: daily ? "daily-brick" : "block-fit",
    make: () => new BlockFitSim(daily),
    bot: (sim: Sim, t: number) => {
      const s = sim as BlockFitSim;
      if (t % 20 !== 5) return null;
      for (let slot = 0; slot < 3; slot++) {
        const p = s.tray[slot];
        if (!p) continue;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.fits(p.shape, x, y)) return { k: "place", a: slot, x, y, t };
      }
      return null;
    },
  })),
];

let failed = 0;
for (const c of cases) {
  for (let seed = 1; seed <= 25; seed++) {
    const sim = c.make();
    sim.init(seed * 7919);
    const log: LoggedInput[] = [];
    while (!sim.over && sim.tick < 60 * 180) {
      const e = c.bot(sim, sim.tick, seed);
      if (e) {
        log.push(e);
        const { t: _t, ...ev } = e;
        void _t;
        sim.input(ev);
      }
      if (sim.over) break;
      sim.step();
      sim.drain();
    }
    const a = sim.result();
    const b = replay(c.make, seed * 7919, log);
    const ok = JSON.stringify(a) === JSON.stringify(b);
    if (!ok) failed++;
    if (seed <= 3 || !ok) console.log(`${c.name} seed ${seed}: score ${a.score} replay ${b.score} ${ok ? "ok" : "MISMATCH"}`);
  }
}
console.log(failed ? `${failed} mismatches` : "all replays match");
process.exit(failed ? 1 : 0);
