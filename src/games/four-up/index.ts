import type { PixiGame } from "../core/types";
import { FourUpSim, type FourEvent } from "./sim";
import { FourUpView } from "./view";

const game: PixiGame<FourUpSim, FourEvent> = {
  kind: "pixi",
  createSim: () => new FourUpSim(),
  createView: () => new FourUpView(),
  backdrop: "plain",
  hideScore: true,
  overDelay: 2300,
};
export default game;
