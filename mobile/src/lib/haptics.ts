import * as Haptics from "expo-haptics";

import { getSettings } from "./store";

/* Vibration cues, all behind the player's setting. They never throw: some phones have no motor. */

const run = (fn: () => Promise<void>) => {
  if (getSettings().haptics) fn().catch(() => {});
};

/** a button press */
export const tap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** a piece lands, a chop, a goal */
export const thud = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
/** studs earned, treat unlocked, new best */
export const cheer = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
/** a problem */
export const nope = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
