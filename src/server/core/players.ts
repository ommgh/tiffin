import { and, desc, eq, gt, gte, inArray, isNull, lte, sql } from "drizzle-orm";

import { gameById } from "@/lib/games";
import type { CheckInResponse, RedeemResponse, RunResponse, ServerPlayerState, VenueInfo, VenueStats } from "@/lib/play/api-types";
import { awardsForRun, isoWeek, REDEEM_MS, streakOf, STUDS, VISIT_MS, weekIndex, type Award } from "@/lib/play/economy";

import type { DB, Tx } from "../db";
import { bests, ledger, playerVenues, redemptions, rewards, runs, spendCards, spendEntries, user, venues, visits } from "../db/schema";
import { googleEnabled } from "../flags";
import { code4, newId } from "./crypto";
import { checkRun, noteForGuest } from "./checks";
import { keyMatches, positionOf, withinCafe } from "./presence";
import { headStartOf, isExpired, newBillCode, sanitizeSpendCard } from "./spend";
import { findTable, getVenues, type VenueRow } from "./venues";

/*
  The stud rules on the server. Every change to a player's studs runs in one transaction that first
  locks that player's row, so two taps at once can't pay twice or spend the same studs twice.
  The rules themselves are the same pure functions the device version uses (lib/play/economy.ts).
*/

const ms = (d: Date) => d.getTime();

async function lockPlayer(tx: Tx, userId: string) {
  const r = await tx.execute(sql`select id from "user" where id = ${userId} for update`);
  if (!r.rows.length) throw new Error("no such player");
}

/** Lock several players in one fixed order, so two requests about the same pair can't block each other for good. */
export async function lockPlayers(tx: Tx, ids: string[]) {
  const rows = await tx
    .select({ id: user.id, name: user.name, isAnonymous: user.isAnonymous })
    .from(user)
    .where(inArray(user.id, ids))
    .orderBy(user.id)
    .for("update");
  return new Map(rows.map((r) => [r.id, r]));
}

async function stats(tx: Tx, userId: string, venueId: string): Promise<VenueStats> {
  const [r] = await tx
    .select()
    .from(playerVenues)
    .where(and(eq(playerVenues.playerId, userId), eq(playerVenues.venueId, venueId)));
  return r ? { studs: r.studs, visits: r.visits, weeks: r.weeks, streakPaid: r.streakPaid } : { studs: 0, visits: 0, weeks: [], streakPaid: {} };
}

/** Pay or take studs and write each line to the ledger. */
async function credit(tx: Tx, userId: string, venueId: string, entries: Award[]) {
  const live = entries.filter((e) => e.studs !== 0);
  if (!live.length) return;
  const total = live.reduce((a, e) => a + e.studs, 0);
  await tx
    .insert(playerVenues)
    .values({ playerId: userId, venueId, studs: total })
    .onConflictDoUpdate({ target: [playerVenues.playerId, playerVenues.venueId], set: { studs: sql`${playerVenues.studs} + ${total}` } });
  await tx.insert(ledger).values(live.map((e) => ({ playerId: userId, venueId, studs: e.studs, reason: e.reason })));
}

async function activeVisit(tx: Tx, userId: string, now: Date) {
  const [v] = await tx
    .select()
    .from(visits)
    .where(and(eq(visits.playerId, userId), gte(visits.expiresAt, now)))
    .orderBy(desc(visits.startedAt))
    .limit(1);
  return v && ms(v.expiresAt) > ms(now) ? v : null;
}

/** Give the studs back for codes nobody confirmed in time. */
async function expireCodes(tx: Tx, userId: string, now: Date) {
  const late = await tx
    .update(redemptions)
    .set({ status: "expired" })
    .where(and(eq(redemptions.playerId, userId), eq(redemptions.status, "active"), lte(redemptions.expiresAt, now)))
    .returning();
  for (const r of late) await credit(tx, userId, r.venueId, [{ reason: `Code expired, ${r.name.toLowerCase()} refunded`, studs: r.cost }]);
}

function infoOf(v: Awaited<ReturnType<typeof getVenues>>[number]): VenueInfo {
  const r = v.row;
  return {
    venue: v.venue,
    gamesOff: v.config.gamesOff,
    earning: v.config.earning,
    demo: r.demo,
    needsLocation: !r.demo && r.lat !== null && r.lng !== null,
    needsSignIn: !r.demo,
    spendCard: (() => {
      const c = sanitizeSpendCard(r.spendCard);
      return c.on ? { threshold: c.threshold, reward: c.reward, headStart: headStartOf(c), expiryDays: c.expiryDays } : null;
    })(),
    board: r.board?.on && r.board.prize ? { prize: r.board.prize, winners: r.board.winners } : null,
  };
}

/** Everything the player app shows, in one read. */
export async function loadState(db: Tx, userId: string, now = new Date()): Promise<ServerPlayerState> {
  await expireCodes(db, userId, now);
  const [u] = await db.select().from(user).where(eq(user.id, userId));
  if (!u) throw new Error("no such player");
  const [pv, visit, bs, rs, ls, rds, cards] = await Promise.all([
    db.select().from(playerVenues).where(eq(playerVenues.playerId, userId)),
    activeVisit(db, userId, now),
    db.select().from(bests).where(eq(bests.playerId, userId)),
    db.select().from(runs).where(eq(runs.playerId, userId)).orderBy(desc(runs.createdAt)).limit(60),
    db.select().from(ledger).where(eq(ledger.playerId, userId)).orderBy(desc(ledger.id)).limit(100),
    db.select().from(redemptions).where(eq(redemptions.playerId, userId)).orderBy(desc(redemptions.createdAt)).limit(30),
    db.select().from(spendCards).where(eq(spendCards.playerId, userId)),
  ]);
  const billed = visit
    ? (await db
        .select({ id: spendEntries.id })
        .from(spendEntries)
        .where(and(eq(spendEntries.visitId, visit.id), isNull(spendEntries.voidedAt)))
        .limit(1)).length > 0
    : false;
  const venueIds = new Set(pv.map((p) => p.venueId));
  if (visit) venueIds.add(visit.venueId);
  const info = await getVenues(db, [...venueIds]);
  return {
    guestId: u.id,
    name: u.isAnonymous && u.name === "Anonymous" ? "" : u.name,
    account: { isGuest: u.isAnonymous, email: u.isAnonymous ? null : u.email, google: googleEnabled },
    venues: Object.fromEntries(pv.map((p) => [p.venueId, { studs: p.studs, visits: p.visits, weeks: p.weeks, streakPaid: p.streakPaid }])),
    visit: visit
      ? {
          id: visit.id,
          venueId: visit.venueId,
          table: visit.tableCode,
          startedAt: ms(visit.startedAt),
          expiresAt: ms(visit.expiresAt),
          playEarned: visit.playEarned,
          bestsPaid: visit.bestsPaid,
          verified: visit.verified,
          billCode: visit.billCode,
          billed,
        }
      : null,
    bests: Object.fromEntries(bs.map((b) => [b.game, b.score])),
    runs: rs.map((r) => ({
      id: r.id,
      game: r.game,
      at: ms(r.createdAt),
      score: r.score,
      seed: r.seed,
      ticks: r.ticks,
      inputs: r.inputs,
      venueId: r.venueId,
      studs: r.studs,
      best: r.best,
    })),
    ledger: ls.map((l) => ({ at: ms(l.createdAt), venueId: l.venueId, studs: l.studs, reason: l.reason })),
    redemptions: rds.map((r) => ({
      id: r.id,
      venueId: r.venueId,
      rewardId: r.rewardId,
      name: r.name,
      cost: r.cost,
      code: r.code,
      createdAt: ms(r.createdAt),
      expiresAt: ms(r.expiresAt),
      status: r.status,
    })),
    venueInfo: Object.fromEntries(info.map((v) => [v.row.id, infoOf(v)])),
    spend: Object.fromEntries(
      cards.map((c) => {
        const row = info.find((v) => v.row.id === c.venueId)?.row;
        const expired = row ? isExpired(sanitizeSpendCard(row.spendCard), c.lastEntryAt, now) : false;
        return [c.venueId, { progress: expired ? null : c.progress, completed: c.completed, lastEntryAt: ms(c.lastEntryAt) }];
      }),
    ),
  };
}

export type CheckInInput = { code: string; key?: unknown; position?: unknown; skipLocation?: boolean };

/** Visit count, weekly streak and check-in studs: paid once per visit, and only once it is verified. */
async function startEarning(tx: Tx, userId: string, v: VenueRow, now: Date): Promise<Award[]> {
  const week = isoWeek(ms(now));
  const vs = await stats(tx, userId, v.id);
  const weeks = vs.weeks.includes(week) ? vs.weeks : [...vs.weeks, week].slice(-60);
  let streakPaid = vs.streakPaid;
  const awards: Award[] = v.earning.checkIn > 0 ? [{ reason: "Checked in at the table", studs: v.earning.checkIn }] : [];
  const { streak } = streakOf(weeks, week);
  for (const [m, bonus] of [
    [4, STUDS.streak4],
    [8, STUDS.streak8],
  ] as const) {
    const paid = streakPaid[m];
    if (streak >= m && (!paid || weekIndex(week) - weekIndex(paid) >= m)) {
      awards.push({ reason: `${m}-week streak`, studs: bonus });
      streakPaid = { ...streakPaid, [m]: week };
    }
  }
  await tx
    .insert(playerVenues)
    .values({ playerId: userId, venueId: v.id, visits: 1, weeks, streakPaid })
    .onConflictDoUpdate({
      target: [playerVenues.playerId, playerVenues.venueId],
      set: { visits: sql`${playerVenues.visits} + 1`, weeks, streakPaid },
    });
  await credit(tx, userId, v.id, awards);
  return awards;
}

const OLD_CARD = "This QR code is old or was typed in. Scan the card on your table to earn studs.";

/**
  Scan a table: start (or keep) a 3-hour visit and pay the check-in once per visit.
  Real cafes need the table's QR key, and, when the cafe set its map pin, the phone's position.
  With no position the answer asks for one; with skipLocation the visit starts unverified (play, no studs).
*/
export async function checkIn(db: DB, userId: string, input: CheckInInput, now = new Date()): Promise<CheckInResponse> {
  const out = await db.transaction(async (tx) => {
    await lockPlayer(tx, userId);
    const t = await findTable(tx, input.code);
    if (!t) return { ok: false as const, reason: "We can't find that table." };
    const v = t.venue;
    if (!v.demo && !keyMatches(v.tableSecret, t.code, input.key)) return { ok: false as const, reason: OLD_CARD, need: "card" as const };

    // where the guest is, if this cafe checks
    let verified = true;
    let distance: number | null = null;
    if (!v.demo && v.lat !== null && v.lng !== null) {
      const pos = positionOf(input.position);
      if (pos) {
        const w = withinCafe({ lat: v.lat, lng: v.lng, radiusM: v.radiusM }, pos);
        verified = w.ok;
        distance = w.distance;
      } else if (input.skipLocation) {
        verified = false;
      } else {
        return { ok: false as const, reason: "Share your location so we know you're at the cafe.", need: "location" as const, venueName: v.name };
      }
    }

    const cur = await activeVisit(tx, userId, now);
    if (cur && cur.venueId === v.id) {
      const set: Partial<typeof visits.$inferInsert> = {};
      if (cur.tableCode !== t.code) set.tableCode = t.code;
      let awards: Award[] = [];
      if (!cur.verified && verified) {
        set.verified = true;
        awards = await startEarning(tx, userId, v, now);
      }
      if (Object.keys(set).length) await tx.update(visits).set(set).where(eq(visits.id, cur.id));
      return { ok: true as const, fresh: awards.length > 0, awards, venueId: v.id, table: t.code, verified: cur.verified || verified, distance };
    }
    // a scan at another cafe ends the visit there
    if (cur) await tx.update(visits).set({ expiresAt: now }).where(eq(visits.id, cur.id));
    await tx.insert(visits).values({
      id: newId("vi"),
      playerId: userId,
      venueId: v.id,
      tableCode: t.code,
      startedAt: now,
      expiresAt: new Date(ms(now) + VISIT_MS),
      verified,
      billCode: await newBillCode(tx, v.id, now),
    });
    const awards = verified ? await startEarning(tx, userId, v, now) : [];
    return { ok: true as const, fresh: true, awards, venueId: v.id, table: t.code, verified, distance };
  });
  if (!out.ok) return out;
  return { ...out, state: await loadState(db, userId, now) };
}

/** inputs is the host's input log (an array) for canvas games; ticket comes from /api/play/start. */
export type RunInput = {
  game: string;
  score: number;
  won?: boolean | null;
  noBest?: boolean;
  seed: number;
  ticks: number;
  inputs: unknown;
  ticket?: unknown;
};

const int = (n: unknown, lo: number, hi: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo);

/** Record a finished run and pay its studs if a visit is running. */
export async function recordRun(db: DB, userId: string, raw: RunInput, now = new Date()): Promise<RunResponse | null> {
  const game = gameById(String(raw.game ?? ""));
  if (!game) return null;
  const o = {
    score: int(raw.score, 0, 10_000_000),
    won: raw.won === true ? true : raw.won === false ? false : null,
    // only solo games have personal bests, whatever the phone says
    noBest: game.mode !== "solo" || raw.noBest === true,
    seed: int(raw.seed, 0, Number.MAX_SAFE_INTEGER),
    ticks: int(raw.ticks, 0, 2_000_000_000),
    inputs: Array.isArray(raw.inputs) ? raw.inputs.length : int(raw.inputs, 0, 2_000_000_000),
  };
  const out = await db.transaction(async (tx) => {
    await lockPlayer(tx, userId);
    // the server's own score: ticket, replay of the inputs, time played (core/checks.ts)
    const check = await checkRun(tx, userId, game.id, raw, now);
    if (check.checked) {
      o.score = check.score;
      o.won = check.won;
      if (check.ticks) o.ticks = check.ticks;
      o.inputs = check.inputs;
    }
    const [prev] = await tx
      .select()
      .from(bests)
      .where(and(eq(bests.playerId, userId), eq(bests.game, game.id)));
    const prevBest = prev ? prev.score : null;
    const isBest = check.checked && !o.noBest && o.score > 0 && (prevBest === null || o.score > prevBest);
    const visit = await activeVisit(tx, userId, now);
    let awards: Award[] = [];
    // an unverified visit (no location yet) plays but doesn't pay, and neither does a run that failed its check
    if (visit?.verified && check.checked) {
      const [v] = await tx.select().from(venues).where(eq(venues.id, visit.venueId));
      // a game the cafe switched off still plays, it just doesn't pay
      if (v && !v.gamesOff.includes(game.id)) {
        awards = awardsForRun({ playEarned: visit.playEarned, isBest, bestPaidThisVisit: visit.bestsPaid.includes(game.id), won: o.won, earn: v.earning });
        const play = awards.filter((a) => a.reason !== "New personal best").reduce((a, b) => a + b.studs, 0);
        const paidBest = awards.some((a) => a.reason === "New personal best");
        await tx
          .update(visits)
          .set({ playEarned: visit.playEarned + play, bestsPaid: paidBest ? [...visit.bestsPaid, game.id] : visit.bestsPaid })
          .where(eq(visits.id, visit.id));
        await credit(tx, userId, visit.venueId, awards);
      }
    }
    if (isBest)
      await tx
        .insert(bests)
        .values({ playerId: userId, game: game.id, score: o.score, at: now })
        .onConflictDoUpdate({ target: [bests.playerId, bests.game], set: { score: o.score, at: now } });
    await tx.insert(runs).values({
      id: newId("rn"),
      playerId: userId,
      venueId: visit?.venueId ?? null,
      visitId: visit?.id ?? null,
      game: game.id,
      score: o.score,
      seed: o.seed,
      ticks: o.ticks,
      inputs: o.inputs,
      won: o.won,
      studs: awards.reduce((a, b) => a + b.studs, 0),
      best: isBest,
      checked: check.checked,
      checkNote: check.note,
    });
    return {
      awards,
      isBest,
      prevBest,
      practice: !visit?.verified || !check.checked,
      score: o.score,
      notice: check.checked ? null : noteForGuest(check.note),
    };
  });
  return { ...out, state: await loadState(db, userId, now) };
}

/** Start of today in India (the cafes' day), for the daily treat cap. */
function istDayStart(now: Date): Date {
  const IST = 330 * 60 * 1000;
  const local = ms(now) + IST;
  return new Date(local - (local % 86_400_000) - IST);
}

/** Swap studs for a reward: holds the studs and shows a 4-digit code for 10 minutes. */
export async function redeem(db: DB, userId: string, venueId: string, rewardId: string, now = new Date()): Promise<RedeemResponse> {
  const out = await db.transaction(async (tx) => {
    await lockPlayer(tx, userId);
    await expireCodes(tx, userId, now);
    const [v] = await tx.select().from(venues).where(eq(venues.id, venueId));
    const [reward] = await tx
      .select()
      .from(rewards)
      .where(and(eq(rewards.venueId, venueId), eq(rewards.id, rewardId), eq(rewards.active, true)));
    if (!v || !reward) return { ok: false as const, reason: "That reward isn't on the menu." };
    // one person, one account: a guest made by a table scan signs in before taking a treat
    if (!v.demo) {
      const [u] = await tx.select({ isAnonymous: user.isAnonymous }).from(user).where(eq(user.id, userId));
      if (!u || u.isAnonymous) return { ok: false as const, reason: "Sign in to swap your studs, so they stay yours.", need: "signin" as const };
    }
    const [open] = await tx
      .select({ id: redemptions.id })
      .from(redemptions)
      .where(and(eq(redemptions.playerId, userId), eq(redemptions.venueId, venueId), eq(redemptions.status, "active")));
    if (open) return { ok: false as const, reason: "Show your open code to the staff first." };
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(redemptions)
      .where(and(eq(redemptions.venueId, venueId), inArray(redemptions.status, ["active", "used"]), gte(redemptions.createdAt, istDayStart(now))));
    if (n >= v.dailyTreatCap) return { ok: false as const, reason: "The cafe has handed out all its treats for today. Your studs keep." };
    const vs = await stats(tx, userId, venueId);
    if (vs.studs < reward.cost) return { ok: false as const, reason: `${reward.cost - vs.studs} more studs for this one.` };
    // a code that no other open swap at this cafe is showing
    const taken = new Set(
      (
        await tx
          .select({ code: redemptions.code })
          .from(redemptions)
          .where(and(eq(redemptions.venueId, venueId), eq(redemptions.status, "active")))
      ).map((r) => r.code),
    );
    let code = code4();
    for (let i = 0; taken.has(code) && i < 50; i++) code = code4();
    const [r] = await tx
      .insert(redemptions)
      .values({
        id: newId("rd"),
        playerId: userId,
        venueId,
        rewardId,
        name: reward.name,
        cost: reward.cost,
        code,
        createdAt: now,
        expiresAt: new Date(ms(now) + REDEEM_MS),
      })
      .returning();
    await credit(tx, userId, venueId, [{ reason: `Swapped for ${reward.name.toLowerCase()}`, studs: -reward.cost }]);
    return {
      ok: true as const,
      redemption: {
        id: r.id,
        venueId,
        rewardId,
        name: r.name,
        cost: r.cost,
        code: r.code,
        createdAt: ms(r.createdAt),
        expiresAt: ms(r.expiresAt),
        status: r.status,
      },
    };
  });
  if (!out.ok) return out;
  return { ...out, state: await loadState(db, userId, now) };
}

export async function cancelRedemption(db: DB, userId: string, id: string, now = new Date()) {
  await db.transaction(async (tx) => {
    await lockPlayer(tx, userId);
    const [r] = await tx
      .update(redemptions)
      .set({ status: "expired" })
      .where(and(eq(redemptions.id, id), eq(redemptions.playerId, userId), eq(redemptions.status, "active")))
      .returning();
    if (r) await credit(tx, userId, r.venueId, [{ reason: `Cancelled, ${r.name.toLowerCase()} refunded`, studs: r.cost }]);
  });
  return loadState(db, userId, now);
}

/** Only at the public demo cafe: the guest presses "staff confirm" themselves. */
export async function confirmAtDemo(db: DB, userId: string, id: string, now = new Date()) {
  await db.execute(sql`
    update redemptions r set status = 'used', confirmed_at = ${now}
    from venues v
    where r.id = ${id} and r.player_id = ${userId} and r.status = 'active' and r.expires_at > ${now}
      and v.id = r.venue_id and v.demo = true`);
  return loadState(db, userId, now);
}

export async function setName(db: DB, userId: string, name: string) {
  await db
    .update(user)
    .set({ name: String(name ?? "").trim().slice(0, 24), updatedAt: new Date() })
    .where(eq(user.id, userId));
  return loadState(db, userId);
}

/** Leave the current visit (for testing on one phone). */
export async function endVisit(db: DB, userId: string, now = new Date()) {
  await db
    .update(visits)
    .set({ expiresAt: now })
    .where(and(eq(visits.playerId, userId), gte(visits.expiresAt, now)));
  return loadState(db, userId, now);
}

/** Guests start out as "Anonymous" (Better Auth's default), which isn't a name they picked. */
const pickedName = (name: string) => (name === "Anonymous" ? "" : name);

/**
  One person, one running visit. When both sides of a merge have one, the newest stays. At the same
  cafe it takes over what the other already earned, so the per-visit caps and the one bill per visit
  still hold; a visit at another cafe just ends, as it does when you scan there.
*/
async function foldVisits(tx: Tx, userId: string, now: Date) {
  const [keep, ...rest] = await tx
    .select()
    .from(visits)
    .where(and(eq(visits.playerId, userId), gt(visits.expiresAt, now)))
    .orderBy(desc(visits.startedAt));
  if (!keep || !rest.length) return;
  const same = rest.filter((v) => v.venueId === keep.venueId);
  await tx
    .update(visits)
    .set({ expiresAt: now })
    .where(inArray(visits.id, rest.map((v) => v.id)));
  if (!same.length) return;
  const all = [keep, ...same];
  await tx
    .update(visits)
    .set({
      playEarned: all.reduce((a, v) => a + v.playEarned, 0),
      bestsPaid: [...new Set(all.flatMap((v) => v.bestsPaid))],
      verified: all.some((v) => v.verified),
    })
    .where(eq(visits.id, keep.id));
  await tx.update(spendEntries).set({ visitId: keep.id }).where(inArray(spendEntries.visitId, same.map((v) => v.id)));
}

/**
  A guest signed in for real, or moved to the app: move their studs, visits, runs and codes to the
  account. Balances add up, visit counts add up, and the better personal best wins.
  Everything is moved, not copied, so merging the same guest twice adds nothing.
  Takes an open transaction too (it becomes a savepoint in it).
*/
export async function mergeGuest(db: Tx, from: string, to: string, now = new Date()) {
  if (from === to) return;
  await db.transaction(async (tx) => {
    const found = await lockPlayers(tx, [from, to]);
    const guest = found.get(from);
    const target = found.get(to);
    if (!guest) return;
    if (!target) throw new Error("no such player");
    await tx.execute(sql`
      insert into player_venues (player_id, venue_id, studs, visits, weeks, streak_paid)
      select ${to}, venue_id, studs, visits, weeks, streak_paid from player_venues where player_id = ${from}
      on conflict (player_id, venue_id) do update set
        studs = player_venues.studs + excluded.studs,
        visits = player_venues.visits + excluded.visits,
        weeks = (select coalesce(array_agg(distinct w order by w), '{}') from unnest(player_venues.weeks || excluded.weeks) w),
        -- the later payout of each streak bonus, so a merge can't earn it again early
        streak_paid = (select coalesce(jsonb_object_agg(key, week), '{}') from (
          select key, max(value) as week
          from (select * from jsonb_each_text(player_venues.streak_paid) union all select * from jsonb_each_text(excluded.streak_paid)) e
          group by key) m)`);
    await tx.execute(sql`
      insert into bests (player_id, game, score, at)
      select ${to}, game, score, at from bests where player_id = ${from}
      on conflict (player_id, game) do update set score = greatest(bests.score, excluded.score)`);
    // spend cards add up; the later activity date wins
    await tx.execute(sql`
      insert into spend_cards (player_id, venue_id, progress, completed, started_at, last_entry_at)
      select ${to}, venue_id, progress, completed, started_at, last_entry_at from spend_cards where player_id = ${from}
      on conflict (player_id, venue_id) do update set
        progress = spend_cards.progress + excluded.progress,
        completed = spend_cards.completed + excluded.completed,
        started_at = least(spend_cards.started_at, excluded.started_at),
        last_entry_at = greatest(spend_cards.last_entry_at, excluded.last_entry_at)`);
    for (const t of ["player_venues", "bests", "spend_cards"]) await tx.execute(sql`delete from ${sql.identifier(t)} where player_id = ${from}`);
    for (const t of ["visits", "runs", "ledger", "redemptions", "spend_entries", "prize_claims"])
      await tx.execute(sql`update ${sql.identifier(t)} set player_id = ${to} where player_id = ${from}`);
    await foldVisits(tx, to, now);
    if (pickedName(guest.name) && !pickedName(target.name)) await tx.update(user).set({ name: guest.name }).where(eq(user.id, to));
  });
}
