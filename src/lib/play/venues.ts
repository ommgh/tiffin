/*
  Demo venue data. Until the console and the database exist, the player app runs against this one demo
  cafe so the whole flow (scan, play, earn, redeem) works end to end. Swap for an API call later.
*/

export type Reward = { id: string; name: string; note: string; cost: number; tone: "blue" | "yellow" | "coral" };

export type Venue = {
  id: string;
  name: string;
  area: string;
  /** table code prefix, e.g. CK for CK07 */
  prefix: string;
  tables: number;
  rewards: Reward[];
};

export const DEMO_VENUE: Venue = {
  id: "copper-kettle",
  name: "Copper Kettle Cafe",
  area: "Demo cafe",
  prefix: "CK",
  tables: 12,
  rewards: [
    { id: "cookie", name: "Choco chip cookie", note: "Fresh from the counter", cost: 120, tone: "yellow" },
    { id: "chai", name: "Cutting chai", note: "Any time, any table", cost: 180, tone: "coral" },
    { id: "fries", name: "Peri peri fries", note: "A side on the house", cost: 260, tone: "yellow" },
    { id: "cold-coffee", name: "Cold coffee", note: "Regular size", cost: 340, tone: "blue" },
    { id: "brownie", name: "Brownie with ice cream", note: "The big one", cost: 480, tone: "coral" },
  ],
};

export const VENUES: Venue[] = [DEMO_VENUE];
export const DEMO_TABLE = "CK07";

/** Parse a table code like "ck07" into its venue and table number. */
export function findTable(code: string): { venue: Venue; table: number; code: string } | null {
  const c = code.trim().toUpperCase();
  for (const v of VENUES) {
    if (!c.startsWith(v.prefix)) continue;
    const n = Number(c.slice(v.prefix.length));
    if (Number.isInteger(n) && n >= 1 && n <= v.tables) return { venue: v, table: n, code: `${v.prefix}${String(n).padStart(2, "0")}` };
  }
  return null;
}

export function venueById(id: string | null | undefined): Venue | null {
  return VENUES.find((v) => v.id === id) ?? null;
}
