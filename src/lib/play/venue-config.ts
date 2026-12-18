import { useSyncExternalStore } from "react";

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

/** The saved config, or the defaults on the server and when nothing is saved. */
export function loadVenueConfig(): VenueConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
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
  cache = value;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage blocked: keep it for this page */
  }
  listeners.forEach((l) => l());
}

export function resetVenueConfig() {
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

