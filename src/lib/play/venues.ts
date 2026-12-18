/*
  Demo venue data. Until the database exists, the player app runs against this one demo
  cafe so the whole flow (scan, play, earn, redeem) works end to end. Swap for an API call later.
*/

import { applyConfig, DEMO_VENUE, loadVenueConfig, type Venue } from "./venue-config";

export { DEMO_VENUE };
export type { Reward, Venue } from "./venue-config";

export const VENUES: Venue[] = [DEMO_VENUE];

/** Venues with each cafe's console settings applied (on this device until the database exists). */
function live(): Venue[] {
  return VENUES.map((v) => (v.id === DEMO_VENUE.id ? applyConfig(v, loadVenueConfig()) : v));
}
export const DEMO_TABLE = "CK07";

/** Parse a table code like "ck07" into its venue and table number. */
export function findTable(code: string): { venue: Venue; table: number; code: string } | null {
  const c = code.trim().toUpperCase();
  for (const v of live()) {
    if (!c.startsWith(v.prefix)) continue;
    const n = Number(c.slice(v.prefix.length));
    if (Number.isInteger(n) && n >= 1 && n <= v.tables) return { venue: v, table: n, code: `${v.prefix}${String(n).padStart(2, "0")}` };
  }
  return null;
}

export function venueById(id: string | null | undefined): Venue | null {
  return live().find((v) => v.id === id) ?? null;
}
