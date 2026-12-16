import type { PixiGame } from "../core/types";
import { BlockFitSim, type FitEvent } from "./sim";
import { BlockFitView } from "./view";

const game: PixiGame<BlockFitSim, FitEvent> = {
  kind: "pixi",
  createSim: () => new BlockFitSim(),
  createView: () => new BlockFitView(),
  backdrop: "scene",
  scoreLabel: "points",
  overDelay: 1400,
};
export default game;
