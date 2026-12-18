"use client";

import Link from "next/link";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { gameById, games, type Game, type Mode } from "@/lib/games";
import { tierFor } from "@/lib/play/economy";
import { activeVisit, useNow, usePlayer, type PlayerState } from "@/lib/play/store";
import { loadVenueConfig, useVenueConfig } from "@/lib/play/venue-config";
import { DEMO_TABLE, DEMO_VENUE, venueById } from "@/lib/play/venues";
import { isPlayable } from "@/games/registry";

import { serverMode } from "@/lib/backend";

import { artBg, GameArt } from "./game-art";
import { SpendCard } from "./spend-card";
import { Eyebrow, formatLeft, ModeChip, Progress, Skeleton, Studs } from "./ui";

const SECTIONS: { mode: Mode; title: string; note: string }[] = [
  { mode: "solo", title: "Solo", note: "Quick rounds, one thumb" },
  { mode: "duo", title: "Duo", note: "One phone, two players" },
  { mode: "group", title: "Group", note: "Pass the phone round the table" },
];

export function PlayHome() {
  const p = usePlayer();
  const cfg = useVenueConfig();
  const now = useNow(30_000);
  const ready = p && now;
  const visit = ready ? activeVisit(p, now) : null;
  const venue = venueById(visit?.venueId) ?? DEMO_VENUE;
  const studs = p?.venues[venue.id]?.studs ?? 0;

  return (
    <main className="tf-page flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3 pt-1">
        <Link href="/" aria-label="Tiffin home" className="flex h-11 items-center text-[24px]">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/play/rewards" aria-label={`${studs} studs, see rewards`}>
            {p ? <Studs n={studs} /> : <Skeleton className="h-7 w-16 rounded-full" />}
          </Link>
          <ThemeToggle className="size-11" />
          <Link href="/play/me" className="tf-btn tf-btn--ghost tf-btn--sm min-h-11 !px-3" aria-label="Your profile and settings">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <rect x="7" y="3" width="10" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
              <path d="M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Link>
        </div>
      </header>

      {ready ? <VisitCard p={p} now={now} /> : <Skeleton className="h-36" />}
      {ready && <RewardNudge studs={studs} venueId={venue.id} />}
      {ready && visit && <SpendCard p={p} venueId={visit.venueId} now={now} />}
      {ready && visit && serverMode && (
        <Link href="/play/leaders" className="tf-card flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block font-semibold tracking-[-0.01em]">This month&apos;s leaderboard</span>
            <span className="text-sm text-muted-foreground">
              {p.venueInfo?.[visit.venueId]?.board
                ? `Top players win ${p.venueInfo[visit.venueId]!.board!.prize}.`
                : `See where you rank at ${venue.name}.`}
            </span>
          </span>
          <span aria-hidden className="text-xl">→</span>
        </Link>
      )}

      {SECTIONS.map((s) => (
        <section key={s.mode} className="flex flex-col gap-3" aria-labelledby={`mode-${s.mode}`}>
          <div className="flex items-baseline justify-between">
            <h2 id={`mode-${s.mode}`} className="text-xl font-semibold tracking-[-0.02em]">
              {s.title}
            </h2>
            <span className="text-sm text-muted-foreground">{s.note}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {games
              .filter((g) => g.mode === s.mode && !cfg.gamesOff.includes(g.id))
              .map((g) => (
                <GameTile key={g.id} game={g} best={p?.bests[g.id]} />
              ))}
          </div>
        </section>
      ))}

      <p className="px-2 pt-2 text-center text-xs leading-5 text-muted-foreground">
        Play is always free. Studs are earned at the table and swapped for treats, never bought or cashed out.
      </p>
    </main>
  );
}

function VisitCard({ p, now }: { p: PlayerState; now: number }) {
  const visit = activeVisit(p, now);
  if (!visit) {
    return (
      <section className="tf-card tf-rise flex flex-col gap-3 p-5">
        <Eyebrow>Playing for fun</Eyebrow>
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.03em] text-balance">Scan the QR on your table to start earning studs.</h1>
        <p className="text-sm leading-5 text-muted-foreground">Every game you finish at a cafe earns studs. The cafe swaps them for real treats.</p>
        <Link href={`/t/${DEMO_TABLE}`} className="tf-btn tf-btn--yellow mt-1 self-start">
          Try the demo table
        </Link>
      </section>
    );
  }
  const venue = venueById(visit.venueId) ?? DEMO_VENUE;
  const stats = p.venues[venue.id];
  const { tier, next } = tierFor(stats?.visits ?? 0);
  const cap = loadVenueConfig().earning.playCapPerVisit;
  const left = Math.max(0, cap - visit.playEarned);
  return (
    <section className="tf-card tf-rise flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow>At the table</Eyebrow>
        <span className="text-sm text-muted-foreground tf-num">{formatLeft(visit.expiresAt - now)} left</span>
      </div>
      <div>
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.03em]">{venue.name}</h1>
        <p className="text-sm text-muted-foreground">
          Table {visit.table.slice(venue.prefix.length)}
          {tier ? ` · ${tier.name}` : ""}
          {next ? ` · ${next.visits - (stats?.visits ?? 0)} more ${next.visits - (stats?.visits ?? 0) === 1 ? "visit" : "visits"} to ${next.name}` : ""}
        </p>
      </div>
      {visit.verified === false ? (
        <div className="flex flex-col gap-2 rounded-[8px] bg-tint-coral p-3">
          <p className="text-sm leading-5">
            Games here don&apos;t pay studs yet, because we couldn&apos;t check you&apos;re at the cafe. Turn on location and scan your table again.
          </p>
          <Link href={`/t/${visit.table}`} className="tf-btn tf-btn--sm self-start">
            Check my location
          </Link>
        </div>
      ) : (
        <>
      <Progress value={visit.playEarned} max={Math.max(1, cap)} />
      <p className="text-sm text-muted-foreground">
        {left > 0 ? (
          <>
            <span className="font-semibold text-ink tf-num">{left}</span> more studs to earn from games this visit.
          </>
        ) : (
          "You've earned every stud from games this visit. Personal bests still pay."
        )}
      </p>
        </>
      )}
    </section>
  );
}

function RewardNudge({ studs, venueId }: { studs: number; venueId: string }) {
  const venue = venueById(venueId) ?? DEMO_VENUE;
  const sorted = [...venue.rewards].sort((a, b) => a.cost - b.cost);
  const affordable = sorted.filter((r) => r.cost <= studs).pop();
  const next = sorted.find((r) => r.cost > studs);
  if (!affordable && !next) return null;
  return (
    <Link href="/play/rewards" className="tf-card flex items-center gap-4 p-4">
      <div className="flex-1">
        {affordable ? (
          <p className="font-semibold tracking-[-0.01em]">You can swap for a {affordable.name.toLowerCase()} now.</p>
        ) : (
          <p className="font-semibold tracking-[-0.01em]">
            <span className="tf-num">{next!.cost - studs}</span> more studs for a {next!.name.toLowerCase()}.
          </p>
        )}
        {next && (
          <div className="mt-2">
            <Progress value={studs} max={next.cost} />
          </div>
        )}
      </div>
      <span className="tf-btn tf-btn--sm">Rewards</span>
    </Link>
  );
}

function GameTile({ game, best }: { game: Game; best?: number }) {
  const live = isPlayable(game.id);
  const inner = (
    <>
      <div className="tf-game-tile__art" style={{ background: artBg(game.id) }}>
        <GameArt id={game.id} fit="slice" className="h-full w-full" />
      </div>
      <div className="flex flex-col gap-1 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold tracking-[-0.02em]">{game.name}</h3>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <ModeChip mode={game.mode} />
          {live ? best !== undefined && gameById(game.id) ? <span className="tf-num">Best {best}</span> : <span>{game.players}</span> : <span>Soon</span>}
        </div>
      </div>
    </>
  );
  if (!live)
    return (
      <div className="tf-game-tile opacity-60" aria-disabled>
        {inner}
      </div>
    );
  return (
    <Link href={`/play/${game.id}`} className="tf-game-tile">
      {inner}
    </Link>
  );
}
