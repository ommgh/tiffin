import type { GameModule } from "./core/types";

/** Each game loads on demand, so the home screen stays light. */
export const loaders: Record<string, () => Promise<{ default: GameModule }>> = {
  "brick-stack": () => import("./brick-stack") as Promise<{ default: GameModule }>,
  timber: () => import("./timber") as Promise<{ default: GameModule }>,
  "block-fit": () => import("./block-fit") as Promise<{ default: GameModule }>,
  "daily-brick": () => import("./daily-brick") as Promise<{ default: GameModule }>,
  "tap-tug": () => import("./tap-tug") as Promise<{ default: GameModule }>,
  "quick-draw": () => import("./quick-draw") as Promise<{ default: GameModule }>,
  "four-up": () => import("./four-up") as Promise<{ default: GameModule }>,
  "air-hockey": () => import("./air-hockey") as Promise<{ default: GameModule }>,
  ludo: () => import("./ludo") as Promise<{ default: GameModule }>,
  "snakes-ladders": () => import("./snakes-ladders") as Promise<{ default: GameModule }>,
};

export const isPlayable = (id: string) => id in loaders;
