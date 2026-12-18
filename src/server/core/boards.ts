import { and, eq, sql } from "drizzle-orm";

import { games } from "@/lib/games";

import type { Tx } from "../db";
import { BOARD_DEFAULT, prizeClaims, venues, type BoardJson } from "../db/schema";
import { guestName } from "./spend";

/*
  Monthly leaderboards per cafe. Each solo game has a board of best scores, and "overall" ranks
  studs earned from games. Only checked runs (core/checks.ts) from verified visits count, so the presence and score checks hold.
  The cafe can set a prize for the top few each month; staff hand it over in person and mark it
  given in the console. Every finished game still pays its few capped studs as before.
*/

export const OVERALL = "overall";
/** Solo games have personal scores worth ranking; duo and board games don't. */
export const BOARD_GAMES = games.filter((g) => g.mode === "solo").map((g) => g.id);
export const isBoard = (id: string) => id === OVERALL || BOARD_GAMES.includes(id);

const IST = 330 * 60_000;

/** "2026-12" for the month a moment falls in, in India. */
export function monthOf(d: Date): string {
  const t = new Date(d.getTime() + IST);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function prevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

function monthRange(month: string): [Date, Date] {
  const [y, m] = month.split("-").map(Number);
  return [new Date(Date.UTC(y, m - 1, 1) - IST), new Date(Date.UTC(y, m, 1) - IST)];
}

export function sanitizeBoard(raw: unknown): BoardJson {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const w = Number(r.winners);
  return {
    on: r.on === true,
    prize: (typeof r.prize === "string" ? r.prize : "").trim().slice(0, 48),
    winners: Number.isFinite(w) ? Math.round(Math.min(5, Math.max(1, w))) : BOARD_DEFAULT.winners,
  };
}

export async function saveBoard(db: Tx, venueId: string, raw: unknown) {
  const b = sanitizeBoard(raw);
  await db.update(venues).set({ board: b }).where(eq(venues.id, venueId));
  return b;
}

export type BoardRow = { position: number; playerId: string; name: string; score: number };

/** The ranked rows for one board and month, best first. */
async function ranked(db: Tx, venueId: string, game: string, month: string) {
  const [from, to] = monthRange(month);
  const score = game === OVERALL ? sql`sum(r.studs)::int` : sql`max(r.score)::int`;
  const gameFilter = game === OVERALL ? sql`` : sql`and r.game = ${game}`;
  const res = await db.execute(sql`
    with s as (
      select r.player_id, ${score} as score, min(r.created_at) as first_at
      from runs r join visits v on v.id = r.visit_id
      where r.venue_id = ${venueId} and v.verified and r.checked and r.created_at >= ${from} and r.created_at < ${to} ${gameFilter}
      group by r.player_id
    )
    select s.player_id, s.score, u.name, u.is_anonymous,
           row_number() over (order by s.score desc, s.first_at asc)::int as position
    from s join "user" u on u.id = s.player_id
    where s.score > 0
    order by position
  `);
  return (res.rows as { player_id: string; score: number; name: string; is_anonymous: boolean | null; position: number }[]).map(
    (r): BoardRow => ({ position: r.position, playerId: r.player_id, name: guestName({ id: r.player_id, name: r.name, isAnonymous: r.is_anonymous }), score: r.score }),
  );
}

export type GuestBoard = {
  month: string;
  game: string;
  top: { position: number; name: string; score: number; me: boolean }[];
  me: { position: number; score: number } | null;
  /** the five rows around the guest when they're outside the top 10 */
  near: { position: number; name: string; score: number; me: boolean }[];
};

export async function guestBoard(db: Tx, venueId: string, game: string, month: string, me: string): Promise<GuestBoard> {
  const rows = await ranked(db, venueId, game, month);
  const mine = rows.find((r) => r.playerId === me) ?? null;
  const strip = (r: BoardRow) => ({ position: r.position, name: r.name, score: r.score, me: r.playerId === me });
  const top = rows.slice(0, 10).map(strip);
  const near = mine && mine.position > 10 ? rows.slice(Math.max(10, mine.position - 3), mine.position + 2).map(strip) : [];
  return { month, game, top, me: mine ? { position: mine.position, score: mine.score } : null, near };
}

/** The guest's places in last month's prize spots, and whether the cafe handed them over. */
export async function myWins(db: Tx, venueId: string, me: string, now = new Date()) {
  const [v] = await db.select({ board: venues.board }).from(venues).where(eq(venues.id, venueId));
  const b = sanitizeBoard(v?.board);
  if (!b.on || !b.prize) return [];
  const month = prevMonth(monthOf(now));
  const claims = await db.select().from(prizeClaims).where(and(eq(prizeClaims.venueId, venueId), eq(prizeClaims.month, month)));
  const out: { game: string; position: number; month: string; prize: string; given: boolean }[] = [];
  for (const g of [OVERALL, ...BOARD_GAMES]) {
    const rows = (await ranked(db, venueId, g, month)).slice(0, b.winners);
    const mine = rows.find((r) => r.playerId === me);
    if (mine) out.push({ game: g, position: mine.position, month, prize: b.prize, given: claims.some((c) => c.game === g && c.rank === mine.position) });
  }
  return out;
}

export type ConsoleBoard = {
  game: string;
  rows: { position: number; name: string; tag: string; score: number; given: boolean }[];
};

/** Every board for a month, with the prize spots and which prizes were handed over. */
export async function consoleBoards(db: Tx, venueId: string, month: string, depth: number) {
  const claims = await db.select().from(prizeClaims).where(and(eq(prizeClaims.venueId, venueId), eq(prizeClaims.month, month)));
  const out: ConsoleBoard[] = [];
  for (const g of [OVERALL, ...BOARD_GAMES]) {
    const rows = (await ranked(db, venueId, g, month)).slice(0, depth);
    out.push({
      game: g,
      rows: rows.map((r) => ({
        position: r.position,
        name: r.name,
        tag: r.playerId.slice(-4).toUpperCase(),
        score: r.score,
        given: claims.some((c) => c.game === g && c.rank === r.position),
      })),
    });
  }
  return out;
}

/** Staff hand over a prize for a month that has ended. */
export async function givePrize(db: Tx, venueId: string, staffId: string, month: unknown, game: unknown, position: unknown, now = new Date()) {
  if (!isMonth(month) || typeof game !== "string" || !isBoard(game)) return { ok: false as const, reason: "That board doesn't exist." };
  if (month >= monthOf(now)) return { ok: false as const, reason: "Prizes go out once the month has ended." };
  const [v] = await db.select({ board: venues.board }).from(venues).where(eq(venues.id, venueId));
  const b = sanitizeBoard(v?.board);
  const pos = Number(position);
  if (!Number.isInteger(pos) || pos < 1 || pos > b.winners) return { ok: false as const, reason: "Only the prize places get a prize." };
  const row = (await ranked(db, venueId, game, month)).find((r) => r.position === pos);
  if (!row) return { ok: false as const, reason: "Nobody holds that place." };
  await db
    .insert(prizeClaims)
    .values({ venueId, month, game, rank: pos, playerId: row.playerId, prize: b.prize || "Prize", claimedAt: now, claimedBy: staffId })
    .onConflictDoNothing();
  return { ok: true as const };
}
