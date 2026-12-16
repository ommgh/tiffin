import type { PixiGame } from "../core/types";
import { AirHockeySim, type HockeyEvent } from "./sim";
import { AirHockeyView } from "./view";

const game: PixiGame<AirHockeySim, HockeyEvent> = {
  kind: "pixi",
  createSim: () => new AirHockeySim(),
  createView: () => new AirHockeyView(),
  backdrop: "scene",
  hideScore: true,
  overDelay: 2200,
};
export default game;
