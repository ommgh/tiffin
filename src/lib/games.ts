export type Mode = "solo" | "duo" | "group";

export type Game = {
  id: string;
  name: string;
  mode: Mode;
  players: string;
  blurb: string;
  /** one line shown before you play */
  howTo: string;
};

/** The launch set, from the Tiffin plan doc. */
export const games: Game[] = [
  { id: "brick-stack", name: "Sky Stack", mode: "solo", players: "1 player", blurb: "Drop sliding slabs into a tower. Miss the edge and it gets narrower.", howTo: "Tap to drop the slab. Line it up to keep it wide." },
  { id: "timber", name: "Timber", mode: "solo", players: "1 player", blurb: "Chop the tree left and right, dodge the branches. The bar drains faster as you climb.", howTo: "Tap left or right to chop. Don't stand under a branch." },
  { id: "block-fit", name: "Block Fit", mode: "solo", players: "1 player", blurb: "Fit shapes on the board and clear full lines. Three minutes a round.", howTo: "Drag shapes onto the board. Fill a row or column to clear it." },
  { id: "daily-brick", name: "Daily Blocks", mode: "solo", players: "1 player", blurb: "One puzzle a day, the same 24 shapes for everyone. Compare scores with the table.", howTo: "Today's 24 shapes, the same for everyone. Clear as many lines as you can." },
  { id: "air-hockey", name: "Air Hockey", mode: "duo", players: "2 players", blurb: "One phone, two paddles. First to 5 goals wins.", howTo: "Phone flat between you. Drag your paddle and hit the puck into their goal." },
  { id: "tap-tug", name: "Tap Tug", mode: "duo", players: "2 players", blurb: "One phone, two thumbs. Tap faster to pull the rope to your side.", howTo: "Put the phone flat between you. Tap your half as fast as you can." },
  { id: "quick-draw", name: "Quick Draw", mode: "duo", players: "2 players", blurb: "Wait for the signal, then tap first. Jump the gun and you lose.", howTo: "Phone flat between you. Wait for the signal, then tap your half first." },
  { id: "four-up", name: "Four Up", mode: "duo", players: "2 players", blurb: "Drop discs into the grid. Four in a row before your friend wins it.", howTo: "Take turns dropping discs. Four in a row, any direction, wins." },
  { id: "ludo", name: "Ludo", mode: "group", players: "2 to 4 players", blurb: "The board game everyone knows. Roll, race your pieces home, knock friends back to start.", howTo: "Pass the phone round. Roll, then tap a piece to move it. Quick mode is 2 pieces each." },
  { id: "snakes-ladders", name: "Snakes & Ladders", mode: "group", players: "2 to 4 players", blurb: "Climb the ladders, slide down the snakes, first to 100 wins.", howTo: "Pass the phone round and tap Roll. A six rolls again." },
];

export const gameById = (id: string) => games.find((g) => g.id === id) ?? null;

export const modeTone = { solo: "blue", duo: "coral", group: "yellow" } as const;
