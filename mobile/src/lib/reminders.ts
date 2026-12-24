import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { Platform } from "react-native";

import { planReminders, type Reminder, type Sent } from "~/features/me/reminder-plan";

import { getPlayer, getSettings, onPlayer, setSetting } from "./store";

/*
  Reminders are local notifications: the phone schedules them itself and nothing is sent to a push
  server. features/me/reminder-plan.ts decides what and when; this file keeps the phone's schedule in step.
*/

const KEY = "tiffin.reminders.v1";
const CHANNEL = "reminders";
/** marks our own, so nothing else on the schedule is touched */
const PREFIX = "tiffin-reminder-";
const KEEP_SENT_MS = 60 * 24 * 60 * 60_000;

type Memory = {
  /** what is on the phone's schedule */
  plan: Reminder[];
  /** what has gone out, for the weekly limit */
  sent: Sent[];
  /** they said yes or no to reminders once, so the app doesn't offer again */
  answered: boolean;
};

let memory: Memory | null = null;

async function load(): Promise<Memory> {
  if (!memory) {
    let saved: Partial<Memory> = {};
    try {
      saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") as Partial<Memory>;
    } catch {
      /* unreadable: start fresh */
    }
    memory ??= { plan: saved.plan ?? [], sent: saved.sent ?? [], answered: saved.answered ?? false };
  }
  return memory;
}

const save = (m: Memory) => {
  memory = m;
  return AsyncStorage.setItem(KEY, JSON.stringify(m)).catch(() => {});
};

const mayNotify = (p: Notifications.NotificationPermissionsStatus) => p.granted || p.ios?.status === IosAuthorizationStatus.PROVISIONAL;

/** Whether the phone lets Tiffin show notifications. */
export async function remindersAllowed(): Promise<boolean> {
  try {
    return mayNotify(await Notifications.getPermissionsAsync());
  } catch {
    return false;
  }
}

/** Android needs a channel before it asks for permission or shows anything. */
async function channel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Streaks and treats", importance: AndroidImportance.DEFAULT });
}

/** Work out the plan again and put it on the phone's schedule. */
async function rebuild() {
  const now = Date.now();
  const m = await load();
  // whatever was due has been shown
  const sent = [...m.sent, ...m.plan.filter((r) => r.at <= now).map((r) => ({ kind: r.kind, at: r.at }))].filter((s) => now - s.at < KEEP_SENT_MS);
  const plan = getSettings().reminders && (await remindersAllowed()) ? planReminders(getPlayer(), now, sent) : [];

  const ours = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(PREFIX));
  const waiting = m.plan.filter((r) => r.at > now);
  if (ours.length === plan.length && JSON.stringify(waiting) === JSON.stringify(plan)) {
    if (sent.length !== m.sent.length) await save({ ...memory!, plan, sent });
    return;
  }
  for (const n of ours) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  if (plan.length) await channel();
  for (const r of plan)
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + r.id,
      content: { title: r.title, body: r.body, data: { url: r.url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  await save({ ...memory!, plan, sent });
}

let queue: Promise<void> = Promise.resolve();
/** One rebuild at a time, so two never schedule the same reminder. Never throws. */
const sync = () => (queue = queue.then(rebuild).catch(() => {}));

const SETTLE_MS = 800;
let started = false;

/** Keep reminders in step with the player's state. Called once in _layout.tsx, after the saved state is read. */
export function startReminders() {
  if (started || Platform.OS === "web") return;
  started = true;
  // with the app open the screen already says it
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false }),
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  onPlayer(() => {
    clearTimeout(timer);
    timer = setTimeout(sync, SETTLE_MS);
  });
  void sync();
}

/** Turn reminders on or off, asking the phone's permission if needed. Resolves to whether they are on now. */
export async function setRemindersOn(on: boolean): Promise<boolean> {
  await answerReminders();
  let allowed = false;
  if (on) {
    try {
      await channel();
      allowed = (await remindersAllowed()) || mayNotify(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }));
    } catch {
      allowed = false;
    }
  }
  setSetting("reminders", on && allowed);
  await sync();
  return on && allowed;
}

/** Whether the app has already offered reminders and got an answer. */
export const remindersAnswered = async () => (await load()).answered;
export async function answerReminders() {
  const m = await load();
  if (!m.answered) await save({ ...m, answered: true });
}

/** Take everything off the schedule and forget what was sent. */
export async function clearReminders() {
  if (Platform.OS === "web") return;
  await sync();
  await save({ plan: [], sent: [], answered: (await load()).answered });
}
