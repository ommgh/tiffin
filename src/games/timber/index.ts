import type { PixiGame } from "../core/types";
import { TimberSim, type TimberEvent } from "./sim";
import { TimberView } from "./view";

const game: PixiGame<TimberSim, TimberEvent> = {
  kind: "pixi",
  createSim: () => new TimberSim(),
  createView: () => new TimberView(),
  backdrop: "scene",
  scoreLabel: "chops",
  overDelay: 1500,
};
export default game;
