import airHockey from "@/games/air-hockey";
import blockFit from "@/games/block-fit";
import brickStack from "@/games/brick-stack";
import type { GameModule } from "@/games/core/types";
import dailyBrick from "@/games/daily-brick";
import fourUp from "@/games/four-up";
import ludo from "@/games/ludo";
import quickDraw from "@/games/quick-draw";
import snakesLadders from "@/games/snakes-ladders";
import tapTug from "@/games/tap-tug";
import timber from "@/games/timber";

/*
  Every game, for the web view only (never import this from native code: it brings in pixi.js). The web
  app's src/games/registry.ts loads them on demand; here they are all in the app already, and Metro's
  dev server can't serve on-demand files from outside this folder.
*/
export const modules: Record<string, GameModule> = {
  "brick-stack": brickStack as GameModule,
  timber: timber as GameModule,
  "block-fit": blockFit as GameModule,
  "daily-brick": dailyBrick as GameModule,
  "tap-tug": tapTug as GameModule,
  "quick-draw": quickDraw as GameModule,
  "four-up": fourUp as GameModule,
  "air-hockey": airHockey as GameModule,
  ludo,
  "snakes-ladders": snakesLadders,
};
