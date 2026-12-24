"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { authClient } from "@/lib/auth-client";
import { api, ApiError, serverMode } from "@/lib/backend";

import type { CheckInResponse, LedgerEntry, Redemption, RedeemResponse, RunResponse, ServerPlayerState, StartResponse, VenueInfo, VenueStats, Visit, RunRecord } from "./api-types";
import { awardsForRun, isoWeek, REDEEM_MS, streakOf, STUDS, VISIT_MS, weekIndex, type Award } from "./economy";
import { loadVenueConfig, setRemoteVenueConfig } from "./venue-config";
import { findTable, setRemoteVenues, venueById } from "./venues";

/*
  The player's state. Two modes (see lib/backend.ts):
  - demo: kept on the phone (localStorage), with the rules run here.
  - server: kept in Postgres behind /api/play/*. The phone signs in as a guest on first use and
    every action goes to the server, which runs the same rules and sends back the new state.
  Screens use the same hooks and actions either way; actions return promises in both modes.
*/

export type { LedgerEntry, Redemption, RunRecord, Visit, VenueStats } from "./api-types";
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
  /** server mode only: the venues this player has studs at, with their menus and rules */
  venueInfo?: Record<string, VenueInfo>;
  /** server mode only */
  account?: ServerPlayerState["account"];
  /** server mode only: spend cards by venue */
  spend?: ServerPlayerState["spend"];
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
  return useSyncExternalStore(serverMode ? subscribeRemote : subscribe, serverMode ? remoteSnapshot : load, () => null);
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

/** verified false: the visit started but pays no studs until the location check passes. */
export type CheckIn =
  | { ok: true; fresh: boolean; awards: Award[]; venueId: string; table: string; verified?: boolean; distance?: number | null }
  | { ok: false; reason?: string; need?: "card" | "location"; venueName?: string };

export type CheckInOptions = { key?: string | null; position?: { lat: number; lng: number; acc: number } | null; skipLocation?: boolean };

/** Scan a table: start (or keep) a 3-hour visit and pay the check-in once per visit. */
function demo_checkIn(code: string, now: number): CheckIn {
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

/** score: the server's own score after replaying the run; notice: why a run didn't count. */
export type RunOutcome = { awards: Award[]; isBest: boolean; prevBest: number | null; practice: boolean; error?: string; score?: number; notice?: string | null };

/** Record a finished run and pay its studs if a visit is running. */
function demo_recordRun(o: {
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

export type RedeemResult = { ok: true; redemption: Redemption } | { ok: false; reason: string; need?: "signin" };

/** Swap studs for a reward: holds the studs and shows a 4-digit code for 10 minutes. */
function demo_redeem(venueId: string, rewardId: string, now: number): RedeemResult {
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
function demo_confirmRedemption(id: string) {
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

function demo_tidy(now: number) {
  const s = load();
  const next = expireRedemptions(s, now);
  if (next !== s) set(next);
}

function demo_cancelRedemption(id: string, now: number) {
  const s = load();
  const r = s.redemptions.find((x) => x.id === id && x.status === "active");
  if (!r) return;
  let next: PlayerState = { ...s, redemptions: s.redemptions.map((x) => (x.id === id ? { ...x, status: "expired" } : x)) };
  next = credit(next, r.venueId, [{ reason: `Cancelled, ${r.name.toLowerCase()} refunded`, studs: r.cost }], now);
  set(next);
}

function demo_setName(name: string) {
  set({ ...load(), name: name.trim().slice(0, 24) });
}

function demo_setSetting<K extends keyof PlayerState["settings"]>(k: K, v: PlayerState["settings"][K]) {
  const s = load();
  set({ ...s, settings: { ...s.settings, [k]: v } });
}

/** Leave the current visit (for testing on one phone). */
function demo_endVisit() {
  const s = load();
  set({ ...s, visit: null });
}

function demo_resetAll() {
  set(fresh());
}

/* ---------- server mode ---------- */

const SETTINGS_KEY = "tiffin.settings.v1";
let remote: PlayerState | null = null;
let fetching: Promise<void> | null = null;

function deviceSettings(): PlayerState["settings"] {
  const d = fresh().settings;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...d, ...(JSON.parse(raw) as Partial<PlayerState["settings"]>) } : d;
  } catch {
    return d;
  }
}

function applyServer(st: ServerPlayerState) {
  remote = { v: 1, ...st, settings: deviceSettings() };
  setRemoteVenues(st.venueInfo);
  setRemoteVenueConfig(st.visit ? (st.venueInfo[st.visit.venueId] ?? null) : null);
  listeners.forEach((l) => l());
}

/** Call the API; with no session yet, sign in as a guest first and try once more. */
async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      const r = await authClient.signIn.anonymous();
      if (r.error) throw new ApiError(401, r.error.message ?? "Couldn't start a guest session.");
      return fn();
    }
    throw e;
  }
}

/** Load the player's state from the server. */
export function refresh(): Promise<void> {
  if (!serverMode) return Promise.resolve();
  fetching ??= call(() => api<ServerPlayerState>("/api/play/state"))
    .then(applyServer)
    .catch((e) => console.error(e))
    .finally(() => {
      fetching = null;
    });
  return fetching;
}

function subscribeRemote(fn: () => void) {
  listeners.add(fn);
  if (!remote) void refresh();
  const onFocus = () => {
    if (document.visibilityState === "visible") void refresh();
  };
  document.addEventListener("visibilitychange", onFocus);
  return () => {
    listeners.delete(fn);
    document.removeEventListener("visibilitychange", onFocus);
  };
}

function remoteSnapshot(): PlayerState | null {
  return remote;
}

const reasonOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Scan a table: start (or keep) a 3-hour visit and pay the check-in once per visit. */
export async function checkIn(code: string, now: number, opts: CheckInOptions = {}): Promise<CheckIn> {
  if (!serverMode) return demo_checkIn(code, now);
  try {
    const body = { code, k: opts.key ?? undefined, position: opts.position ?? undefined, skipLocation: opts.skipLocation === true };
    const r = await call(() => api<CheckInResponse>("/api/play/check-in", { body }));
    if (!r.ok) return { ok: false, reason: r.reason, need: r.need, venueName: r.venueName };
    applyServer(r.state);
    return { ok: true, fresh: r.fresh, awards: r.awards, venueId: r.venueId, table: r.table, verified: r.verified, distance: r.distance };
  } catch (e) {
    return { ok: false, reason: reasonOf(e) };
  }
}

/** Record a finished run and pay its studs if a visit is running. */
export async function recordRun(
  o: Parameters<typeof demo_recordRun>[0] & { ticket?: string | null; log?: unknown[] },
): Promise<RunOutcome> {
  if (!serverMode) return demo_recordRun(o);
  try {
    const { now: _now, log, ticket, ...run } = o;
    void _now;
    // the server replays the input log to get its own score
    const r = await call(() => api<RunResponse>("/api/play/run", { body: { ...run, inputs: log ?? [], ticket: ticket ?? undefined } }));
    applyServer(r.state);
    return { awards: r.awards, isBest: r.isBest, prevBest: r.prevBest, practice: r.practice, score: r.score, notice: r.notice };
  } catch (e) {
    return { awards: [], isBest: false, prevBest: null, practice: true, error: `Your score didn't save: ${reasonOf(e)}` };
  }
}

/** A game is starting: ask the server for its ticket and seed. Null on the device or if the server can't be reached. */
export async function startRun(game: string): Promise<StartResponse | null> {
  if (!serverMode) return null;
  try {
    return await call(() => api<StartResponse>("/api/play/start", { body: { game } }));
  } catch (e) {
    console.error(e);
    return null;
  }
}

/** Swap studs for a reward: holds the studs and shows a 4-digit code for 10 minutes. */
export async function redeem(venueId: string, rewardId: string, now: number): Promise<RedeemResult> {
  if (!serverMode) return demo_redeem(venueId, rewardId, now);
  try {
    const r = await call(() => api<RedeemResponse>("/api/play/redeem", { body: { venueId, rewardId } }));
    if (!r.ok) return r;
    applyServer(r.state);
    return { ok: true, redemption: r.redemption };
  } catch (e) {
    return { ok: false, reason: reasonOf(e) };
  }
}

async function post(path: string, body?: unknown) {
  try {
    applyServer(await call(() => api<ServerPlayerState>(path, { body: body ?? {} })));
  } catch (e) {
    console.error(e);
  }
}

/** The demo cafe's stand-in for staff: real cafes confirm codes in their console. */
export async function confirmRedemption(id: string) {
  if (!serverMode) return demo_confirmRedemption(id);
  await post("/api/play/confirm-demo", { id });
}

export async function cancelRedemption(id: string, now: number) {
  if (!serverMode) return demo_cancelRedemption(id, now);
  await post("/api/play/cancel", { id });
}

/** Expire codes nobody confirmed in time (the server does this on its own; we just reload). */
export function tidy(now: number) {
  if (!serverMode) return demo_tidy(now);
  if (remote?.redemptions.some((r) => r.status === "active" && r.expiresAt <= now)) void refresh();
}

export async function setName(name: string) {
  if (!serverMode) return demo_setName(name);
  await post("/api/play/name", { name });
}

export function setSetting<K extends keyof PlayerState["settings"]>(k: K, v: PlayerState["settings"][K]) {
  if (!serverMode) return demo_setSetting(k, v);
  const next = { ...deviceSettings(), [k]: v };
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  if (remote) {
    remote = { ...remote, settings: next };
    listeners.forEach((l) => l());
  }
}

/** Leave the current visit (for testing on one phone). */
export async function endVisit() {
  if (!serverMode) return demo_endVisit();
  await post("/api/play/leave");
}

/**
  Keep a guest's studs on any phone: sign in with Google. If the Google account is new it takes
  over this guest's studs; if it already has studs, the two are added together (server mergeGuest).
*/
export async function signInWithGoogle(): Promise<string | null> {
  const back = window.location.pathname;
  const r = await authClient.signIn.social({ provider: "google", callbackURL: back, errorCallbackURL: `${back}?signin=failed` });
  return r.error ? (r.error.message ?? "Couldn't start Google sign-in.") : null;
}

/** Send this guest's studs to the mobile app, which claims them and takes over from here. */
export async function moveToApp(): Promise<string | null> {
  try {
    const { token } = await call(() => api<{ token: string }>("/api/play/handoff", { body: {} }));
    window.location.href = `tiffin://claim?token=${encodeURIComponent(token)}`;
    return null;
  } catch (e) {
    return reasonOf(e);
  }
}

/** Start over: on the server this signs out and starts a fresh guest. */
export async function resetAll() {
  if (!serverMode) return demo_resetAll();
  await authClient.signOut();
  remote = null;
  await refresh();
}
