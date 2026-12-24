import { usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState, useSyncExternalStore } from "react";

import { api, ApiError, reasonOf } from "./api";
import { authClient } from "./auth";
import { clearReminders } from "./reminders";
import { applyServer, getPlayer, onPlayer, refresh, setSetting, signOut, type Player } from "./store";

/*
  Signing in with Google, and leaving.

  The server moves a guest's studs into the Google account during sign-in when it can still tell who
  the guest was. The handoff token is the safety net: made while still a guest, kept in the keychain,
  and claimed afterwards until the server says the studs have moved. Nobody loses studs to bad wifi.
*/

type Pending = {
  token: string;
  /** the guest whose studs are moving */
  guestId: string;
  at: number;
  /** the server says they already went to an account, but this phone isn't signed in to it */
  moved?: boolean;
};

const KEY = "tiffin.handoff";
/** how long the server takes a token (HANDOFF_MS in src/server/core/account.ts) */
const TOKEN_MS = 15 * 60_000;

/**
  What to tell the player about studs on the move.
  moving: will finish by itself; signin: they're in the Google account, sign in to see them; check: we couldn't tell.
*/
export type StudsNotice = { kind: "moving" } | { kind: "signin" } | { kind: "check"; guestId: string } | null;

let notice: StudsNotice = null;
const listeners = new Set<() => void>();
function setNotice(n: StudsNotice) {
  notice = n;
  listeners.forEach((l) => l());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const useStudsNotice = () => useSyncExternalStore(subscribe, () => notice);

/** undefined until the keychain has been read */
let pending: Pending | null | undefined;

async function readPending(): Promise<Pending | null> {
  if (pending === undefined) {
    try {
      pending = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? "null") as Pending | null;
    } catch {
      pending = null;
    }
  }
  return pending;
}

async function keepPending(p: Pending | null) {
  pending = p;
  try {
    if (p) await SecureStore.setItemAsync(KEY, JSON.stringify(p));
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    /* it still counts until the app closes */
  }
}

/** Move a guest's studs into whoever is signed in here. Null when it worked, or why it didn't. */
export async function claimHandoff(token: string): Promise<string | null> {
  try {
    applyServer(await api<Player>("/api/play/claim", { token }));
    return null;
  } catch (e) {
    return reasonOf(e);
  }
}

/** true when trying again later could still work */
const later = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || e.status === 429;

let settling: Promise<void> | null = null;

/** Finish a sign-in that was cut short, if there is one. Never throws. */
function settle(): Promise<void> {
  settling ??= (async () => {
    const p = await readPending();
    if (!p) return;
    let me: Player;
    try {
      // the saved state may be older than the sign-in, so ask the server who we are
      me = await api<Player>("/api/play/state");
    } catch {
      return;
    }
    if (me.guestId === p.guestId) {
      // still the same guest, so nothing moved. The browser may yet finish; after a while it won't.
      if (Date.now() - p.at > TOKEN_MS) await keepPending(null);
      return applyServer(me);
    }
    if (p.moved) {
      if (!me.account.isGuest) await keepPending(null);
      setNotice(me.account.isGuest ? { kind: "signin" } : null);
      return applyServer(me);
    }
    try {
      const moved = await api<Player>("/api/play/claim", { token: p.token });
      await keepPending(null);
      setNotice(null);
      return applyServer(moved);
    } catch (e) {
      if (later(e)) setNotice({ kind: "moving" });
      else if (e instanceof ApiError && e.status === 409) {
        // already moved, by the sign-in itself
        await keepPending(me.account.isGuest ? { ...p, moved: true } : null);
        setNotice(me.account.isGuest ? { kind: "signin" } : null);
      } else {
        // the token ran out before we got through
        await keepPending(null);
        setNotice({ kind: "check", guestId: p.guestId });
      }
      applyServer(me);
    }
  })()
    .catch(() => {})
    .finally(() => {
      settling = null;
    });
  return settling;
}

export const dismissStudsNotice = () => setNotice(null);

const RETRY_MS = 10_000;
let started = false;

/** Finish any cut-short sign-in now, and after later syncs until it's done. Called once in _layout.tsx. */
export function startAccount() {
  if (started) return;
  started = true;
  let last = getPlayer();
  let tried = Date.now();
  onPlayer((p) => {
    // a new state means the server is reachable again; another player in it means there are studs to move
    if (p === last) return;
    last = p;
    if (!p || !pending || p.guestId === pending.guestId || (pending.moved && p.account.isGuest)) return;
    if (signingIn || settling || Date.now() - tried < RETRY_MS) return;
    tried = Date.now();
    void settle();
  });
  void settle();
}

/** One sign-in at a time, whichever screen the button is on. */
let signingIn: Promise<string | null> | null = null;

/** Tabs the browser can hand back to. Coming back to a game would restart it. */
const RETURN_TO = ["/treats", "/leaders", "/me"];

async function googleSignIn(path: string): Promise<string | null> {
  try {
    if (await readPending()) await settle();
    const guest = getPlayer() ?? (await api<Player>("/api/play/state"));
    if (!guest.account.isGuest) return null;
    const { token } = await api<{ token: string }>("/api/play/handoff", {});
    const before = pending ?? null;
    await keepPending({ token, guestId: guest.guestId, at: Date.now() });

    const back = RETURN_TO.includes(path) ? path : "/me";
    const r = await authClient.signIn.social({ provider: "google", callbackURL: back, errorCallbackURL: back });
    if (r.error) {
      await keepPending(before);
      return r.error.status === 404 ? "Google sign-in isn't switched on yet." : "Google sign-in isn't working right now. Try again in a bit.";
    }
    // that resolves when the browser closes, signed in or not, so ask the server which it was
    await settle();
    const me = await api<Player>("/api/play/state");
    applyServer(me);
    if (me.guestId === guest.guestId) return "Google sign-in didn't finish. Your studs are still here.";
    // cut off right after Google said yes: the studs notice explains where they went
    return me.account.isGuest ? "That got cut off. Sign in once more." : null;
  } catch (e) {
    // the saved state was old: this phone is signed in already
    if (e instanceof ApiError && e.status === 400) {
      await refresh();
      if (getPlayer()?.account.isGuest === false) return null;
    }
    return reasonOf(e);
  }
}

/** Sign in with Google and bring this guest's studs along. */
export function useGoogleSignIn(): { signIn(): Promise<void>; busy: boolean; error: string | null } {
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signIn = async () => {
    setBusy(true);
    setError(null);
    signingIn ??= googleSignIn(path).finally(() => {
      signingIn = null;
    });
    setError(await signingIn);
    setBusy(false);
  };
  return { signIn, busy, error };
}

/** Forget this account on the phone and start as a new guest. */
export async function startOver() {
  await keepPending(null);
  setNotice(null);
  setSetting("reminders", false);
  await clearReminders();
  await signOut();
}

/** Delete the account on the server, then start over here. Null when it worked, or why it didn't. */
export async function deleteAccount(): Promise<string | null> {
  try {
    await api("/api/play/delete-account", {});
  } catch (e) {
    return reasonOf(e);
  }
  await startOver();
  return null;
}
