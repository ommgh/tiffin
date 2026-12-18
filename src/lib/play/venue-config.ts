import { useSyncExternalStore } from "react";

import { games } from "@/lib/games";

import { STUDS } from "./economy";

/*
  A venue's settings, as the cafe sets them in the console: name, tables, which games are on,
  studs per run and the rewards with their stud prices.

  Until accounts and the database exist this is kept on the device (localStorage), and the player
  app on the same device reads it, so the console and the demo table work together end to end.
  Moving to the API later means replacing load/save here, not the screens.
*/

export type Tone = "blue" | "yellow" | "coral";
export type Reward = { id: string; name: string; note: string; cost: number; tone: Tone; active?: boolean };

export type Venue = {
  id: string;
  name: string;
  area: string;
  /** table code prefix, e.g. CK for CK07 */
  prefix: string;
  tables: number;
  rewards: Reward[];
};

export type Earning = {
  checkIn: number;
  finish: number;
  personalBest: number;
  win: number;
  /** studs from play (finish + win) per visit */
  playCapPerVisit: number;
};

export type VenueConfig = {
  v: 1;
  name: string;
  area: string;
  tables: number;
  rewards: Reward[];
  /** game ids the cafe has switched off */
  gamesOff: string[];
  earning: Earning;
  /** most treats the cafe hands out in a day */
  dailyTreatCap: number;
};

export const DEMO_VENUE: Venue = {
  id: "copper-kettle",
  name: "Copper Kettle Cafe",
  area: "Demo cafe",
  prefix: "CK",
  tables: 12,
  rewards: [
    { id: "cookie", name: "Choco chip cookie", note: "Fresh from the counter", cost: 120, tone: "yellow" },
    { id: "chai", name: "Cutting chai", note: "Any time, any table", cost: 180, tone: "coral" },
    { id: "fries", name: "Peri peri fries", note: "A side on the house", cost: 260, tone: "yellow" },
    { id: "cold-coffee", name: "Cold coffee", note: "Regular size", cost: 340, tone: "blue" },
    { id: "brownie", name: "Brownie with ice cream", note: "The big one", cost: 480, tone: "coral" },
  ],
};

export const LIMITS = {
  tables: { min: 1, max: 99 },
  cost: { min: 20, max: 5000 },
  earning: { min: 0, max: 200 },
  cap: { min: 0, max: 1000 },
};

export const DEFAULT_CONFIG: VenueConfig = {
  v: 1,
  name: DEMO_VENUE.name,
  area: DEMO_VENUE.area,
  tables: DEMO_VENUE.tables,
  rewards: DEMO_VENUE.rewards.map((r) => ({ ...r, active: true })),
  gamesOff: [],
  earning: {
    checkIn: STUDS.checkIn,
    finish: STUDS.finish,
    personalBest: STUDS.personalBest,
    win: STUDS.win,
    playCapPerVisit: STUDS.playCapPerVisit,
  },
  dailyTreatCap: 40,
};

const KEY = `tiffin.venue.${DEMO_VENUE.id}.v1`;
const listeners = new Set<() => void>();
let cache: VenueConfig | null = null;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => {
  const x = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(hi, Math.max(lo, x));
};

/** Accepts anything from storage and returns a config that is always safe to use. */
function sanitize(raw: unknown): VenueConfig {
  const d = DEFAULT_CONFIG;
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<VenueConfig>;
  const known = new Set(games.map((g) => g.id));
  const tones: Tone[] = ["blue", "yellow", "coral"];
  const rewards = Array.isArray(r.rewards)
    ? r.rewards
        .filter((x): x is Reward => !!x && typeof x.id === "string" && typeof x.name === "string")
        .slice(0, 24)
        .map((x) => ({
          id: x.id.slice(0, 40),
          name: x.name.trim().slice(0, 40) || "Treat",
          note: typeof x.note === "string" ? x.note.slice(0, 60) : "",
          cost: clamp(x.cost, LIMITS.cost.min, LIMITS.cost.max, 120),
          tone: tones.includes(x.tone) ? x.tone : "yellow",
          active: x.active !== false,
        }))
    : d.rewards;
  const e = (r.earning ?? {}) as Partial<Earning>;
  const { min, max } = LIMITS.earning;
  return {
    v: 1,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 48) : d.name,
    area: typeof r.area === "string" ? r.area.trim().slice(0, 48) : d.area,
    tables: clamp(r.tables, LIMITS.tables.min, LIMITS.tables.max, d.tables),
    rewards,
    gamesOff: Array.isArray(r.gamesOff) ? r.gamesOff.filter((id) => typeof id === "string" && known.has(id)) : [],
    earning: {
      checkIn: clamp(e.checkIn, min, max, d.earning.checkIn),
      finish: clamp(e.finish, min, max, d.earning.finish),
      personalBest: clamp(e.personalBest, min, max, d.earning.personalBest),
      win: clamp(e.win, min, max, d.earning.win),
      playCapPerVisit: clamp(e.playCapPerVisit, LIMITS.cap.min, LIMITS.cap.max, d.earning.playCapPerVisit),
    },
    dailyTreatCap: clamp(r.dailyTreatCap, LIMITS.cap.min, LIMITS.cap.max, d.dailyTreatCap),
  };
}

/** The saved config, or the defaults on the server and when nothing is saved. */
export function loadVenueConfig(): VenueConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? sanitize(JSON.parse(raw)) : DEFAULT_CONFIG;
  } catch {
    cache = DEFAULT_CONFIG;
  }
  return cache;
}

export function saveVenueConfig(next: VenueConfig | ((cur: VenueConfig) => VenueConfig)) {
  const value = sanitize(typeof next === "function" ? next(loadVenueConfig()) : next);
  cache = value;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage blocked: keep it for this page */
  }
  listeners.forEach((l) => l());
}

export function resetVenueConfig() {
  cache = DEFAULT_CONFIG;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** The venue config in a component. Renders the defaults on the server, then the saved values. */
export function useVenueConfig(): VenueConfig {
  return useSyncExternalStore(subscribe, loadVenueConfig, () => DEFAULT_CONFIG);
}

/** The demo venue with the cafe's settings applied. Guests only see rewards that are switched on. */
export function applyConfig(base: Venue, cfg: VenueConfig): Venue {
  return { ...base, name: cfg.name, area: cfg.area, tables: cfg.tables, rewards: cfg.rewards.filter((r) => r.active !== false) };
}
