import { and, eq, gt, isNull } from "drizzle-orm";
import { randomBytes } from "node:crypto";

import { AirHockeySim } from "@/games/air-hockey/sim";
import { BlockFitSim } from "@/games/block-fit/sim";
import { BrickStackSim } from "@/games/brick-stack/sim";
import { TICK_MS, type GameResult, type LoggedInput, type Sim } from "@/games/core/types";
import { FourUpSim } from "@/games/four-up/sim";
import { QuickDrawSim } from "@/games/quick-draw/sim";
import { TapTugSim } from "@/games/tap-tug/sim";
import { TimberSim } from "@/games/timber/sim";
import { gameById } from "@/lib/games";
import { hashSeed } from "@/lib/play/rng";

import type { Tx } from "../db";
import { runTickets } from "../db/schema";
import { newId } from "./crypto";

/*
  Score checks. The phone no longer decides its own score.

  1. Ticket. When a game starts, the server issues a ticket with the seed. A finished run must
     bring the ticket back, once, within an hour. No ticket, no studs and no leaderboard.
  2. Replay. Every canvas game is a deterministic sim (src/games/core/types.ts), so the server
     re-runs the seed and the input log and takes its own score, ignoring the one the phone sent.
  3. Time played. A run can't finish faster than its sim ticks take in real time, so a bot can't
     play a perfect game offline and post it a second later.

  Pass-the-phone board games (Ludo, Snakes & Ladders) aren't sims; they need the ticket and a
  minimum time, and have no personal bests or boards.
*/

const SIMS: Record<string, () => Sim> = {
  "brick-stack": () => new BrickStackSim(),
  timber: () => new TimberSim(),
  "block-fit": () => new BlockFitSim(),
  "daily-brick": () => new BlockFitSim(true),
  "air-hockey": () => new AirHockeySim(),
  "tap-tug": () => new TapTugSim(),
  "quick-draw": () => new QuickDrawSim(),
  "four-up": () => new FourUpSim(),
};

export const isReplayable = (game: string) => game in SIMS;

/** Daily puzzles share one seed for the day, in India. */
const DAILY = new Set(["daily-brick"]);
export function dailySeed(now: Date) {
  const t = new Date(now.getTime() + 330 * 60_000);
  const d = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
  return hashSeed(`daily:${d}`);
}

const TICKET_MS = 60 * 60_000;
/** an hour of play at most */
const MAX_TICKS = 60 * 60 * 60;
const MAX_INPUTS = 40_000;
/** board games: the least time a round can take */
const MIN_BOARD_GAME_MS = 20_000;
/** room for timer drift between the phone's ticks and the server's clock */
const TIME_SLACK = 0.9;
const TIME_GRACE_MS = 1500;

export async function issueTicket(tx: Tx, userId: string, game: string, now = new Date()) {
  if (!gameById(game)) return null;
  const seed = DAILY.has(game) ? dailySeed(now) : randomBytes(4).readUInt32BE(0);
  const id = newId("tk");
  await tx.insert(runTickets).values({ id, playerId: userId, game, seed, issuedAt: now });
  return { ticket: id, seed };
}

export type CheckedRun = { checked: true; score: number; won: boolean | null; ticks: number; inputs: number; note: string | null } | { checked: false; note: string };

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);

/** The input log as the host recorded it, or null if it isn't one. */
function parseInputs(raw: unknown): LoggedInput[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_INPUTS) return null;
  const out: LoggedInput[] = [];
  let last = 0;
  for (const r of raw) {
    if (!r || typeof r !== "object") return null;
    const e = r as Record<string, unknown>;
    if (!Number.isInteger(e.t) || (e.t as number) < last || (e.t as number) > MAX_TICKS) return null;
    if (typeof e.k !== "string" || e.k.length > 16) return null;
    const ev: LoggedInput = { t: e.t as number, k: e.k };
    for (const f of ["x", "y", "p", "a", "b"] as const) {
      if (e[f] === undefined) continue;
      if (!num(e[f])) return null;
      ev[f] = e[f] as number;
    }
    last = ev.t;
    out.push(ev);
  }
  return out;
}

function replay(make: () => Sim, seed: number, inputs: LoggedInput[]): { result: GameResult; ticks: number; over: boolean } {
  const sim = make();
  sim.init(seed);
  let i = 0;
  while (!sim.over && sim.tick < MAX_TICKS) {
    while (i < inputs.length && inputs[i].t <= sim.tick) {
      const { t: _t, ...e } = inputs[i++];
      void _t;
      sim.input(e);
    }
    if (sim.over) break;
    sim.step();
    sim.drain();
  }
  return { result: sim.result(), ticks: sim.tick, over: sim.over };
}

/**
  Check a finished run and use up its ticket. Returns the server's own score, or why the run
  doesn't count. Call inside the run's transaction so the ticket is spent with it.
*/
export async function checkRun(
  tx: Tx,
  userId: string,
  game: string,
  raw: { ticket?: unknown; seed?: unknown; inputs?: unknown; score?: unknown; won?: unknown },
  now = new Date(),
): Promise<CheckedRun> {
  if (typeof raw.ticket !== "string") return { checked: false, note: "no-ticket" };
  const [t] = await tx
    .update(runTickets)
    .set({ usedAt: now })
    .where(
      and(
        eq(runTickets.id, raw.ticket),
        eq(runTickets.playerId, userId),
        eq(runTickets.game, game),
        isNull(runTickets.usedAt),
        gt(runTickets.issuedAt, new Date(now.getTime() - TICKET_MS)),
      ),
    )
    .returning();
  if (!t) return { checked: false, note: "bad-ticket" };
  if (Number(raw.seed) !== t.seed) return { checked: false, note: "seed-mismatch" };
  const elapsed = now.getTime() - t.issuedAt.getTime();

  const make = SIMS[game];
  if (!make) {
    if (elapsed < MIN_BOARD_GAME_MS) return { checked: false, note: "too-fast" };
    const score = num(raw.score) ? Math.max(0, Math.round(raw.score as number)) : 0;
    const won = raw.won === true ? true : raw.won === false ? false : null;
    return { checked: true, score, won, ticks: 0, inputs: 0, note: null };
  }

  const inputs = parseInputs(raw.inputs);
  if (!inputs) return { checked: false, note: "bad-inputs" };
  const r = replay(make, t.seed, inputs);
  if (!r.over) return { checked: false, note: "not-finished" };
  if (elapsed < r.ticks * TICK_MS * TIME_SLACK - TIME_GRACE_MS) return { checked: false, note: "too-fast" };
  const claimed = num(raw.score) ? Math.round(raw.score as number) : null;
  return {
    checked: true,
    score: Math.max(0, Math.round(r.result.score)),
    won: r.result.won ?? null,
    ticks: r.ticks,
    inputs: inputs.length,
    // the phone and the server disagreed; the server's score stands
    note: claimed !== null && claimed !== Math.round(r.result.score) ? `score-differs:${claimed}` : null,
  };
}

/** Words for the guest when a run didn't count. */
export function noteForGuest(note: string): string {
  switch (note) {
    case "no-ticket":
    case "bad-ticket":
    case "seed-mismatch":
      return "This round didn't count, because it didn't start with the server. Check your connection and play again.";
    case "too-fast":
      return "This round finished faster than it could be played, so it didn't count.";
    default:
      return "We couldn't check this round, so it didn't count. Play again to earn studs.";
  }
}
