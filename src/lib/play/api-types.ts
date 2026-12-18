import type { Award } from "./economy";
import type { Earning, Venue } from "./venue-model";

/*
  Shapes the player API sends back. Shared by the server (src/server/core/players.ts) and the
  client store, so both sides agree on one PlayerState.
*/

export type LedgerEntry = { at: number; venueId: string; studs: number; reason: string };
/** verified: passed the cafe's location check (always true on the device and at the demo cafe). Unverified visits pay no studs. */
export type Visit = {
  id: string;
  venueId: string;
  table: string;
  startedAt: number;
  expiresAt: number;
  playEarned: number;
  bestsPaid: string[];
  verified?: boolean;
  /** 4 digits staff type with the bill total to fill the spend card */
  billCode?: string | null;
  /** this visit's bill is already on the card */
  billed?: boolean;
};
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
export type VenueInfo = {
  venue: Venue;
  gamesOff: string[];
  earning: Earning;
  demo: boolean;
  /** the cafe set its map pin, so studs need a check-in from inside the cafe */
  needsLocation?: boolean;
  /** guests sign in before swapping studs (every cafe but the demo) */
  needsSignIn?: boolean;
  /** the cafe's spend card, when switched on. headStart is the rupees a new card starts with. */
  spendCard?: { threshold: number; reward: string; headStart: number; expiryDays: number } | null;
  /** monthly leaderboard prize, when switched on */
  board?: { prize: string; winners: number } | null;
};

/** progress null: no card yet (or it ran out), so the next bill starts a new one with the head start. */
export type SpendCardState = { progress: number | null; completed: number; lastEntryAt: number };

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
  spend?: Record<string, SpendCardState>;
  /** google: whether "Sign in with Google" is switched on for this site */
  account: { isGuest: boolean; email: string | null; google: boolean };
};

/**
  need: "card" means the QR key is missing or old; "location" means ask the phone for its position
  and send it again (or send skipLocation to play without studs).
*/
export type CheckInResponse =
  | { ok: true; fresh: boolean; awards: Award[]; venueId: string; table: string; verified: boolean; distance: number | null; state: ServerPlayerState }
  | { ok: false; reason: string; need?: "card" | "location"; venueName?: string };
/** score is the server's own (from replaying the inputs); notice says why a run didn't count. */
export type RunResponse = {
  awards: Award[];
  isBest: boolean;
  prevBest: number | null;
  practice: boolean;
  score: number;
  notice: string | null;
  state: ServerPlayerState;
};
export type StartResponse = { ticket: string; seed: number };
export type RedeemResponse = { ok: true; redemption: Redemption; state: ServerPlayerState } | { ok: false; reason: string; need?: "signin" };
