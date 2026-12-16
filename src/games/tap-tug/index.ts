import type { PixiGame } from "../core/types";
import { TapTugSim, type TugEvent } from "./sim";
import { TapTugView } from "./view";

const game: PixiGame<TapTugSim, TugEvent> = {
  kind: "pixi",
  createSim: () => new TapTugSim(),
  createView: () => new TapTugView(),
  backdrop: "scene",
  hideScore: true,
  overDelay: 2200,
};
export default game;
