import { and, asc, desc, eq, gt, gte, sql } from "drizzle-orm";

import type { DB, Tx } from "../db";
import { redemptions, runs, venueMembers, venues, visits } from "../db/schema";
import { createVenue, getVenue } from "./venues";

/*
  What cafe staff do in the console: read and save their venue's settings, see open treat codes
  and confirm them, and read the week's numbers. Every function takes the venue the signed-in
  person belongs to, checked in src/server/http.ts.
*/

export type Membership = { venueId: string; role: "owner" | "staff" };

export async function membershipOf(db: Tx, userId: string): Promise<Membership | null> {
  const [m] = await db
    .select({ venueId: venueMembers.venueId, role: venueMembers.role })
    .from(venueMembers)
    .where(eq(venueMembers.userId, userId))
    .orderBy(asc(venueMembers.createdAt))
    .limit(1);
  return m ?? null;
}

/** A new cafe for someone who just signed up; they become its owner. */
export async function createVenueFor(db: DB, userId: string, o: { name: string; area: string }) {
  return db.transaction(async (tx) => {
    const existing = await membershipOf(tx, userId);
    if (existing) return (await getVenue(tx, existing.venueId))!;
    const v = await createVenue(tx, o);
    await tx.insert(venueMembers).values({ userId, venueId: v.row.id, role: "owner" });
    return v;
  });
}

export type OpenCode = { id: string; code: string; name: string; cost: number; createdAt: number; expiresAt: number };

export async function openCodes(db: Tx, venueId: string, now = new Date()): Promise<OpenCode[]> {
  const rows = await db
    .select()
    .from(redemptions)
    .where(and(eq(redemptions.venueId, venueId), eq(redemptions.status, "active"), gt(redemptions.expiresAt, now)))
    .orderBy(desc(redemptions.createdAt));
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, cost: r.cost, createdAt: r.createdAt.getTime(), expiresAt: r.expiresAt.getTime() }));
}

export type Confirmed = { id: string; code: string; name: string; cost: number; confirmedAt: number };

export async function recentConfirmed(db: Tx, venueId: string): Promise<Confirmed[]> {
  const rows = await db
    .select()
    .from(redemptions)
    .where(and(eq(redemptions.venueId, venueId), eq(redemptions.status, "used")))
    .orderBy(desc(redemptions.confirmedAt))
    .limit(8);
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, cost: r.cost, confirmedAt: (r.confirmedAt ?? r.createdAt).getTime() }));
}

/** Confirm a guest's 4-digit code at the counter. One update, so a code can only be used once. */
export async function confirmCode(db: Tx, venueId: string, code: string, staffId: string, now = new Date()) {
  const c = String(code ?? "").replace(/\D/g, "");
  if (c.length !== 4) return { ok: false as const, reason: "Codes are 4 digits." };
  const [r] = await db
    .update(redemptions)
    .set({ status: "used", confirmedAt: now, confirmedBy: staffId })
    .where(and(eq(redemptions.venueId, venueId), eq(redemptions.code, c), eq(redemptions.status, "active"), gt(redemptions.expiresAt, now)))
    .returning();
  if (!r) return { ok: false as const, reason: "No open code matches. It may have expired or been used." };
  return { ok: true as const, redemption: { id: r.id, code: r.code, name: r.name, cost: r.cost, confirmedAt: now.getTime() } };
}

export type Overview = {
  visits: number;
  runs: number;
  treats: number;
  studsSpent: number;
  topGames: { game: string; runs: number }[];
  days: { day: string; visits: number; runs: number }[];
};

/** The last 7 days at the venue. */
export async function overview(db: Tx, venueId: string, now = new Date()): Promise<Overview> {
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const day = (col: unknown) => sql<string>`to_char((${col} at time zone 'Asia/Kolkata')::date, 'YYYY-MM-DD')`;
  const [[v], [r], [t], top, vd, rd] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(visits).where(and(eq(visits.venueId, venueId), gte(visits.startedAt, since))),
    db.select({ n: sql<number>`count(*)::int` }).from(runs).where(and(eq(runs.venueId, venueId), gte(runs.createdAt, since))),
    db
      .select({ n: sql<number>`count(*)::int`, studs: sql<number>`coalesce(sum(${redemptions.cost}), 0)::int` })
      .from(redemptions)
      .where(and(eq(redemptions.venueId, venueId), eq(redemptions.status, "used"), gte(redemptions.createdAt, since))),
    db
      .select({ game: runs.game, runs: sql<number>`count(*)::int` })
      .from(runs)
      .where(and(eq(runs.venueId, venueId), gte(runs.createdAt, since)))
      .groupBy(runs.game)
      .orderBy(desc(sql`count(*)`))
      .limit(5),
    db
      .select({ day: day(visits.startedAt), n: sql<number>`count(*)::int` })
      .from(visits)
      .where(and(eq(visits.venueId, venueId), gte(visits.startedAt, since)))
      .groupBy(sql`1`),
    db
      .select({ day: day(runs.createdAt), n: sql<number>`count(*)::int` })
      .from(runs)
      .where(and(eq(runs.venueId, venueId), gte(runs.createdAt, since)))
      .groupBy(sql`1`),
  ]);
  const days: Overview["days"] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
    days.push({ day: d, visits: vd.find((x) => x.day === d)?.n ?? 0, runs: rd.find((x) => x.day === d)?.n ?? 0 });
  }
  return { visits: v.n, runs: r.n, treats: t.n, studsSpent: t.studs, topGames: top, days };
}

export async function venueSummary(db: Tx, venueId: string) {
  const [v] = await db.select({ id: venues.id, name: venues.name, prefix: venues.prefix }).from(venues).where(eq(venues.id, venueId));
  return v ?? null;
}
