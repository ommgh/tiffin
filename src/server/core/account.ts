import { createHmac, timingSafeEqual } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { site } from "@/lib/site";

import type { DB, Tx } from "../db";
import { prizeClaims, redemptions, spendEntries, user, venueMembers } from "../db/schema";
import { lockPlayers, mergeGuest } from "./players";

/*
  Moving a guest between phones, and deleting an account.

  Handoff: a guest asks for a short-lived signed token and another session on another device (the
  mobile app) claims it. The claim moves the studs and deletes the guest in one transaction, so a
  token works once without being stored: the second claim finds no guest.
*/

export const HANDOFF_MS = 15 * 60_000;

/** The token's own key, so a signature made for anything else never passes here. */
function handoffKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return createHmac("sha256", secret).update("tiffin:guest-handoff:v1").digest();
}

const sign = (payload: string) => createHmac("sha256", handoffKey()).update(payload).digest();

export function makeHandoff(guestId: string, now = new Date()): string {
  const payload = Buffer.from(JSON.stringify({ g: guestId, e: now.getTime() + HANDOFF_MS })).toString("base64url");
  return `${payload}.${sign(payload).toString("base64url")}`;
}

export function readHandoff(token: unknown, now = new Date()): { ok: true; guestId: string } | { ok: false; reason: "bad" | "expired" } {
  const bad = { ok: false as const, reason: "bad" as const };
  if (typeof token !== "string" || token.length > 512) return bad;
  const [payload, mac, extra] = token.split(".");
  if (!payload || !mac || extra !== undefined) return bad;
  const got = Buffer.from(mac, "base64url");
  const want = sign(payload);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return bad;
  // signed by us, so the shape is ours
  const { g, e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { g: string; e: number };
  return e > now.getTime() ? { ok: true, guestId: g } : { ok: false, reason: "expired" };
}

export type Refusal = { ok: false; status: number; reason: string };

/** A token for the caller's guest studs. */
export async function startHandoff(db: DB, userId: string): Promise<{ ok: true; token: string } | Refusal> {
  const [u] = await db.select({ isAnonymous: user.isAnonymous }).from(user).where(eq(user.id, userId));
  if (!u) throw new Error("no such player");
  if (!u.isAnonymous) return { ok: false, status: 400, reason: "You're signed in, so your studs are already on your account. Sign in to the app with the same account." };
  return { ok: true, token: makeHandoff(userId) };
}

/** Move the token's guest into the caller's account, then remove the guest. 409 means it was already moved. */
export async function claimGuest(db: DB, userId: string, token: unknown): Promise<{ ok: true } | Refusal> {
  const t = readHandoff(token);
  if (!t.ok)
    return {
      ok: false,
      status: 400,
      reason: t.reason === "expired" ? "This link has run out. Go back to the browser and tap the button again." : "This link doesn't work. Go back to the browser and tap the button again.",
    };
  if (t.guestId === userId) return { ok: false, status: 400, reason: "These studs are already here." };
  return db.transaction(async (tx) => {
    // both rows, before looking: of two claims at once the second waits here, then finds no guest
    const found = await lockPlayers(tx, [t.guestId, userId]);
    if (!found.has(userId)) throw new Error("no such player");
    const guest = found.get(t.guestId);
    if (!guest) return { ok: false as const, status: 409, reason: "These studs have already been moved." };
    if (!guest.isAnonymous) return { ok: false as const, status: 400, reason: "Those studs belong to a signed-in account. Sign in to the app with it instead." };
    await mergeGuest(tx, t.guestId, userId);
    // takes its sessions along
    await tx.delete(user).where(eq(user.id, t.guestId));
    return { ok: true as const };
  });
}

/** Stands in for everyone who deleted their account, so the cafe's records keep their rows. */
const DELETED = "deleted-guest";

async function deletedGuest(tx: Tx) {
  await tx
    .insert(user)
    .values({ id: DELETED, name: "Deleted guest", email: `deleted-${crypto.randomUUID()}@guest.tiffin.invalid` })
    .onConflictDoNothing({ target: user.id });
  return DELETED;
}

/**
  Delete the account and everything about the person: sessions, sign-ins, studs, visits, runs and codes.
  What the cafe handed over or billed (treats given, bills, prizes) stays in its log with no link to them.
*/
export async function deleteAccount(db: DB, userId: string): Promise<{ ok: true } | Refusal> {
  return db.transaction(async (tx) => {
    if (!(await lockPlayers(tx, [userId])).has(userId)) throw new Error("no such player");
    const [staff] = await tx.select({ venueId: venueMembers.venueId }).from(venueMembers).where(eq(venueMembers.userId, userId)).limit(1);
    if (staff) return { ok: false as const, status: 403, reason: `This account runs a cafe on Tiffin, so it can't be deleted here. Write to ${site.contactEmail} and we'll close it with you.` };
    const to = { playerId: await deletedGuest(tx) };
    await tx.update(redemptions).set(to).where(and(eq(redemptions.playerId, userId), eq(redemptions.status, "used")));
    await tx.update(spendEntries).set(to).where(eq(spendEntries.playerId, userId));
    await tx.update(prizeClaims).set(to).where(eq(prizeClaims.playerId, userId));
    // every other table hangs off this row
    await tx.delete(user).where(eq(user.id, userId));
    return { ok: true as const };
  });
}
