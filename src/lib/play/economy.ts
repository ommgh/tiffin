/*
  The stud economy, from the Tiffin plan. Studs are earned per venue, inside a visit (3 hours after a
  table scan), and are never bought, sold, wagered or cashed out. Play is always free.
*/

export const VISIT_MS = 3 * 60 * 60 * 1000;
export const REDEEM_MS = 10 * 60 * 1000;

export const STUDS = {
  checkIn: 20,
  finish: 5,
  personalBest: 15,
  win: 10,
  /** studs from play (finish + win) per visit */
  playCapPerVisit: 60,
  streak4: 50,
  streak8: 150,
};

export const TIERS = [
  { name: "Regular", visits: 3 },
  { name: "Local", visits: 10 },
  { name: "Legend", visits: 25 },
] as const;

export function tierFor(visits: number) {
  let tier: (typeof TIERS)[number] | null = null;
  for (const t of TIERS) if (visits >= t.visits) tier = t;
  const next = TIERS.find((t) => visits < t.visits) ?? null;
  return { tier, next };
}

export type Award = { reason: string; studs: number };

/**
 * Studs for one finished run. Pure: takes what this visit has already paid out and returns the awards.
 * Everyone earns something on every run, until the visit's play cap is reached.
 */
export function awardsForRun(o: {
  playEarned: number;
  isBest: boolean;
  bestPaidThisVisit: boolean;
  won: boolean | null | undefined;
  /** the venue's studs per run; the plan's defaults when left out */
  earn?: { finish: number; win: number; personalBest: number; playCapPerVisit: number };
}): Award[] {
  const earn = o.earn ?? STUDS;
  const out: Award[] = [];
  let room = Math.max(0, earn.playCapPerVisit - o.playEarned);
  const finish = Math.min(earn.finish, room);
  if (finish > 0) out.push({ reason: "Finished a game", studs: finish });
  room -= finish;
  if (o.won) {
    const win = Math.min(earn.win, room);
    if (win > 0) out.push({ reason: "Won the match", studs: win });
  }
  if (o.isBest && !o.bestPaidThisVisit && earn.personalBest > 0)
    out.push({ reason: "New personal best", studs: earn.personalBest });
  return out;
}

/** ISO week id like "2026-W51", from a timestamp. */
export function isoWeek(ms: number): string {
  const d = new Date(ms);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function weekIndex(id: string): number {
  const [y, w] = id.split("-W").map(Number);
  return y * 53 + w;
}

/** Current weekly streak, allowing up to 2 freezes (missed weeks) in the last 12 weeks. */
export function streakOf(weeks: string[], nowWeek: string) {
  const set = new Set(weeks.map(weekIndex));
  const now = weekIndex(nowWeek);
  let streak = 0;
  let freezes = 0;
  // the current week counts if visited; if not, the streak is still alive from last week
  let i = set.has(now) ? now : now - 1;
  for (; i > now - 120; i--) {
    if (set.has(i)) streak++;
    else if (freezes < 2 && set.has(i - 1) && now - i <= 12) freezes++;
    else break;
  }
  return { streak, freezesUsed: freezes, freezesLeft: 2 - freezes };
}
