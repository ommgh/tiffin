import { useSyncExternalStore } from "react";

import { api, serverMode } from "@/lib/backend";

import type { VenueInfo } from "./api-types";
import {
  DEFAULT_CONFIG,
  DEMO_VENUE,
  sanitize,
  type VenueConfig,
} from "./venue-model";

export * from "./venue-model";

/*
  A venue's settings, as the cafe sets them in the console: name, tables, which games are on,
  studs per run and the rewards with their stud prices.

  Until accounts and the database exist this is kept on the device (localStorage), and the player
  app on the same device reads it, so the console and the demo table work together end to end.
  Moving to the API later means replacing load/save here, not the screens.
*/

const KEY = `tiffin.venue.${DEMO_VENUE.id}.v1`;
const listeners = new Set<() => void>();
let cache: VenueConfig | null = null;

/*
  Server mode: the console loads its cafe's config from /api/console/config and saves through it;
  the player app sets the config of the cafe the guest is visiting (from its state), so game
  switches and studs per run follow the cafe.
*/
let remote: VenueConfig | null = null;
let saveError: string | null = null;
let pending = Promise.resolve();

function emit() {
  listeners.forEach((l) => l());
}

/** Server mode, player app: the visited cafe's rules, or none (nothing switched off). */
export function setRemoteVenueConfig(info: VenueInfo | null) {
  remote = info
    ? sanitize({
        ...DEFAULT_CONFIG,
        name: info.venue.name,
        area: info.venue.area,
        tables: info.venue.tables,
        rewards: info.venue.rewards,
        gamesOff: info.gamesOff,
        earning: info.earning,
      })
    : null;
  emit();
}

/** Server mode, console: the signed-in cafe's settings. */
export function setConsoleConfig(cfg: VenueConfig) {
  remote = sanitize(cfg);
  saveError = null;
  emit();
}

/** The last console save that failed, if any. */
export function venueSaveError() {
  return saveError;
}

/** The saved config, or the defaults on the server and when nothing is saved. */
export function loadVenueConfig(): VenueConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  if (serverMode) return remote ?? DEFAULT_CONFIG;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? sanitize(JSON.parse(raw)) : DEFAULT_CONFIG;
  } catch {
    cache = DEFAULT_CONFIG;
  }
  return cache;
}

export function saveVenueConfig(next: VenueConfig | ((cur: VenueConfig) => VenueConfig)) {
  const value = sanitize(typeof next === "function" ? next(loadVenueConfig()) : next);
  if (serverMode) {
    const before = remote;
    remote = value;
    saveError = null;
    emit();
    // saves go out one at a time, in order
    pending = pending.then(() =>
      api<{ config: VenueConfig }>("/api/console/config", { method: "PUT", body: value })
        .then((r) => {
          if (remote === value) remote = sanitize(r.config);
        })
        .catch((e: Error) => {
          if (remote === value) remote = before;
          saveError = e.message;
        })
        .finally(emit),
    );
    return;
  }
  cache = value;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage blocked: keep it for this page */
  }
  listeners.forEach((l) => l());
}

export function resetVenueConfig() {
  if (serverMode) {
    const cur = loadVenueConfig();
    saveVenueConfig({ ...DEFAULT_CONFIG, name: cur.name, area: cur.area });
    return;
  }
  cache = DEFAULT_CONFIG;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** The venue config in a component. Renders the defaults on the server, then the saved values. */
export function useVenueConfig(): VenueConfig {
  return useSyncExternalStore(subscribe, loadVenueConfig, () => DEFAULT_CONFIG);
}


/* Which cafe the console is running: the demo cafe on the device, or the signed-in cafe. */
type ConsoleVenue = { id: string; prefix: string; ready: boolean };
let consoleVenue: ConsoleVenue = { id: DEMO_VENUE.id, prefix: DEMO_VENUE.prefix, ready: !serverMode };

export function setConsoleVenue(v: { id: string; prefix: string }) {
  consoleVenue = { id: v.id, prefix: v.prefix, ready: true };
  emit();
}

const demoConsoleVenue: ConsoleVenue = { id: DEMO_VENUE.id, prefix: DEMO_VENUE.prefix, ready: !serverMode };

export function useConsoleVenue(): ConsoleVenue {
  return useSyncExternalStore(
    subscribe,
    () => consoleVenue,
    () => demoConsoleVenue,
  );
}

/** The last failed console save, for a notice in the console. */
export function useVenueSaveError(): string | null {
  return useSyncExternalStore(subscribe, venueSaveError, () => null);
}
