import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";

import type { DB, Tx } from "../db";
import { SPEND_CARD_DEFAULT, spendCards, spendEntries, user, venues, visits, type SpendCardJson } from "../db/schema";
import { code4, newId } from "./crypto";

/*
  The spend card. Staff type a guest's bill total in the console against the 4-digit bill code on
  the guest's visit card. Rupees fill the card across visits; a full card means a treat the cafe
  picked. Spend is kept as data and never turns into studs, so studs stay unbought.

  Rules: one bill per visit, only during a verified visit at this cafe (the presence checks),
  a per-bill ceiling the cafe sets, and a log the owner can review and void.
  A new card starts with a head start (20% by default), because a card that is already partly
  filled gets finished more often.
*/

export const SPEND_LIMITS = {
  threshold: { min: 100, max: 100_000 },
  headStartPct: { min: 0, max: 50 },
  maxBill: { min: 100, max: 100_000 },
  expiryDays: { min: 0, max: 730 },
};

const clamp = (n: unknown, lo: number, hi: number, d: number) => {
  const x = typeof n === "number" ? n : Number(n);
  return Number.isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x))) : d;
};

export function sanitizeSpendCard(raw: unknown): SpendCardJson {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = SPEND_CARD_DEFAULT;
  const L = SPEND_LIMITS;
  return {
    on: r.on === true,
    threshold: clamp(r.threshold, L.threshold.min, L.threshold.max, d.threshold),
    reward: (typeof r.reward === "string" ? r.reward : d.reward).trim().slice(0, 48) || d.reward,
    headStartPct: clamp(r.headStartPct, L.headStartPct.min, L.headStartPct.max, d.headStartPct),
    maxBill: clamp(r.maxBill, L.maxBill.min, L.maxBill.max, d.maxBill),
    expiryDays: clamp(r.expiryDays, L.expiryDays.min, L.expiryDays.max, d.expiryDays),
  };
}

export const headStartOf = (c: SpendCardJson) => Math.floor((c.threshold * c.headStartPct) / 100);

/** A card nobody added to for expiryDays starts again. 0 means it never runs out. */
export function isExpired(c: SpendCardJson, lastEntryAt: Date, now: Date) {
  return c.expiryDays > 0 && now.getTime() - lastEntryAt.getTime() > c.expiryDays * 86_400_000;
}

/** A bill code no other running visit at this cafe is showing. */
export async function newBillCode(tx: Tx, venueId: string, now: Date) {
  const taken = new Set(
    (
      await tx
        .select({ c: visits.billCode })
        .from(visits)
        .where(and(eq(visits.venueId, venueId), gt(visits.expiresAt, now)))
    ).map((r) => r.c),
  );
  for (let i = 0; i < 50; i++) {
    const c = code4();
    if (!taken.has(c)) return c;
  }
  return code4();
}

export async function saveSpendCard(db: Tx, venueId: string, raw: unknown) {
  const card = sanitizeSpendCard(raw);
  await db.update(venues).set({ spendCard: card }).where(eq(venues.id, venueId));
  return card;
}

export type BillResult =
  | { ok: true; entryId: string; amount: number; progress: number; threshold: number; completed: boolean; reward: string; table: string; guest: string }
  | { ok: false; reason: string };

const guestName = (u: { id: string; name: string; isAnonymous: boolean | null }) =>
  u.name && !(u.isAnonymous && u.name === "Anonymous") ? u.name : `Guest ${u.id.slice(-4).toUpperCase()}`;

/** Staff add a bill to the guest's card. */
export async function addBill(db: DB, venueId: string, staffId: string, rawCode: unknown, rawAmount: unknown, now = new Date()): Promise<BillResult> {
  const code = String(rawCode ?? "").replace(/\D/g, "");
  if (code.length !== 4) return { ok: false, reason: "Bill codes are 4 digits." };
  const amount = Math.round(Number(rawAmount));
  return db.transaction(async (tx) => {
    const [v] = await tx.select().from(venues).where(eq(venues.id, venueId));
    if (!v) return { ok: false as const, reason: "Cafe not found." };
    const card = sanitizeSpendCard(v.spendCard);
    if (!card.on) return { ok: false as const, reason: "Switch on the spend card first." };
    if (!Number.isFinite(amount) || amount < 1) return { ok: false as const, reason: "Type the bill total in rupees." };
    if (amount > card.maxBill) return { ok: false as const, reason: `That's over your ₹${card.maxBill} limit per bill. Check the amount, or raise the limit.` };
    const [visit] = await tx
      .select()
      .from(visits)
      .where(and(eq(visits.venueId, venueId), eq(visits.billCode, code), gt(visits.expiresAt, now)))
      .orderBy(desc(visits.startedAt))
      .limit(1);
    if (!visit) return { ok: false as const, reason: "No guest at your cafe is showing that code. Ask them to open Tiffin and read it again." };
    if (!visit.verified) return { ok: false as const, reason: "This guest's location wasn't checked. Ask them to scan their table again with location on." };
    // the same lock the stud rules use, so a bill and a treat for one guest never cross
    await tx.execute(sqlLock(visit.playerId));
    const [already] = await tx
      .select({ id: spendEntries.id })
      .from(spendEntries)
      .where(and(eq(spendEntries.visitId, visit.id), isNull(spendEntries.voidedAt)));
    if (already) return { ok: false as const, reason: "This visit's bill is already on the card. One bill per visit." };

    const [cur] = await tx
      .select()
      .from(spendCards)
      .where(and(eq(spendCards.playerId, visit.playerId), eq(spendCards.venueId, venueId)));
    const fresh = !cur || isExpired(card, cur.lastEntryAt, now);
    let progress = (fresh ? headStartOf(card) : cur.progress) + amount;
    let completed = false;
    if (progress >= card.threshold) {
      completed = true;
      // the rest carries to the next card, short of filling it again
      progress = Math.min(progress - card.threshold, card.threshold - 1);
    }
    // completed counts every card this guest ever filled here
    const doneCount = (cur?.completed ?? 0) + (completed ? 1 : 0);
    await tx
      .insert(spendCards)
      .values({ playerId: visit.playerId, venueId, progress, completed: doneCount, startedAt: now, lastEntryAt: now })
      .onConflictDoUpdate({
        target: [spendCards.playerId, spendCards.venueId],
        set: { progress, completed: doneCount, lastEntryAt: now, ...(fresh ? { startedAt: now } : {}) },
      });
    const id = newId("sp");
    await tx.insert(spendEntries).values({
      id,
      venueId,
      playerId: visit.playerId,
      visitId: visit.id,
      tableCode: visit.tableCode,
      amount,
      progressAfter: progress,
      completedCard: completed,
      reward: completed ? card.reward : "",
      enteredBy: staffId,
    });
    const [u] = await tx.select({ id: user.id, name: user.name, isAnonymous: user.isAnonymous }).from(user).where(eq(user.id, visit.playerId));
    return {
      ok: true as const,
      entryId: id,
      amount,
      progress,
      threshold: card.threshold,
      completed,
      reward: completed ? card.reward : "",
      table: visit.tableCode,
      guest: u ? guestName(u) : "Guest",
    };
  });
}

const sqlLock = (playerId: string) => sql`select id from "user" where id = ${playerId} for update`;

/** Undo a bill typed by mistake. Only the guest's latest bill, and only if it didn't fill a card. */
export async function voidBill(db: DB, venueId: string, staffId: string, entryId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [e] = await tx
      .select()
      .from(spendEntries)
      .where(and(eq(spendEntries.id, entryId), eq(spendEntries.venueId, venueId)));
    if (!e || e.voidedAt) return { ok: false as const, reason: "That bill isn't on the card any more." };
    if (e.completedCard) return { ok: false as const, reason: "This bill filled a card and the treat was handed over, so it can't be undone." };
    await tx.execute(sqlLock(e.playerId));
    const [latest] = await tx
      .select({ id: spendEntries.id })
      .from(spendEntries)
      .where(and(eq(spendEntries.playerId, e.playerId), eq(spendEntries.venueId, venueId), isNull(spendEntries.voidedAt)))
      .orderBy(desc(spendEntries.createdAt))
      .limit(1);
    if (latest?.id !== e.id) return { ok: false as const, reason: "Only this guest's most recent bill can be undone." };
    const [c] = await tx
      .select()
      .from(spendCards)
      .where(and(eq(spendCards.playerId, e.playerId), eq(spendCards.venueId, venueId)));
    if (c) await tx.update(spendCards).set({ progress: Math.max(0, c.progress - e.amount) }).where(and(eq(spendCards.playerId, e.playerId), eq(spendCards.venueId, venueId)));
    await tx.update(spendEntries).set({ voidedAt: now, voidedBy: staffId }).where(eq(spendEntries.id, e.id));
    return { ok: true as const };
  });
}

export type BillRow = {
  id: string;
  at: number;
  amount: number;
  table: string;
  guest: string;
  completed: boolean;
  reward: string;
  voided: boolean;
};

/** The owner's log: the latest bills at the cafe. */
export async function recentBills(db: Tx, venueId: string, limit = 40): Promise<BillRow[]> {
  const rows = await db
    .select({ e: spendEntries, u: { id: user.id, name: user.name, isAnonymous: user.isAnonymous } })
    .from(spendEntries)
    .innerJoin(user, eq(user.id, spendEntries.playerId))
    .where(eq(spendEntries.venueId, venueId))
    .orderBy(desc(spendEntries.createdAt))
    .limit(limit);
  return rows.map(({ e, u }) => ({
    id: e.id,
    at: e.createdAt.getTime(),
    amount: e.amount,
    table: e.tableCode,
    guest: guestName(u),
    completed: e.completedCard,
    reward: e.reward,
    voided: e.voidedAt !== null,
  }));
}

export { guestName };
