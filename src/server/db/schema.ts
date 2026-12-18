import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/*
  Tiffin's database. Studs live per venue and are never bought, sold, wagered or cashed out:
  the only things that move them are play, check-ins, streaks and treat swaps, and every move
  is written to the ledger. player_venues.studs is the running balance of that ledger.
*/

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();

export type EarningJson = { checkIn: number; finish: number; personalBest: number; win: number; playCapPerVisit: number };

/** A cafe or restaurant on Tiffin. */
export const venues = pgTable("venues", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  area: text("area").notNull().default(""),
  /** table code prefix, e.g. CK for CK07 */
  prefix: text("prefix").notNull().unique(),
  tables: integer("tables").notNull().default(12),
  gamesOff: text("games_off").array().notNull().default(sql`'{}'::text[]`),
  earning: jsonb("earning").$type<EarningJson>().notNull(),
  /** most treats handed out in a day */
  dailyTreatCap: integer("daily_treat_cap").notNull().default(40),
  createdAt: created(),
});

/** The treats a venue swaps for studs. */
export const rewards = pgTable(
  "rewards",
  {
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    name: text("name").notNull(),
    note: text("note").notNull().default(""),
    cost: integer("cost").notNull(),
    tone: text("tone").notNull().default("yellow"),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.venueId, t.id] })],
);

/** People who run a venue's console. */
export const staff = pgTable("staff", {
  id: text("id").primaryKey(),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** stored lower-case */
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"owner" | "staff">().notNull().default("staff"),
  createdAt: created(),
});

/** Console sign-ins. The id is a SHA-256 of the cookie token, so a leaked table can't sign anyone in. */
export const staffSessions = pgTable(
  "staff_sessions",
  {
    id: text("id").primaryKey(),
    staffId: text("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
  },
  (t) => [index("staff_sessions_staff_idx").on(t.staffId)],
);

/**
  Players. Everyone starts as a guest (a random token in a cookie, stored here hashed).
  Phone and Google sign-in attach to the same row later, so guest studs carry over.
*/
export const players = pgTable("players", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  name: text("name").notNull().default(""),
  phone: text("phone").unique(),
  googleSub: text("google_sub").unique(),
  createdAt: created(),
  lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
});

/** A player's standing at one venue. */
export const playerVenues = pgTable(
  "player_venues",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    studs: integer("studs").notNull().default(0),
    visits: integer("visits").notNull().default(0),
    /** ISO weeks with a visit, like 2026-W51 */
    weeks: text("weeks").array().notNull().default(sql`'{}'::text[]`),
    /** streak milestone (4, 8) to the week it was last paid */
    streakPaid: jsonb("streak_paid").$type<Record<string, string>>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.venueId] })],
);

/** The 3 hours after a table scan. All earning happens inside a visit. */
export const visits = pgTable(
  "visits",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    tableCode: text("table_code").notNull(),
    startedAt: ts("started_at").notNull(),
    expiresAt: ts("expires_at").notNull(),
    /** studs from play so far, for the per-visit cap */
    playEarned: integer("play_earned").notNull().default(0),
    /** games whose personal-best bonus this visit already paid */
    bestsPaid: text("bests_paid").array().notNull().default(sql`'{}'::text[]`),
  },
  (t) => [index("visits_player_idx").on(t.playerId, t.expiresAt), index("visits_venue_idx").on(t.venueId, t.startedAt)],
);

/** Every finished game. seed, ticks and inputs are kept so runs can be replayed and checked. */
export const runs = pgTable(
  "runs",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    visitId: text("visit_id").references(() => visits.id, { onDelete: "set null" }),
    game: text("game").notNull(),
    score: integer("score").notNull(),
    seed: bigint("seed", { mode: "number" }).notNull(),
    ticks: integer("ticks").notNull(),
    inputs: integer("inputs").notNull(),
    won: boolean("won"),
    studs: integer("studs").notNull().default(0),
    best: boolean("best").notNull().default(false),
    createdAt: created(),
  },
  (t) => [index("runs_player_idx").on(t.playerId, t.createdAt), index("runs_venue_idx").on(t.venueId, t.createdAt)],
);

export const bests = pgTable(
  "bests",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    game: text("game").notNull(),
    score: integer("score").notNull(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.game] })],
);

/** Every stud earned or spent, with why. */
export const ledger = pgTable(
  "ledger",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    studs: integer("studs").notNull(),
    reason: text("reason").notNull(),
    createdAt: created(),
  },
  (t) => [index("ledger_player_idx").on(t.playerId, t.createdAt), index("ledger_venue_idx").on(t.venueId, t.createdAt)],
);

/** A treat swap: the studs are held and a 4-digit code shows for 10 minutes until staff confirm it. */
export const redemptions = pgTable(
  "redemptions",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    rewardId: text("reward_id").notNull(),
    name: text("name").notNull(),
    cost: integer("cost").notNull(),
    code: text("code").notNull(),
    status: text("status").$type<"active" | "used" | "expired">().notNull().default("active"),
    createdAt: created(),
    expiresAt: ts("expires_at").notNull(),
    confirmedAt: ts("confirmed_at"),
    confirmedBy: text("confirmed_by").references(() => staff.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("redemptions_active_code_idx").on(t.venueId, t.code).where(sql`${t.status} = 'active'`),
    index("redemptions_player_idx").on(t.playerId, t.createdAt),
    index("redemptions_venue_idx").on(t.venueId, t.createdAt),
  ],
);
