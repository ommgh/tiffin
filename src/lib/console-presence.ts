"use client";

import { useEffect, useSyncExternalStore } from "react";

import { api, serverMode } from "./backend";

/*
  The console's view of the presence checks: each table's QR key and the cafe's map pin.
  One copy is shared by Tables & QR and Settings, loaded once and refreshed after a change.
*/

export type Presence = {
  keys: Record<string, string>;
  demo: boolean;
  location: { lat: number; lng: number; radiusM: number } | null;
};

let current: Presence | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

const emit = () => subs.forEach((f) => f());
const set = (p: Presence) => {
  current = p;
  emit();
};

export function loadPresence(force = false) {
  if (!serverMode) return Promise.resolve();
  if (loading && !force) return loading;
  loading = api<Presence>("/api/console/presence")
    .then(set)
    .catch((e) => {
      console.error(e);
      loading = null;
    });
  return loading;
}

export function usePresence(): Presence | null {
  const p = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
    () => null,
  );
  useEffect(() => {
    void loadPresence();
  }, []);
  return p;
}

export async function savePin(lat: number, lng: number, radiusM: number) {
  set(await api<Presence>("/api/console/presence", { method: "PUT", body: { lat, lng, radiusM } }));
}

export async function clearPin() {
  set(await api<Presence>("/api/console/presence", { method: "PUT", body: { clear: true } }));
}

/** New QR codes for every table. The old printed cards stop paying. */
export async function rotateKeys() {
  set(await api<Presence>("/api/console/presence", { method: "POST", body: {} }));
}
