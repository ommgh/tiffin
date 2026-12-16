import type { PixiGame } from "../core/types";
import { QuickDrawSim, type DrawEvent } from "./sim";
import { QuickDrawView } from "./view";

const game: PixiGame<QuickDrawSim, DrawEvent> = {
  kind: "pixi",
  createSim: () => new QuickDrawSim(),
  createView: () => new QuickDrawView(),
  backdrop: "scene",
  hideScore: true,
  overDelay: 2000,
};
export default game;
