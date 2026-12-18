import type { Award } from "./economy";
import type { Earning, Venue } from "./venue-model";

/*
  Shapes the player API sends back. Shared by the server (src/server/core/players.ts) and the
  client store, so both sides agree on one PlayerState.
*/

export type LedgerEntry = { at: number; venueId: string; studs: number; reason: string };
export type Visit = { id: string; venueId: string; table: string; startedAt: number; expiresAt: number; playEarned: number; bestsPaid: string[] };
export type RunRecord = {
  id: string;
  game: string;
  at: number;
  score: number;
  seed: number;
  ticks: number;
  inputs: number;
  venueId: string | null;
  studs: number;
  best: boolean;
};
export type Redemption = {
  id: string;
  venueId: string;
  rewardId: string;
  name: string;
  cost: number;
  code: string;
  createdAt: number;
  expiresAt: number;
  status: "active" | "used" | "expired";
};
export type VenueStats = { studs: number; visits: number; weeks: string[]; streakPaid: Record<string, string> };

/** What the player app needs to know about a venue: its guest-facing menu and rules. */
export type VenueInfo = { venue: Venue; gamesOff: string[]; earning: Earning; demo: boolean };

/** The player's state as the server keeps it. Device-only settings (sound, motion) are added on the phone. */
export type ServerPlayerState = {
  guestId: string;
  name: string;
  venues: Record<string, VenueStats>;
  visit: Visit | null;
  bests: Record<string, number>;
  runs: RunRecord[];
  ledger: LedgerEntry[];
  redemptions: Redemption[];
  venueInfo: Record<string, VenueInfo>;
  /** google: whether "Sign in with Google" is switched on for this site */
  account: { isGuest: boolean; email: string | null; google: boolean };
};

export type CheckInResponse =
  | { ok: true; fresh: boolean; awards: Award[]; venueId: string; table: string; state: ServerPlayerState }
  | { ok: false; reason: string };
export type RunResponse = { awards: Award[]; isBest: boolean; prevBest: number | null; practice: boolean; state: ServerPlayerState };
export type RedeemResponse = { ok: true; redemption: Redemption; state: ServerPlayerState } | { ok: false; reason: string };
