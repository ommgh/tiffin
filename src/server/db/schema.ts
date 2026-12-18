import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  index,
  doublePrecision,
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

/** The spend card: rupees billed across visits fill a card that ends in a treat. Never turns into studs. */
export type SpendCardJson = { on: boolean; threshold: number; reward: string; headStartPct: number; maxBill: number; expiryDays: number };
/** Monthly leaderboards: the top players each month win a prize the cafe hands over in person. */
export type BoardJson = { on: boolean; prize: string; winners: number };

export const SPEND_CARD_DEFAULT: SpendCardJson = { on: false, threshold: 1000, reward: "Free cookie", headStartPct: 20, maxBill: 5000, expiryDays: 90 };
export const BOARD_DEFAULT: BoardJson = { on: false, prize: "", winners: 3 };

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
  /** the public demo cafe: guests may confirm their own codes there, and no presence checks run */
  demo: boolean("demo").notNull().default(false),
  /** signs each table's QR key (core/presence.ts); a new secret makes every printed card stop paying */
  tableSecret: text("table_secret").notNull().default(sql`replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')`),
  /** the cafe's map pin; when set, studs need a check-in within radiusM of it */
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  radiusM: integer("radius_m").notNull().default(150),
  spendCard: jsonb("spend_card").$type<SpendCardJson>().notNull().default(SPEND_CARD_DEFAULT),
  board: jsonb("board").$type<BoardJson>().notNull().default(BOARD_DEFAULT),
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

/*
  Accounts (Better Auth). Everyone is a row in "user": guests are anonymous users made on their
  first visit, and staff sign in with email and password. When a guest signs up for real, their
  studs, visits and runs move to the new account (see core/players.ts mergeGuest).
*/
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  createdAt: created(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Who runs which venue's console. */
export const venueMembers = pgTable(
  "venue_members",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    role: text("role").$type<"owner" | "staff">().notNull().default("staff"),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.venueId] }), index("venue_members_venue_idx").on(t.venueId)],
);

/** A player's standing at one venue. */
export const playerVenues = pgTable(
  "player_venues",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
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
      .references(() => user.id, { onDelete: "cascade" }),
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
    /** passed the location check; an unverified visit can play but pays no studs */
    verified: boolean("verified").notNull().default(true),
    /** 4 digits the guest shows so staff can add the bill to their spend card */
    billCode: text("bill_code"),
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
      .references(() => user.id, { onDelete: "cascade" }),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    visitId: text("visit_id").references(() => visits.id, { onDelete: "set null" }),
    game: text("game").notNull(),
    score: integer("score").notNull(),
    seed: bigint("seed", { mode: "number" }).notNull(),
    ticks: integer("ticks").notNull(),
    inputs: integer("inputs").notNull(),
    won: boolean("won"),
    studs: integer("studs").notNull().default(0),
    /** passed the server's check (ticket, replay, time played); unchecked runs pay nothing and stay off boards */
    checked: boolean("checked").notNull().default(false),
    /** why a run didn't pass, for the log */
    checkNote: text("check_note"),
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
      .references(() => user.id, { onDelete: "cascade" }),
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
      .references(() => user.id, { onDelete: "cascade" }),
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
      .references(() => user.id, { onDelete: "cascade" }),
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
    confirmedBy: text("confirmed_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("redemptions_active_code_idx").on(t.venueId, t.code).where(sql`${t.status} = 'active'`),
    index("redemptions_player_idx").on(t.playerId, t.createdAt),
    index("redemptions_venue_idx").on(t.venueId, t.createdAt),
  ],
);

/** A guest's spend card at one cafe. progress is in rupees and includes the head start. */
export const spendCards = pgTable(
  "spend_cards",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    progress: integer("progress").notNull().default(0),
    completed: integer("completed").notNull().default(0),
    startedAt: ts("started_at").notNull(),
    lastEntryAt: ts("last_entry_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.venueId] })],
);

/** Every bill staff typed in, one per visit. Voided entries stay for the owner's log. */
export const spendEntries = pgTable(
  "spend_entries",
  {
    id: text("id").primaryKey(),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visitId: text("visit_id").references(() => visits.id, { onDelete: "set null" }),
    tableCode: text("table_code").notNull().default(""),
    amount: integer("amount").notNull(),
    progressAfter: integer("progress_after").notNull(),
    /** this bill filled the card: staff hand over the card's treat */
    completedCard: boolean("completed_card").notNull().default(false),
    reward: text("reward").notNull().default(""),
    enteredBy: text("entered_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: created(),
    voidedAt: ts("voided_at"),
    voidedBy: text("voided_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [index("spend_entries_venue_idx").on(t.venueId, t.createdAt), index("spend_entries_visit_idx").on(t.visitId)],
);

/** A monthly leaderboard prize the cafe handed over. game is a game id or "overall". */
export const prizeClaims = pgTable(
  "prize_claims",
  {
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    game: text("game").notNull(),
    rank: integer("rank").notNull(),
    playerId: text("player_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    prize: text("prize").notNull(),
    claimedAt: ts("claimed_at").notNull(),
    claimedBy: text("claimed_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [primaryKey({ columns: [t.venueId, t.month, t.game, t.rank] })],
);

/** A run's ticket: the server picks the seed when a game starts, and the finished run must bring it back. */
export const runTickets = pgTable(
  "run_tickets",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    game: text("game").notNull(),
    seed: bigint("seed", { mode: "number" }).notNull(),
    issuedAt: ts("issued_at").notNull(),
    usedAt: ts("used_at"),
  },
  (t) => [index("run_tickets_player_idx").on(t.playerId, t.issuedAt)],
);
