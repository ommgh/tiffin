"use client";

import { Gift, QrCode, Ticket } from "lucide-react";
import Link from "next/link";

import { useEffect, useState } from "react";

import { api, serverMode } from "@/lib/backend";
import { games } from "@/lib/games";
import { useNow } from "@/lib/play/store";
import { useVenueConfig } from "@/lib/play/venue-config";
import { cn } from "@/lib/utils";

import { PageHead, Panel } from "./shell";

/*
  Example week for the demo cafe. Fixed numbers (not random) so every render matches.
  Replaced by real counts from the runs, visits and redemptions tables once the database is in.
*/
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const VISITS = [38, 42, 35, 51, 67, 88, 74];
const PLAYS_PER_VISIT = 3.4;
const PLAYS_BY_GAME: Record<string, number> = {
  timber: 412,
  "brick-stack": 368,
  ludo: 251,
  "air-hockey": 233,
  "block-fit": 190,
  "four-up": 164,
  "snakes-ladders": 151,
  "tap-tug": 122,
  "daily-brick": 98,
  "quick-draw": 87,
};
const RECENT = [
  { code: "4821", treat: "Cold coffee", table: "07", ago: "12 min ago" },
  { code: "1937", treat: "Choco chip cookie", table: "03", ago: "38 min ago" },
  { code: "5520", treat: "Cutting chai", table: "11", ago: "1 h ago" },
  { code: "7064", treat: "Peri peri fries", table: "05", ago: "2 h ago" },
];

type Live = {
  visits: number;
  runs: number;
  treats: number;
  studsSpent: number;
  topGames: { game: string; runs: number }[];
  days: { day: string; visits: number; runs: number }[];
};
type Recent = { id: string; code: string; name: string; cost: number; confirmedAt: number };

/** Server mode: the last 7 days from the database, refreshed every 30 seconds. */
function useLive() {
  const [live, setLive] = useState<Live | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  useEffect(() => {
    if (!serverMode) return;
    const load = () =>
      Promise.all([api<Live>("/api/console/overview"), api<{ confirmed: Recent[] }>("/api/console/codes")])
        .then(([o, c]) => {
          setLive(o);
          setRecent(c.confirmed);
        })
        .catch(() => {});
    void load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, []);
  return { live, recent };
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ago(ms: number, now: number | null) {
  if (!now) return "";
  const m = Math.max(0, Math.round((now - ms) / 60000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
}

export function ConsoleOverview() {
  const cfg = useVenueConfig();
  const { live, recent } = useLive();
  const now = useNow(60_000);
  const days = live ? live.days.map((d) => WEEKDAY[new Date(`${d.day}T00:00:00Z`).getUTCDay()]) : DAYS;
  const dayVisits = live ? live.days.map((d) => d.visits) : VISITS;
  const playsBy: Record<string, number> = live ? Object.fromEntries(live.topGames.map((g) => [g.game, g.runs])) : PLAYS_BY_GAME;
  const visits = live ? live.visits : VISITS.reduce((a, b) => a + b, 0);
  const plays = live ? live.runs : Math.round(visits * PLAYS_PER_VISIT);
  const treats = live ? live.treats : 96;
  const regulars = 57;
  const peak = Math.max(1, ...dayVisits);
  const onGames = games.filter((g) => !cfg.gamesOff.includes(g.id));
  const top = [...onGames]
    .sort((a, b) => (playsBy[b.id] ?? 0) - (playsBy[a.id] ?? 0))
    .slice(0, 5);
  const topMax = Math.max(1, ...top.map((g) => playsBy[g.id] ?? 0));
  const rows = serverMode
    ? recent.map((r) => ({ key: r.id, code: r.code, treat: r.name, table: null as string | null, ago: ago(r.confirmedAt, now) }))
    : RECENT.map((r) => ({ key: r.code, ...r }));

  return (
    <>
      <PageHead
        title="Overview"
        body={
          serverMode
            ? `How ${cfg.name} played in the last 7 days.`
            : `How ${cfg.name} played this week. These are example numbers; live counts show once Tiffin runs on the database.`
        }
        action={
          <Link href="/console/redeem" className="tf-btn tf-btn--sm self-start">
            <Ticket className="size-4" /> Redeem a code
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Visits this week"
          value={visits}
          note={serverMode ? "Last 7 days" : "+18% on last week"}
          tone="blue"
        />
        <Kpi
          label="Games played"
          value={plays}
          note={visits ? `${(plays / visits).toFixed(1)} per visit` : "No visits yet"}
          tone="coral"
        />
        <Kpi
          label="Treats redeemed"
          value={treats}
          note={`Daily cap ${cfg.dailyTreatCap}`}
          tone="yellow"
        />
        {serverMode ? (
          <Kpi label="Studs swapped" value={live?.studsSpent ?? 0} note="For treats, last 7 days" tone="blue" />
        ) : (
          <Kpi label="Regulars" value={regulars} note="3 or more visits" tone="blue" />
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Visits by day"
          body="A visit starts when a guest scans a table and lasts 3 hours."
        >
          <div className="flex h-44 items-end gap-2 sm:gap-3">
            {dayVisits.map((v, i) => (
              <div
                key={`${days[i]}-${i}`}
                className="flex flex-1 flex-col items-center gap-1.5"
              >
                <span className="text-xs font-semibold tf-num">{v}</span>
                <div
                  className={cn(
                    "w-full rounded-t-[4px]",
                    v === peak ? "bg-action" : "bg-tint-blue",
                  )}
                  style={{ height: `${Math.round((v / peak) * 120)}px` }}
                />
                <span className="text-xs text-muted-foreground">{days[i]}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Most played"
          body={`${onGames.length} of ${games.length} games are on.`}
        >
          <ul className="flex flex-col gap-3">
            {top.map((g) => {
              const n = playsBy[g.id] ?? 0;
              return (
                <li key={g.id} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{g.name}</span>
                    <span className="text-muted-foreground tf-num">
                      {n} plays
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-sunken">
                    <div
                      className="h-2 rounded-full bg-coral"
                      style={{ width: `${Math.round((n / topMax) * 100)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Recent redemptions">
          <ul className="divide-y divide-line">
            {rows.length === 0 && <li className="py-2.5 text-sm text-muted-foreground">No treats confirmed yet.</li>}
            {rows.map((r) => (
              <li
                key={r.key}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <span className="font-mono tf-num text-muted-foreground">
                  {r.code}
                </span>
                <span className="flex-1 font-medium">{r.treat}</span>
                {r.table && <span className="text-muted-foreground">Table {r.table}</span>}
                <span className="hidden w-20 text-right text-muted-foreground sm:block">
                  {r.ago}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Quick links">
          <div className="grid gap-2">
            <QuickLink
              href="/console/rewards"
              icon={<Gift className="size-4" />}
              label="Change treats and prices"
            />
            <QuickLink
              href="/console/tables"
              icon={<QrCode className="size-4" />}
              label="Print table QR cards"
            />
            <QuickLink
              href="/console/games"
              icon={<Ticket className="size-4" />}
              label="Pick games and studs per run"
            />
          </div>
        </Panel>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: number;
  note: string;
  tone: "blue" | "coral" | "yellow";
}) {
  const bar = { blue: "bg-blue", coral: "bg-coral", yellow: "bg-yellow" }[tone];
  return (
    <div className="relative overflow-hidden rounded-[10px] bg-surface p-4 ring-1 ring-line">
      <span className={cn("absolute inset-x-0 top-0 h-1", bar)} aria-hidden />
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-[-0.03em] tf-num">
        {value.toLocaleString("en-IN")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm font-medium ring-1 ring-line transition-colors hover:bg-sunken"
    >
      <span className="text-action">{icon}</span>
      {label}
    </Link>
  );
}
