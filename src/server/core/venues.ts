import { and, eq, inArray, notInArray } from "drizzle-orm";

import { DEFAULT_CONFIG, sanitize, type Reward, type Venue, type VenueConfig } from "@/lib/play/venue-model";

import type { Tx } from "../db";
import { newTableSecret } from "./presence";
import { rewards, venues } from "../db/schema";

/*
  Venues and their console settings. The console sends a whole VenueConfig; it is clamped with the
  same sanitize() the device version uses, then written to venues and rewards.
*/

export type VenueRow = typeof venues.$inferSelect;
type RewardRow = typeof rewards.$inferSelect;

function toReward(r: RewardRow): Reward {
  return { id: r.id, name: r.name, note: r.note, cost: r.cost, tone: r.tone as Reward["tone"], active: r.active };
}

export function toConfig(v: VenueRow, rs: RewardRow[]): VenueConfig {
  return sanitize({
    v: 1,
    name: v.name,
    area: v.area,
    tables: v.tables,
    rewards: [...rs].sort((a, b) => a.sort - b.sort).map(toReward),
    gamesOff: v.gamesOff,
    earning: v.earning,
    dailyTreatCap: v.dailyTreatCap,
  });
}

/** The guest-facing venue: only rewards that are switched on. */
export function toVenue(v: VenueRow, rs: RewardRow[]): Venue {
  return {
    id: v.id,
    name: v.name,
    area: v.area,
    prefix: v.prefix,
    tables: v.tables,
    rewards: [...rs]
      .filter((r) => r.active)
      .sort((a, b) => a.sort - b.sort)
      .map(toReward),
  };
}

export async function getVenue(db: Tx, venueId: string) {
  const [v] = await db.select().from(venues).where(eq(venues.id, venueId));
  if (!v) return null;
  const rs = await db.select().from(rewards).where(eq(rewards.venueId, venueId));
  return { row: v, rewards: rs, config: toConfig(v, rs), venue: toVenue(v, rs) };
}

export async function getVenues(db: Tx, ids: string[]) {
  if (!ids.length) return [];
  const vs = await db.select().from(venues).where(inArray(venues.id, ids));
  const rs = await db.select().from(rewards).where(inArray(rewards.venueId, ids));
  return vs.map((v) => {
    const mine = rs.filter((r) => r.venueId === v.id);
    return { row: v, config: toConfig(v, mine), venue: toVenue(v, mine) };
  });
}

/** Parse a table code like "ck07" into its venue and table number. */
export async function findTable(db: Tx, raw: string) {
  const c = raw.trim().toUpperCase();
  const m = /^([A-Z]{2,4})(\d{1,3})$/.exec(c);
  if (!m) return null;
  const [, prefix, num] = m;
  const [v] = await db.select().from(venues).where(eq(venues.prefix, prefix));
  if (!v) return null;
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > v.tables) return null;
  return { venue: v, table: n, code: `${v.prefix}${String(n).padStart(2, "0")}` };
}

/** Write the console's settings. Rewards not in the list are removed. */
export async function saveConfig(db: Tx, venueId: string, input: unknown): Promise<VenueConfig> {
  const cfg = sanitize(input);
  // reward ids must be unique within the venue; keep the first of any repeats
  const seen = new Set<string>();
  const list = cfg.rewards.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  await db
    .update(venues)
    .set({
      name: cfg.name,
      area: cfg.area,
      tables: cfg.tables,
      gamesOff: cfg.gamesOff,
      earning: cfg.earning,
      dailyTreatCap: cfg.dailyTreatCap,
    })
    .where(eq(venues.id, venueId));
  const ids = list.map((r) => r.id);
  await db
    .delete(rewards)
    .where(ids.length ? and(eq(rewards.venueId, venueId), notInArray(rewards.id, ids)) : eq(rewards.venueId, venueId));
  for (const [sort, r] of list.entries()) {
    const values = { name: r.name, note: r.note, cost: r.cost, tone: r.tone, active: r.active !== false, sort };
    await db
      .insert(rewards)
      .values({ venueId, id: r.id, ...values })
      .onConflictDoUpdate({ target: [rewards.venueId, rewards.id], set: values });
  }
  return { ...cfg, rewards: list };
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "cafe";

/** Two to four letters for table codes, from the venue's name: "Copper Kettle" gives CK. */
export function prefixCandidates(name: string): string[] {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["THE", "AND", "CAFE", "CAFÉ"].includes(w));
  const letters = words.join("") || "TF";
  const initials = words.map((w) => w[0]).join("");
  const out = new Set<string>();
  if (initials.length >= 2) out.add(initials.slice(0, 3));
  if (letters.length >= 2) out.add(letters.slice(0, 2));
  if (initials.length >= 1 && letters.length >= 3) out.add((initials[0] + letters.slice(1, 3)).slice(0, 3));
  if (letters.length >= 3) out.add(letters.slice(0, 3));
  return [...out].filter((p) => p.length >= 2 && p.length <= 4);
}

/** A new venue with the default studs per run and starter rewards the cafe can edit. */
export async function createVenue(db: Tx, o: { name: string; area: string }) {
  const name = o.name.trim().slice(0, 48) || "My cafe";
  const area = o.area.trim().slice(0, 48);
  const taken = new Set((await db.select({ prefix: venues.prefix }).from(venues)).map((r) => r.prefix));
  const takenIds = new Set((await db.select({ id: venues.id }).from(venues)).map((r) => r.id));
  let prefix = prefixCandidates(name).find((p) => !taken.has(p));
  for (let i = 0; !prefix && i < 400; i++) {
    const a = String.fromCharCode(65 + (i % 26));
    const b = String.fromCharCode(65 + Math.floor(i / 26) % 26);
    const p = (prefixCandidates(name)[0]?.[0] ?? "T") + b + a;
    if (!taken.has(p)) prefix = p;
  }
  if (!prefix) throw new Error("no table prefix left");
  const base = slugify(name);
  let id = base;
  for (let i = 2; takenIds.has(id); i++) id = `${base}-${i}`;
  const d = DEFAULT_CONFIG;
  await db.insert(venues).values({
    id,
    name,
    area,
    prefix,
    tables: d.tables,
    gamesOff: [],
    earning: d.earning,
    dailyTreatCap: d.dailyTreatCap,
    tableSecret: newTableSecret(),
  });
  await saveConfig(db, id, { ...d, name, area });
  return (await getVenue(db, id))!;
}
