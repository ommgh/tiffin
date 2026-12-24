import type { ServerPlayerState } from "@/lib/play/api-types";
import { isoWeek, streakOf } from "@/lib/play/economy";

/*
  Which reminders to schedule, from the player's state. Pure, so it can be tested without a phone.
  There is no push server: the plan covers the next few weeks, because the app may stay closed until
  then. It is made again whenever the player's state changes, so a visit or a swap clears what it answers.
*/

export type ReminderKind = "code" | "streak" | "treat";
export type Reminder = { id: string; kind: ReminderKind; at: number; title: string; body: string; url: string };
export type Sent = { kind: ReminderKind; at: number };

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const WEEK = 7 * DAY;

/** most reminders in any 7 days */
const PER_WEEK = 2;
/** never earlier or later than this, in the phone's own time */
const DAY_FROM = 10;
const DAY_TO = 20;
/** late morning, with the weekend still ahead */
const STREAK_HOUR = 11;
/** chai time */
const TREAT_HOUR = 16;
/** a treat reminder waits this long after the app was last used... */
const TREAT_AFTER_DAYS = 3;
/** ...and this long after the one before it */
const TREAT_GAP = 14 * DAY;
/** phones may deliver a few minutes late, so well before a code runs out */
const CODE_BEFORE = 4 * MIN;

/** Local time on the day `days` after `from`. Date handles month ends and clock changes. */
function localAt(from: number, days: number, hour: number): number {
  const d = new Date(from);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour).getTime();
}

function daytime(at: number) {
  const h = new Date(at).getHours();
  return h >= DAY_FROM && h < DAY_TO;
}

/** Whether one more at `at` keeps every 7-day stretch within the limit. */
function fits(at: number, taken: number[]) {
  const t = [...taken, at].sort((a, b) => a - b);
  return t.every((_, i) => i + PER_WEEK >= t.length || t[i + PER_WEEK] - t[i] >= WEEK);
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export function planReminders(player: ServerPlayerState | null, now: number, sent: Sent[] = []): Reminder[] {
  if (!player) return [];
  const plan: Reminder[] = [];
  const add = (r: Reminder) => {
    if (r.at <= now || !daytime(r.at) || !fits(r.at, [...sent, ...plan].map((x) => x.at))) return false;
    plan.push(r);
    return true;
  };
  // most pressing first: later ones only get the room that is left
  for (const r of codes(player)) add(r);
  for (const r of streaks(player, now, sent)) add(r);
  treat(player, now, sent, plan, add);
  return plan.sort((a, b) => a.at - b.at);
}

function codes(p: ServerPlayerState): Reminder[] {
  return p.redemptions
    .filter((r) => r.status === "active")
    .map((r) => ({
      id: `code-${r.id}`,
      kind: "code",
      at: r.expiresAt - CODE_BEFORE,
      title: `Your code for ${r.name} runs out soon`,
      body: "Show it to the staff now. If it runs out, your studs come back.",
      url: `/treats?venue=${r.venueId}`,
    }));
}

/** Cafes worth a trip. The demo cafe isn't a place you can visit. */
const realCafes = (p: ServerPlayerState) =>
  Object.entries(p.venues).flatMap(([id, stats]) => {
    const info = p.venueInfo[id];
    return info && !info.demo ? [{ id, stats, info }] : [];
  });

/** One nudge at the weekend of each coming week in which a streak of 2 or more would miss its visit. */
function streaks(p: ServerPlayerState, now: number, sent: Sent[]): Reminder[] {
  const out: Reminder[] = [];
  const monday = -((new Date(now).getDay() + 6) % 7);
  // a streak outlives one missed week on a freeze, so it can need saving this week and the two after
  for (let k = 0; k < 3; k++) {
    const saturday = localAt(now, monday + k * 7 + 5, STREAK_HOUR);
    const sunday = localAt(now, monday + k * 7 + 6, STREAK_HOUR);
    const at = saturday > now ? saturday : sunday;
    // streaks count ISO weeks in UTC, so ask for the week this moment is in
    const week = isoWeek(at);
    if (sent.some((s) => s.kind === "streak" && isoWeek(s.at) === week)) continue;
    const [best] = realCafes(p)
      .filter((v) => !v.stats.weeks.includes(week))
      .map((v) => ({ ...v, ...streakOf(v.stats.weeks, week), missed: streakOf(v.stats.weeks, isoWeek(at + WEEK)).streak }))
      .filter((v) => v.streak >= 2)
      .sort((a, b) => b.streak - a.streak);
    if (!best) continue;
    const cafe = best.info.venue.name;
    const when = at === saturday ? "this weekend" : "today";
    const ends = best.missed === 0;
    out.push({
      id: `streak-${week}`,
      kind: "streak",
      at,
      title: ends ? `Your ${best.streak}-week streak at ${cafe} ends ${at === saturday ? "on Sunday" : "today"}` : `Keep your ${best.streak}-week streak at ${cafe} going`,
      body: ends ? `Drop in ${when} to keep it going. One visit is enough.` : `Drop in ${when}, or it uses ${best.freezesLeft === 1 ? "your last freeze" : "one of your 2 freezes"}.`,
      url: "/me",
    });
  }
  return out;
}

/** One treat they can already afford, a few quiet days from now. A treat they haven't had comes first. */
function treat(p: ServerPlayerState, now: number, sent: Sent[], plan: Reminder[], add: (r: Reminder) => boolean) {
  const [pick] = realCafes(p)
    .filter((v) => !p.redemptions.some((r) => r.status === "active" && r.venueId === v.id))
    .flatMap((v) =>
      v.info.venue.rewards
        .filter((r) => r.active !== false && r.cost <= v.stats.studs)
        .map((r) => ({ ...v, reward: r, had: p.redemptions.some((x) => x.status === "used" && x.venueId === v.id && x.rewardId === r.id) })),
    )
    .sort((a, b) => Number(a.had) - Number(b.had) || b.stats.visits - a.stats.visits || b.reward.cost - a.reward.cost);
  if (!pick) return;
  const last = Math.max(0, ...sent.filter((s) => s.kind === "treat").map((s) => s.at));
  for (let d = TREAT_AFTER_DAYS; d < TREAT_AFTER_DAYS + 28; d++) {
    const at = localAt(now, d, TREAT_HOUR);
    if (last && at - last < TREAT_GAP) continue;
    if ([...sent, ...plan].some((r) => sameDay(r.at, at))) continue;
    const done = add({
      id: "treat",
      kind: "treat",
      at,
      title: `${pick.reward.name} is yours for ${pick.reward.cost} studs`,
      body: `You have ${pick.stats.studs} at ${pick.info.venue.name}. Swap them next time you're in.`,
      url: `/treats?venue=${pick.id}`,
    });
    if (done) return;
  }
}
