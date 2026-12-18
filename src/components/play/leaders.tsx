"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api, serverMode } from "@/lib/backend";
import { gameById } from "@/lib/games";
import { activeVisit, refresh, useNow, usePlayer } from "@/lib/play/store";
import { venueById } from "@/lib/play/venues";
import { cn } from "@/lib/utils";

import { BackLink, Eyebrow, Skeleton } from "./ui";

type Row = { position: number; name: string; score: number; me: boolean };
type Board = { month: string; game: string; top: Row[]; me: { position: number; score: number } | null; near: Row[] };
type Win = { game: string; position: number; month: string; prize: string; given: boolean };

const boardName = (id: string) => (id === "overall" ? "Overall" : (gameById(id)?.name ?? id));
const monthName = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 15)).toLocaleString("en-IN", { month: "long", timeZone: "UTC" });
};
const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

/** This month's leaderboards at the guest's cafe, and any prize they won last month. */
export function Leaders() {
  const p = usePlayer();
  const now = useNow(60_000);
  const [game, setGame] = useState("overall");
  const [data, setData] = useState<{ board: Board; wins: Win[]; games: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, []);

  const visit = p && now ? activeVisit(p, now) : null;
  // the cafe you're at, or else the one you've visited most
  const venueId =
    visit?.venueId ??
    (p ? Object.entries(p.venues).sort((a, b) => b[1].visits - a[1].visits)[0]?.[0] : undefined) ??
    null;

  useEffect(() => {
    if (!serverMode || !venueId) return;
    let live = true;
    api<{ board: Board; wins: Win[]; games: string[] }>(`/api/play/boards?venueId=${encodeURIComponent(venueId)}&game=${game}`)
      .then((d) => live && (setData(d), setError(null)))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't load the board."));
    return () => {
      live = false;
    };
  }, [venueId, game]);

  const venue = venueById(venueId ?? undefined);
  const prize = venueId ? p?.venueInfo?.[venueId]?.board : null;

  if (!serverMode || (p && !venueId))
    return (
      <main className="tf-page flex flex-col gap-4">
        <BackLink />
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Leaderboards</h1>
        <p className="text-muted-foreground">Scan the QR on a cafe table to see that cafe&apos;s monthly leaderboards.</p>
      </main>
    );

  return (
    <main className="tf-page flex flex-col gap-5">
      <BackLink />
      <div>
        <Eyebrow>{venue?.name ?? "Your cafe"}</Eyebrow>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">{data ? `${monthName(data.board.month)} leaderboard` : "Leaderboard"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {prize
            ? `The top ${prize.winners} on each board at the end of the month win ${prize.prize}.`
            : "Best scores at this cafe this month. Only games played at the cafe count."}
        </p>
      </div>

      {data?.wins.map((w) => (
        <section key={w.game} className="tf-card tf-pop flex flex-col gap-2 bg-tint-yellow p-5">
          <p className="text-lg font-semibold tracking-[-0.02em]">
            You came {ordinal(w.position)} in {boardName(w.game)} in {monthName(w.month)}
          </p>
          <p className="text-sm leading-5">
            {w.given
              ? `Your ${w.prize} has been handed over. Well played.`
              : `Show this screen at the counter for your ${w.prize}. Staff will see you as player ${p?.guestId.slice(-4).toUpperCase()}.`}
          </p>
        </section>
      ))}

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Boards">
        {(data?.games ?? ["overall"]).map((g) => (
          <button
            key={g}
            type="button"
            role="tab"
            aria-selected={g === game}
            onClick={() => setGame(g)}
            className={cn(
              "min-h-10 shrink-0 rounded-[4px] px-3 text-sm font-semibold",
              g === game ? "bg-tint-blue ring-1 ring-[var(--brick-blue)]" : "bg-sunken text-muted-foreground",
            )}
          >
            {boardName(g)}
          </button>
        ))}
      </div>

      {error && <p className="rounded-md bg-tint-coral p-3 text-sm">{error}</p>}
      {!data ? (
        <Skeleton className="h-64" />
      ) : data.board.top.length === 0 ? (
        <p className="tf-card p-5 text-sm text-muted-foreground">Nobody has a score here this month yet. Play a round and you&apos;re first.</p>
      ) : (
        <>
          <ol className="tf-card divide-y divide-line px-4">
            {data.board.top.map((r) => (
              <BoardLine key={r.position} r={r} unit={game === "overall" ? "studs" : ""} />
            ))}
          </ol>
          {data.board.near.length > 0 && (
            <ol className="tf-card divide-y divide-line px-4" aria-label="Around you">
              {data.board.near.map((r) => (
                <BoardLine key={r.position} r={r} unit={game === "overall" ? "studs" : ""} />
              ))}
            </ol>
          )}
          <p className="text-sm text-muted-foreground">
            {data.board.me
              ? `You're ${ordinal(data.board.me.position)} with ${data.board.me.score}${game === "overall" ? " studs" : ""}.`
              : game === "overall"
                ? "Finish a game at the cafe to get on the board."
                : `Play ${boardName(game)} at the cafe to get on this board.`}{" "}
            {game === "overall" ? "Overall counts studs earned from games this month." : ""}
          </p>
        </>
      )}
      <Link href="/play/me" className="text-sm font-semibold text-muted-foreground">
        Change the name others see
      </Link>
    </main>
  );
}

function BoardLine({ r, unit }: { r: Row; unit: string }) {
  return (
    <li className={cn("flex items-center gap-3 py-3 text-sm", r.me && "font-semibold")}>
      <span className="w-8 text-muted-foreground tf-num">{r.position}</span>
      <span className="min-w-0 flex-1 truncate">
        {r.name}
        {r.me ? " (you)" : ""}
      </span>
      <span className="tf-num">
        {r.score.toLocaleString("en-IN")}
        {unit ? ` ${unit}` : ""}
      </span>
    </li>
  );
}
