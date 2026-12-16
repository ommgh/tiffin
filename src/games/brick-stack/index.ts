import type { PixiGame } from "../core/types";
import { BrickStackSim, type StackEvent } from "./sim";
import { BrickStackView } from "./view";

const game: PixiGame<BrickStackSim, StackEvent> = {
  kind: "pixi",
  createSim: () => new BrickStackSim(),
  createView: () => new BrickStackView(),
  backdrop: "scene",
  scoreLabel: "floors",
  overDelay: 1900,
};
export default game;
