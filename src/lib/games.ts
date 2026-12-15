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
  { id: "brick-stack", name: "Brick Stack", mode: "solo", players: "1 player", blurb: "Drop sliding bricks into a tower. Miss the edge and it gets narrower.", howTo: "Tap to drop the brick. Line it up to keep it wide." },
  { id: "timber", name: "Timber", mode: "solo", players: "1 player", blurb: "Knock out bricks left and right, dodge the plates. The bar drains faster as you climb.", howTo: "Tap left or right to knock out the bottom brick. Don't stand under a plate." },
  { id: "block-fit", name: "Block Fit", mode: "solo", players: "1 player", blurb: "Fit shapes on the plate and clear full lines. Three minutes a round.", howTo: "Drag shapes onto the plate. Fill a row or column to clear it." },
  { id: "daily-brick", name: "Daily Brick", mode: "solo", players: "1 player", blurb: "One puzzle a day, the same 24 shapes for everyone. Compare scores with the table.", howTo: "Today's 24 shapes, the same for everyone. Clear as many lines as you can." },
  { id: "tap-tug", name: "Tap Tug", mode: "duo", players: "2 players", blurb: "One phone, two thumbs. Tap faster to pull the rope to your side.", howTo: "Put the phone flat between you. Tap your half as fast as you can." },
  { id: "quick-draw", name: "Quick Draw", mode: "duo", players: "2 players", blurb: "Wait for the signal, then tap first. Jump the gun and you lose.", howTo: "Phone flat between you. Wait for the bell, then tap your half first." },
  { id: "four-up", name: "Four Up", mode: "duo", players: "2 players", blurb: "Drop bricks into the grid. Four in a row before your friend wins it.", howTo: "Take turns dropping bricks. Four in a row, any direction, wins." },
  { id: "imposter", name: "Imposter", mode: "group", players: "3 to 8 players", blurb: "Everyone gets the same word except one. Talk it through, then vote.", howTo: "Pass the phone round. Everyone sees the word, except the imposter." },
  { id: "most-likely-to", name: "Most Likely To", mode: "group", players: "3 to 10 players", blurb: "Who at the table is most likely to…? Read the card out, then everyone points at once.", howTo: "Read the card out, count to three, and everyone points at once." },
];

export const gameById = (id: string) => games.find((g) => g.id === id) ?? null;

export const modeTone = { solo: "blue", duo: "coral", group: "yellow" } as const;
