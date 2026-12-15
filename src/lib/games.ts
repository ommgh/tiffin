export type Mode = "solo" | "duo" | "group";

export type Game = {
  name: string;
  mode: Mode;
  players: string;
  blurb: string;
};

/** The launch set, from the Tiffin plan doc. */
export const games: Game[] = [
  { name: "Brick Stack", mode: "solo", players: "1 player", blurb: "Drop sliding bricks into a tower. Miss the edge and it gets narrower." },
  { name: "Timber", mode: "solo", players: "1 player", blurb: "Chop left, chop right, dodge the branches. The clock keeps getting faster." },
  { name: "Block Fit", mode: "solo", players: "1 player", blurb: "Fit shapes on the board and clear full lines. No timer, no rush." },
  { name: "Daily Brick", mode: "solo", players: "1 player", blurb: "One puzzle a day, the same for everyone. Compare grids with the table." },
  { name: "Tap Tug", mode: "duo", players: "2 players", blurb: "One phone, two thumbs. Tap faster to pull the rope to your side." },
  { name: "Quick Draw", mode: "duo", players: "2 players", blurb: "Wait for the signal, then tap first. Jump the gun and you lose." },
  { name: "Four Up", mode: "duo", players: "2 players", blurb: "Drop bricks into the grid. Four in a row before your friend wins it." },
  { name: "Imposter", mode: "group", players: "3 to 8 players", blurb: "Everyone gets the same word except one. Talk it through, then vote." },
  { name: "Most Likely To", mode: "group", players: "3 to 10 players", blurb: "Who at the table is most likely to…? Vote on every phone, reveal together." },
];

export const modeArt: Record<Mode, "blue" | "coral" | "yellow"> = {
  solo: "blue",
  duo: "coral",
  group: "yellow",
};
