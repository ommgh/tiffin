import type { GameResult, LoggedInput, Sim } from "./types";

/** Re-run a sim from its seed and input log. The server uses this to check a score. */
export function replay(createSim: () => Sim, seed: number, inputs: LoggedInput[], maxTicks = 60 * 60 * 10): GameResult {
  const sim = createSim();
  sim.init(seed);
  let i = 0;
  while (!sim.over && sim.tick < maxTicks) {
    while (i < inputs.length && inputs[i].t <= sim.tick) {
      const { t: _t, ...e } = inputs[i++];
      void _t;
      sim.input(e);
    }
    if (sim.over) break;
    sim.step();
    sim.drain();
  }
  return sim.result();
}
