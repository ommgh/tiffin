import { BlockFitSim, type FitEvent } from "../block-fit/sim";
import { BlockFitView } from "../block-fit/view";
import type { PixiGame } from "../core/types";

/** Daily Blocks: Block Fit with a date seed, so everyone at every cafe gets the same 24 shapes today. */
const game: PixiGame<BlockFitSim, FitEvent> = {
  kind: "pixi",
  createSim: () => new BlockFitSim(true),
  createView: () => new BlockFitView(),
  backdrop: "scene",
  scoreLabel: "points",
  dailySeed: true,
  overDelay: 1400,
};
export default game;
