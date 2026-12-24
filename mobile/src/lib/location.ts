import * as Location from "expo-location";
import { Platform } from "react-native";

import type { Position } from "./store";

/** Why there is no position: said no, said no for good, only a rough area, location is off, or no fix in time. */
export type NoFix = "denied" | "blocked" | "rough" | "off" | "timeout";
export type Fix = { ok: true; position: Position } | { ok: false; why: NoFix };

const TIMEOUT_MS = 15_000;
/** an older fix is only good enough when it's this fresh and this sharp */
const RECENT = { maxAge: 60_000, requiredAccuracy: 100 };

// an approximate position is kilometres wide, so it can never say "at the cafe"
const isRough = (p: Location.LocationPermissionResponse) => p.ios?.accuracy === "reduced" || p.android?.accuracy === "coarse";

/** Already allowed, so check-in can look without asking first. */
export async function mayLocate(): Promise<boolean> {
  try {
    const p = await Location.getForegroundPermissionsAsync();
    return p.granted && !isRough(p);
  } catch {
    return false;
  }
}

/** Ask where the phone is, once. Shows the system permission prompt when needed. Never throws. */
export async function locate(): Promise<Fix> {
  try {
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted) return { ok: false, why: p.canAskAgain ? "denied" : "blocked" };
    if (isRough(p)) return { ok: false, why: "rough" };
    // Android can offer to switch location on right here; saying no is caught by the check below
    if (Platform.OS === "android") await Location.enableNetworkProviderAsync().catch(() => {});
    if (!(await Location.hasServicesEnabledAsync())) return { ok: false, why: "off" };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }).catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    const at = fresh ?? (await Location.getLastKnownPositionAsync(RECENT));
    if (!at) return { ok: false, why: "timeout" };
    // no accuracy means unknown, which the server treats as no help
    return { ok: true, position: { lat: at.coords.latitude, lng: at.coords.longitude, acc: at.coords.accuracy ?? 9999 } };
  } catch {
    return { ok: false, why: "timeout" };
  }
}
