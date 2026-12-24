import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import type { CheckInResponse, RedeemResponse, RunResponse, ServerPlayerState, StartResponse, VenueInfo, Visit } from "@/lib/play/api-types";

import { api, reasonOf } from "./api";
import { authClient } from "./auth";

/*
  The player's state on the phone. The server owns it (same API as the web app): every action posts
  to /api/play/* and gets the whole new state back. The last state is kept on the phone so the app
  opens with something to show when the cafe wifi is down.
*/

export type { LedgerEntry, Redemption, RunRecord, VenueInfo, VenueStats, Visit } from "@/lib/play/api-types";
export type Player = ServerPlayerState;
export type ThemeChoice = "light" | "dark" | "system";
export type Settings = {
  sound: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  theme: ThemeChoice;
  /** has seen the first-run screens */
  welcomed: boolean;
  /** streak, treat and visit reminders (local notifications) */
  reminders: boolean;
};

type Snapshot = {
  player: Player | null;
  settings: Settings;
  /** saved state and settings have been read from the phone */
  ready: boolean;
  /** the last sync failed; the player shown may be old */
  offline: string | null;
};

const CACHE_KEY = "tiffin.state.v1";
const SETTINGS_KEY = "tiffin.settings.v1";
const DEFAULTS: Settings = { sound: true, haptics: true, reducedMotion: false, theme: "light", welcomed: false, reminders: false };

let snap: Snapshot = { player: null, settings: DEFAULTS, ready: false, offline: null };
const listeners = new Set<() => void>();
const get = () => snap;

function patch(p: Partial<Snapshot>) {
  snap = { ...snap, ...p };
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Calls fn after every change, with the new state. For code outside React (reminders). */
export const onPlayer = (fn: (p: Player | null, s: Settings) => void) => subscribe(() => fn(snap.player, snap.settings));

export const usePlayer = () => useSyncExternalStore(subscribe, () => get().player);
export const useSettings = () => useSyncExternalStore(subscribe, () => get().settings);
export const useReady = () => useSyncExternalStore(subscribe, () => get().ready);
export const useOffline = () => useSyncExternalStore(subscribe, () => get().offline);
export const getPlayer = () => get().player;
export const getSettings = () => get().settings;

let version = 0;

/** Take a state the server sent back. Every action below ends here. */
export function applyServer(player: Player) {
  version++;
  patch({ player, offline: null });
  AsyncStorage.setItem(CACHE_KEY, JSON.stringify(player)).catch(() => {});
}

let booted: Promise<void> | null = null;

/** Read the saved state, then sync. Safe to call more than once. */
export function boot(): Promise<void> {
  booted ??= (async () => {
    try {
      const [[, st], [, se]] = await AsyncStorage.multiGet([CACHE_KEY, SETTINGS_KEY]);
      patch({
        player: st ? (JSON.parse(st) as Player) : null,
        settings: { ...DEFAULTS, ...(se ? (JSON.parse(se) as Partial<Settings>) : {}) },
      });
    } catch {
      /* unreadable storage: start fresh */
    }
    patch({ ready: true });
    void refresh();
    AppState.addEventListener("change", (s) => {
      if (s === "active") void refresh();
    });
  })();
  return booted;
}

let fetching: Promise<void> | null = null;

/** Load the player's state from the server. Never throws; failures show in useOffline(). */
export function refresh(): Promise<void> {
  const from = version;
  fetching ??= api<Player>("/api/play/state")
    .then((p) => {
      // an action finished while this was on its way (a check-in from a cold-start link): its state is newer
      if (version === from) applyServer(p);
    })
    .catch((e) => patch({ offline: reasonOf(e) }))
    .finally(() => {
      fetching = null;
    });
  return fetching;
}

/** The current time, updated every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** The visit that is still running at `now`, if any. */
export const activeVisit = (p: Player | null, now: number): Visit | null => (p?.visit && p.visit.expiresAt > now ? p.visit : null);

/** The cafe to show: the one you're at, or else the one you visit most. Null for a brand-new guest. */
export function homeVenue(p: Player | null, now: number): VenueInfo | null {
  if (!p) return null;
  const id = activeVisit(p, now)?.venueId ?? Object.entries(p.venues).sort((a, b) => b[1].visits - a[1].visits)[0]?.[0];
  return (id && p.venueInfo[id]) || null;
}

/* ---------- actions ---------- */

export type Position = { lat: number; lng: number; acc: number };
export type CheckInResult = Exclude<CheckInResponse, { ok: true }> | Omit<Extract<CheckInResponse, { ok: true }>, "state">;

/** Check in at a table. key is the ?k= from its QR. */
export async function checkIn(code: string, o: { key?: string | null; position?: Position | null; skipLocation?: boolean } = {}): Promise<CheckInResult> {
  try {
    const r = await api<CheckInResponse>("/api/play/check-in", {
      code,
      k: o.key ?? undefined,
      position: o.position ?? undefined,
      skipLocation: o.skipLocation === true,
    });
    if (!r.ok) return r;
    const { state, ...rest } = r;
    applyServer(state);
    return rest;
  } catch (e) {
    return { ok: false, reason: reasonOf(e) };
  }
}

/** A game is starting: its ticket and seed, or null when the server can't be reached (the round is then practice). */
export async function startRun(game: string): Promise<StartResponse | null> {
  try {
    return await api<StartResponse>("/api/play/start", { game });
  } catch {
    return null;
  }
}

export type RunInput = {
  game: string;
  ticket: string | null;
  seed: number;
  score: number;
  won?: boolean | null;
  noBest?: boolean;
  ticks: number;
  /** the full input log; the server replays it and uses its own score */
  inputs: unknown[];
};
export type RunOutcome = Omit<RunResponse, "state"> & { error?: string };

/** Post a finished run. */
export async function recordRun({ ticket, ...run }: RunInput): Promise<RunOutcome> {
  try {
    const { state, ...out } = await api<RunResponse>("/api/play/run", { ...run, ticket: ticket ?? undefined });
    applyServer(state);
    return out;
  } catch (e) {
    return { awards: [], isBest: false, prevBest: null, practice: true, score: run.score, notice: null, error: `Your score didn't save: ${reasonOf(e)}` };
  }
}

export type RedeemResult = Exclude<RedeemResponse, { ok: true }> | Omit<Extract<RedeemResponse, { ok: true }>, "state">;

/** Swap studs for a treat: holds the studs and gives a 4-digit code for 10 minutes. */
export async function redeem(venueId: string, rewardId: string): Promise<RedeemResult> {
  try {
    const r = await api<RedeemResponse>("/api/play/redeem", { venueId, rewardId });
    if (!r.ok) return r;
    applyServer(r.state);
    return { ok: true, redemption: r.redemption };
  } catch (e) {
    return { ok: false, reason: reasonOf(e) };
  }
}

/** Post and take the new state. Resolves to an error message, or null when it worked. */
async function post(path: string, body: unknown = {}): Promise<string | null> {
  try {
    applyServer(await api<Player>(path, body));
    return null;
  } catch (e) {
    return reasonOf(e);
  }
}

export const cancelRedemption = (id: string) => post("/api/play/cancel", { id });
/** Demo cafe only: real cafes confirm codes in their console. */
export const confirmDemoRedemption = (id: string) => post("/api/play/confirm-demo", { id });
export const setName = (name: string) => post("/api/play/name", { name });
export const leaveTable = () => post("/api/play/leave");

export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  const settings = { ...snap.settings, [k]: v };
  patch({ settings });
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch(() => {});
}

/** Forget this account on the phone, then start again as a new guest. */
export async function signOut() {
  await authClient.signOut().catch(() => {});
  patch({ player: null });
  await AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
  await refresh();
}
