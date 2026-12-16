/* Determinism check: play each sim with a bot, then replay the input log and compare. Run: pnpm test:sims */
import { replay } from "../src/games/core/replay";
import type { LoggedInput, Sim } from "../src/games/core/types";
import { BrickStackSim } from "../src/games/brick-stack/sim";
import { TimberSim } from "../src/games/timber/sim";
import { BlockFitSim, N } from "../src/games/block-fit/sim";
import { TapTugSim } from "../src/games/tap-tug/sim";
import { QuickDrawSim } from "../src/games/quick-draw/sim";
import { FourUpSim } from "../src/games/four-up/sim";
import { AirHockeySim, H as HOCKEY_H, W as HOCKEY_W } from "../src/games/air-hockey/sim";
import { afterRoll, applyMove, botPick, legalMoves, newGame, pass } from "../src/games/ludo/logic";
import { move as slMove } from "../src/games/snakes-ladders/logic";
import { createRng } from "../src/lib/play/rng";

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
  {
    name: "tap-tug",
    make: () => new TapTugSim(),
    bot: (_sim: Sim, t: number, seed: number) => (t % 4 === 0 ? { k: "tap", p: 0, t } : t % (4 + (seed % 3)) === 1 ? { k: "tap", p: 1, t } : null),
  },
  {
    name: "quick-draw",
    make: () => new QuickDrawSim(),
    bot: (sim: Sim, t: number, seed: number) => {
      const s = sim as QuickDrawSim;
      if (s.phase === "armed" && s.phaseTick === 12 + (seed % 7)) return { k: "tap", p: (seed + s.round) % 2, t };
      if (s.phase === "wait" && s.phaseTick === 40 && (seed + s.round) % 5 === 0) return { k: "tap", p: 1, t };
      return null;
    },
  },
  {
    name: "four-up",
    make: () => new FourUpSim(),
    bot: (_sim: Sim, t: number, seed: number) => (t % 10 === 3 ? { k: "drop", a: (t * 7 + seed * 3 + (t >> 4)) % 7, t } : null),
  },
  {
    name: "air-hockey",
    make: () => new AirHockeySim(),
    bot: (sim: Sim, t: number, seed: number) => {
      const s = sim as AirHockeySim;
      const p = t % 2;
      if (t % 4 > 1) return null;
      const mine = p === 0 ? s.puck.y > HOCKEY_H / 2 : s.puck.y < HOCKEY_H / 2;
      const home = p === 0 ? HOCKEY_H - 120 : 120;
      // chase the puck from behind it, aiming slightly off centre
      const aim = ((seed * 13 + t) % 40) - 20;
      const x = mine ? s.puck.x + aim * 0.5 : HOCKEY_W / 2 + aim;
      const y = mine ? s.puck.y + (p === 0 ? 40 : -40) : home;
      return { k: "m", p, x: Math.round(x), y: Math.round(y), t };
    },
  },
];

// Board games are turn-based React games with pure rules: play many bot-only games and check each one ends properly.
{
  let bad = 0;
  for (let g = 0; g < 300; g++) {
    const rng = createRng(g * 31 + 7);
    const n = 2 + (g % 3);
    const seats = n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    const quick = g % 2 === 0;
    let s = newGame(seats, quick ? 2 : 4, quick);
    let turns = 0;
    while (s.winner === null && turns < 5000) {
      turns++;
      const roll = rng.int(6) + 1;
      const r = afterRoll(s, roll);
      s = r.state;
      if (r.forfeit) continue;
      const moves = legalMoves(s, roll);
      if (!moves.length) {
        s = pass(s);
        continue;
      }
      const pick = botPick(s, roll);
      if (!moves.includes(pick)) bad++;
      s = applyMove(s, pick, roll).state;
    }
    if (s.winner === null || !s.pieces[s.winner].every((q) => q === 56)) bad++;
    if (g < 3) console.log(`ludo game ${g}: ${n} players, ${quick ? "quick" : "classic"}, winner ${s.winner} after ${turns} rolls`);
  }
  for (let g = 0; g < 300; g++) {
    const rng = createRng(g * 17 + 3);
    let pos = [0, 0];
    let turn = 0;
    let rolls = 0;
    while (!pos.includes(100) && rolls < 5000) {
      rolls++;
      const roll = rng.int(6) + 1;
      const m = slMove(pos[turn], roll);
      if (m.final < 0 || m.final > 100) bad++;
      pos = pos.map((p, i) => (i === turn ? m.final : p));
      if (roll !== 6) turn = 1 - turn;
    }
    if (!pos.includes(100)) bad++;
    if (g < 3) console.log(`snakes-ladders game ${g}: finished after ${rolls} rolls`);
  }
  if (bad) {
    console.log(`${bad} board game problems`);
    process.exit(1);
  }
}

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
