"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { awardsForRun, isoWeek, REDEEM_MS, streakOf, STUDS, VISIT_MS, weekIndex, type Award } from "./economy";
import { loadVenueConfig } from "./venue-config";
import { findTable, venueById } from "./venues";

/*
  Guest player state, kept on the phone (localStorage) until sign-up and the API exist.
  Everything a server would own goes through these actions, so moving to the API later
  means replacing this file, not the screens.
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

export type PlayerState = {
  v: 1;
  guestId: string;
  name: string;
  venues: Record<string, VenueStats>;
  visit: Visit | null;
  bests: Record<string, number>;
  runs: RunRecord[];
  ledger: LedgerEntry[];
  redemptions: Redemption[];
  settings: { sound: boolean; reducedMotion: boolean };
};

const KEY = "tiffin.player.v1";

const uid = () => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
};

function fresh(): PlayerState {
  return {
    v: 1,
    guestId: uid(),
    name: "",
    venues: {},
    visit: null,
    bests: {},
    runs: [],
    ledger: [],
    redemptions: [],
    settings: { sound: true, reducedMotion: false },
  };
}

let state: PlayerState | null = null;
const listeners = new Set<() => void>();

function load(): PlayerState {
  if (state) return state;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as PlayerState;
      if (s && s.v === 1) {
        state = { ...fresh(), ...s, settings: { ...fresh().settings, ...s.settings } };
        return state;
      }
    }
  } catch {
    /* ignore broken storage */
  }
  state = fresh();
  save(state);
  return state;
}

function save(s: PlayerState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep it in memory */
  }
}

function set(next: PlayerState) {
  state = next;
  save(next);
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = null;
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** The player state, or null on the server and before hydration. */
export function usePlayer(): PlayerState | null {
  return useSyncExternalStore(subscribe, load, () => null);
}

/** The current time, updated every `ms`. Null until mounted, so renders stay deterministic. */
export function useNow(ms = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function venueStats(s: PlayerState, venueId: string): VenueStats {
  return s.venues[venueId] ?? { studs: 0, visits: 0, weeks: [], streakPaid: {} };
}

/** The visit that is still running at `now`, if any. */
export function activeVisit(s: PlayerState, now: number): Visit | null {
  return s.visit && s.visit.expiresAt > now ? s.visit : null;
}

function credit(s: PlayerState, venueId: string, entries: Award[], at: number): PlayerState {
  if (!entries.length) return s;
  const vs = venueStats(s, venueId);
  const total = entries.reduce((a, e) => a + e.studs, 0);
  return {
    ...s,
    venues: { ...s.venues, [venueId]: { ...vs, studs: vs.studs + total } },
    ledger: [...entries.map((e) => ({ at, venueId, studs: e.studs, reason: e.reason })), ...s.ledger].slice(0, 200),
  };
}

export type CheckIn = { ok: true; fresh: boolean; awards: Award[]; venueId: string; table: string } | { ok: false };

/** Scan a table: start (or keep) a 3-hour visit and pay the check-in once per visit. */
export function checkIn(code: string, now: number): CheckIn {
  const t = findTable(code);
  if (!t) return { ok: false };
  let s = load();
  const cur = activeVisit(s, now);
  if (cur && cur.venueId === t.venue.id) {
    if (cur.table !== t.code) set({ ...s, visit: { ...cur, table: t.code } });
    return { ok: true, fresh: false, awards: [], venueId: t.venue.id, table: t.code };
  }
  const week = isoWeek(now);
  const vs = venueStats(s, t.venue.id);
  const weeks = vs.weeks.includes(week) ? vs.weeks : [...vs.weeks, week].slice(-60);
  const nextStats: VenueStats = { ...vs, visits: vs.visits + 1, weeks };
  const checkInStuds = loadVenueConfig().earning.checkIn;
  const awards: Award[] = checkInStuds > 0 ? [{ reason: "Checked in at the table", studs: checkInStuds }] : [];
  const { streak } = streakOf(weeks, week);
  for (const [m, bonus] of [
    [4, STUDS.streak4],
    [8, STUDS.streak8],
  ] as const) {
    const paid = nextStats.streakPaid[m];
    if (streak >= m && (!paid || weekIndex(week) - weekIndex(paid) >= m)) {
      awards.push({ reason: `${m}-week streak`, studs: bonus });
      nextStats.streakPaid = { ...nextStats.streakPaid, [m]: week };
    }
  }
  s = {
    ...s,
    venues: { ...s.venues, [t.venue.id]: nextStats },
    visit: { id: uid(), venueId: t.venue.id, table: t.code, startedAt: now, expiresAt: now + VISIT_MS, playEarned: 0, bestsPaid: [] },
  };
  s = credit(s, t.venue.id, awards, now);
  set(s);
  return { ok: true, fresh: true, awards, venueId: t.venue.id, table: t.code };
}

export type RunOutcome = { awards: Award[]; isBest: boolean; prevBest: number | null; practice: boolean };

/** Record a finished run and pay its studs if a visit is running. */
export function recordRun(o: {
  game: string;
  score: number;
  won?: boolean | null;
  noBest?: boolean;
  seed: number;
  ticks: number;
  inputs: number;
  now: number;
}): RunOutcome {
  let s = load();
  const prev = s.bests[o.game];
  const prevBest = prev === undefined ? null : prev;
  const isBest = !o.noBest && o.score > 0 && (prevBest === null || o.score > prevBest);
  const visit = activeVisit(s, o.now);
  let awards: Award[] = [];
  if (visit) {
    awards = awardsForRun({
      playEarned: visit.playEarned,
      isBest,
      bestPaidThisVisit: visit.bestsPaid.includes(o.game),
      won: o.won,
      earn: loadVenueConfig().earning,
    });
    const play = awards.filter((a) => a.reason !== "New personal best").reduce((a, b) => a + b.studs, 0);
    const paidBest = awards.some((a) => a.reason === "New personal best");
    s = {
      ...s,
      visit: { ...visit, playEarned: visit.playEarned + play, bestsPaid: paidBest ? [...visit.bestsPaid, o.game] : visit.bestsPaid },
    };
    s = credit(s, visit.venueId, awards, o.now);
  }
  const studs = awards.reduce((a, b) => a + b.studs, 0);
  s = {
    ...s,
    bests: isBest ? { ...s.bests, [o.game]: o.score } : s.bests,
    runs: [
      { id: uid(), game: o.game, at: o.now, score: o.score, seed: o.seed, ticks: o.ticks, inputs: o.inputs, venueId: visit?.venueId ?? null, studs, best: isBest },
      ...s.runs,
    ].slice(0, 60),
  };
  set(s);
  return { awards, isBest, prevBest, practice: !visit };
}

function code4() {
  const b = new Uint16Array(1);
  crypto.getRandomValues(b);
  return String(1000 + (b[0] % 9000));
}

export type RedeemResult = { ok: true; redemption: Redemption } | { ok: false; reason: string };

/** Swap studs for a reward: holds the studs and shows a 4-digit code for 10 minutes. */
export function redeem(venueId: string, rewardId: string, now: number): RedeemResult {
  let s = expireRedemptions(load(), now);
  const venue = venueById(venueId);
  const reward = venue?.rewards.find((r) => r.id === rewardId);
  if (!venue || !reward) return { ok: false, reason: "That reward isn't on the menu." };
  if (s.redemptions.some((r) => r.status === "active" && r.venueId === venueId))
    return { ok: false, reason: "Show your open code to the staff first." };
  const vs = venueStats(s, venueId);
  if (vs.studs < reward.cost) return { ok: false, reason: `${reward.cost - vs.studs} more studs for this one.` };
  const r: Redemption = {
    id: uid(),
    venueId,
    rewardId,
    name: reward.name,
    cost: reward.cost,
    code: code4(),
    createdAt: now,
    expiresAt: now + REDEEM_MS,
    status: "active",
  };
  s = credit(s, venueId, [{ reason: `Swapped for ${reward.name.toLowerCase()}`, studs: -reward.cost }], now);
  s = { ...s, redemptions: [r, ...s.redemptions].slice(0, 30) };
  set(s);
  return { ok: true, redemption: r };
}

/** Staff confirm the code at the counter (in the console later; a demo button for now). */
export function confirmRedemption(id: string) {
  const s = load();
  set({ ...s, redemptions: s.redemptions.map((r) => (r.id === id && r.status === "active" ? { ...r, status: "used" } : r)) });
}

/** Give the studs back for codes nobody confirmed in time. */
function expireRedemptions(s: PlayerState, now: number): PlayerState {
  const late = s.redemptions.filter((r) => r.status === "active" && r.expiresAt <= now);
  if (!late.length) return s;
  let next: PlayerState = {
    ...s,
    redemptions: s.redemptions.map((r) => (late.some((l) => l.id === r.id) ? { ...r, status: "expired" } : r)),
  };
  for (const r of late) next = credit(next, r.venueId, [{ reason: `Code expired, ${r.name.toLowerCase()} refunded`, studs: r.cost }], now);
  return next;
}

export function tidy(now: number) {
  const s = load();
  const next = expireRedemptions(s, now);
  if (next !== s) set(next);
}

export function cancelRedemption(id: string, now: number) {
  const s = load();
  const r = s.redemptions.find((x) => x.id === id && x.status === "active");
  if (!r) return;
  let next: PlayerState = { ...s, redemptions: s.redemptions.map((x) => (x.id === id ? { ...x, status: "expired" } : x)) };
  next = credit(next, r.venueId, [{ reason: `Cancelled, ${r.name.toLowerCase()} refunded`, studs: r.cost }], now);
  set(next);
}

export function setName(name: string) {
  set({ ...load(), name: name.trim().slice(0, 24) });
}

export function setSetting<K extends keyof PlayerState["settings"]>(k: K, v: PlayerState["settings"][K]) {
  const s = load();
  set({ ...s, settings: { ...s.settings, [k]: v } });
}

/** Leave the current visit (for testing on one phone). */
export function endVisit() {
  const s = load();
  set({ ...s, visit: null });
}

export function resetAll() {
  set(fresh());
}
