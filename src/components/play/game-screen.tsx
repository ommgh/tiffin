"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import type { GameHost, RunRecord } from "@/games/core/host";
import { getSound } from "@/games/core/sound";
import type { GameModule, GameResult } from "@/games/core/types";
import { loaders } from "@/games/registry";
import { gameById } from "@/lib/games";
import { freshSeed, hashSeed } from "@/lib/play/rng";
import {
  recordRun,
  startRun,
  useNow,
  usePlayer,
  activeVisit,
  type RunOutcome,
} from "@/lib/play/store";
import { useVenueConfig } from "@/lib/play/venue-config";
import { DEMO_TABLE } from "@/lib/play/venues";
import { cn } from "@/lib/utils";

import { artBg, GameArt } from "./game-art";
import { GameCanvas } from "./game-canvas";
import { ModeChip, Stud } from "./ui";

type Phase = "loading" | "ready" | "playing" | "paused" | "result";

/** Today's date as YYYY-MM-DD in the player's own time zone, for the daily seed. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function GameScreen({ id }: { id: string }) {
  const meta = gameById(id)!;
  const p = usePlayer();
  const venueCfg = useVenueConfig();
  const now = useNow(30_000);
  const [mod, setMod] = useState<GameModule | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [score, setScore] = useState(0);
  const [touched, setTouched] = useState(false);
  const [seed, setSeed] = useState(0);
  // the server's ticket for this round; the finished run brings it back
  const ticket = useRef<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [end, setEnd] = useState<{
    result: GameResult;
    out: RunOutcome;
  } | null>(null);
  const host = useRef<GameHost | null>(null);
  const [hostReady, setHostReady] = useState(false);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });

  const reduced = p?.settings.reducedMotion ?? false;
  const soundOn = p?.settings.sound ?? true;
  const visit = p && now ? activeVisit(p, now) : null;

  useEffect(() => {
    let alive = true;
    void loaders[id]?.().then((m) => {
      if (!alive) return;
      setMod(m.default);
      if (m.default.kind === "react") setPhase("ready");
    });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    getSound().enabled = soundOn;
  }, [soundOn]);

  const onHost = useCallback((h: GameHost | null) => {
    host.current = h;
    setHostReady(!!h);
    if (h) setPhase((ph) => (ph === "loading" ? "ready" : ph));
  }, []);

  const start = useCallback(async () => {
    const sound = getSound();
    sound.unlock();
    sound.play("ui-tap");
    setStarting(true);
    // the server picks the seed, so it can replay the round; on the device, or offline, pick one here
    const t = await startRun(id);
    setStarting(false);
    ticket.current = t?.ticket ?? null;
    const s =
      t?.seed ??
      (mod?.kind === "pixi" && mod.dailySeed
        ? hashSeed(`daily:${today()}`)
        : freshSeed());
    setSeed(s);
    setScore(0);
    setTouched(false);
    setEnd(null);
    if (mod?.kind === "pixi") {
      if (!host.current) return;
      host.current.reducedMotion = reduced;
      host.current.start(s);
    }
    setPhase("playing");
  }, [mod, reduced, id]);

  const finish = useCallback(
    async (
      result: GameResult,
      run: { seed: number; ticks: number; inputs: number; log?: unknown[] },
    ) => {
      const out = await recordRun({
        ticket: ticket.current,
        log: run.log,
        game: id,
        score: result.score,
        won: result.won,
        noBest: result.noBest,
        seed: run.seed,
        ticks: run.ticks,
        inputs: run.inputs,
        now: Date.now(),
      });
      ticket.current = null;
      // the server's replayed score stands
      setEnd({ result: out.score !== undefined && !out.error ? { ...result, score: out.score } : result, out });
      setPhase("result");
      const sound = getSound();
      if (out.isBest && out.prevBest !== null) sound.play("new-best");
      else if (result.won === true) sound.play("win");
      else if (result.won === false) sound.play("lose");
      if (out.awards.length) setTimeout(() => sound.play("stud-earn"), 450);
    },
    [id],
  );

  const onOver = useCallback(
    (run: RunRecord) =>
      finish(run.result, {
        seed: run.seed,
        ticks: run.ticks,
        inputs: run.inputs.length,
        log: run.inputs,
      }),
    [finish],
  );

  // pause when the phone locks or the tab hides
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && phaseRef.current === "playing") {
        host.current?.setPaused(true);
        setPhase("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const pause = () => {
    if (phase !== "playing" || mod?.kind !== "pixi") return;
    host.current?.setPaused(true);
    setPhase("paused");
  };
  const resume = () => {
    host.current?.setPaused(false);
    setPhase("playing");
  };

  const backdrop = mod?.kind === "pixi" ? (mod.backdrop ?? "plain") : "plain";
  const ReactGame = mod?.kind === "react" ? mod.Component : null;
  const best = p?.bests[id];

  if (venueCfg.gamesOff.includes(id))
    return (
      <div className="fixed inset-0 tf-backdrop-plain">
        <Sheet>
          <ModeChip mode={meta.mode} />
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">{meta.name}</h1>
          <p className="text-muted-foreground">This cafe has switched {meta.name} off for now. Pick another game.</p>
          <Link href="/play" className="tf-btn w-full">
            Back to games
          </Link>
        </Sheet>
      </div>
    );

  if (!loaders[id])
    return (
      <div className="fixed inset-0 tf-backdrop-plain">
        <Sheet>
          <ModeChip mode={meta.mode} />
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">
            {meta.name}
          </h1>
          <p className="text-muted-foreground">{meta.blurb}</p>
          <p className="font-semibold">Coming soon to the table.</p>
          <Link href="/play" className="tf-btn w-full">
            Back to games
          </Link>
        </Sheet>
      </div>
    );

  return (
    // Games are drawn for a phone held upright. On a wider screen (a laptop, a tablet, a phone on its
    // side) they sit in a phone-shaped column in the middle instead of stretching edge to edge.
    <div className="fixed inset-0 overflow-hidden bg-ground select-none">
      <div
        className={cn(
          "relative mx-auto h-full w-full max-w-[min(480px,calc(100dvh*0.62))] min-w-[min(100%,320px)] overflow-hidden",
          "sm:shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_24px_60px_-12px_rgb(0_0_0/0.35)]",
          `tf-backdrop-${backdrop}`,
        )}
      >
        {mod?.kind === "pixi" && (
          <GameCanvas
            game={mod}
            reducedMotion={reduced}
            onHost={onHost}
            onScore={setScore}
            onOver={onOver}
            onFirstInput={() => setTouched(true)}
            className="tf-game-surface absolute inset-0"
          />
        )}

        {ReactGame && (phase === "playing" || phase === "result") && (
          <div className="tf-game-surface absolute inset-0 overflow-y-auto">
            <ReactGame
              key={seed}
              seed={seed}
              reducedMotion={reduced}
              onDone={(r) => finish(r, { seed, ticks: 0, inputs: 0 })}
            />
          </div>
        )}

        {/* HUD */}
        {(phase === "playing" || phase === "paused") && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-4 pt-[max(env(safe-area-inset-top),12px)]">
            {mod?.kind === "pixi" ? (
              <button
                type="button"
                onClick={pause}
                className="tf-btn tf-btn--ghost tf-btn--sm pointer-events-auto min-h-11 !px-3"
                aria-label="Pause"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                  <rect
                    x="6"
                    y="4"
                    width="4"
                    height="16"
                    rx="1"
                    fill="currentColor"
                  />
                  <rect
                    x="14"
                    y="4"
                    width="4"
                    height="16"
                    rx="1"
                    fill="currentColor"
                  />
                </svg>
              </button>
            ) : (
              <Link
                href="/play"
                className="tf-btn tf-btn--ghost tf-btn--sm pointer-events-auto min-h-11 !px-3"
                aria-label="Quit"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </Link>
            )}
            {mod?.kind === "pixi" && !mod.hideScore && (
              <div className="flex flex-col items-center">
                <span
                  key={score}
                  className={cn(
                    "tf-num tf-bump text-5xl leading-none font-semibold tracking-[-0.04em]",
                    backdrop === "scene"
                      ? "text-white [text-shadow:0_2px_0_rgb(0_0_0/0.35),0_0_12px_rgb(0_0_0/0.25)]"
                      : "text-ink",
                  )}
                >
                  {score}
                </span>
                <span
                  className={cn(
                    "mt-1 text-xs font-semibold tracking-[0.06em] uppercase",
                    backdrop === "scene"
                      ? "text-white/90 [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]"
                      : "text-muted-foreground",
                  )}
                >
                  {mod.scoreLabel ?? "score"}
                </span>
              </div>
            )}
            <span
              className="tf-studs pointer-events-auto opacity-90"
              title={
                visit ? "Earning studs at your table" : "Practice: no studs"
              }
            >
              <Stud />
              {visit ? "On" : "Practice"}
            </span>
          </div>
        )}

        {phase === "playing" &&
          !touched &&
          mod?.kind === "pixi" &&
          best !== undefined &&
          !mod.hideScore && (
            <p className="pointer-events-none absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),20px)] text-center text-sm font-semibold text-muted-foreground tf-num">
              Your best is {best}
            </p>
          )}

        {/* Ready */}
        {(phase === "ready" || phase === "loading") && (
          <Sheet
            title={
              <div
                className="flex h-full w-full items-center justify-center"
                style={{ background: artBg(id) }}
              >
                <GameArt
                  id={id}
                  fit="slice"
                  className="tf-rise h-full w-full"
                />
              </div>
            }
          >
            <div className="flex items-center gap-2">
              <ModeChip mode={meta.mode} />
              <span className="text-xs text-muted-foreground">
                {meta.players}
              </span>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em]">
              {meta.name}
            </h1>
            <p className="text-base leading-6 text-muted-foreground">
              {meta.howTo}
            </p>
            {best !== undefined && (
              <p className="text-sm font-semibold tf-num">Your best: {best}</p>
            )}
            <button
              type="button"
              onClick={() => void start()}
              disabled={
                starting || phase === "loading" || (mod?.kind === "pixi" && !hostReady)
              }
              className="tf-btn tf-btn--lg mt-2 w-full disabled:opacity-60"
            >
              {phase === "loading" ? "Loading" : starting ? "Starting…" : "Play"}
            </button>
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/play"
                className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline"
              >
                All games
              </Link>
              {p && now && !visit && (
                <Link
                  href={`/t/${DEMO_TABLE}`}
                  className="text-sm font-semibold text-action underline-offset-4 hover:underline"
                >
                  Practice round. Earn studs at a table
                </Link>
              )}
            </div>
          </Sheet>
        )}

        {/* Paused */}
        {phase === "paused" && (
          <Sheet>
            <h2 className="text-3xl font-semibold tracking-[-0.04em]">
              Paused
            </h2>
            <p className="text-muted-foreground">Your round is waiting.</p>
            <button
              type="button"
              onClick={resume}
              className="tf-btn tf-btn--lg w-full"
            >
              Keep playing
            </button>
            <Link href="/play" className="tf-btn tf-btn--ghost w-full">
              Quit to games
            </Link>
          </Sheet>
        )}

        {/* Result */}
        {phase === "result" && end && (
          <ResultSheet
            end={end}
            best={best}
            onAgain={() => void start()}
            visitOn={!!visit}
          />
        )}
      </div>
    </div>
  );
}

function Sheet({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: React.ReactNode;
}) {
  if (title)
    return (
      <div className="absolute inset-0 flex flex-col items-center bg-ground">
        {/* min-h-0 and an absolute fill stop the art's own height from pushing the card off screen */}
        <div className="relative min-h-0 w-full flex-1 overflow-hidden">
          <div className="absolute inset-0">{title}</div>
        </div>
        <div className="-mt-6 flex w-full justify-center px-3 pb-[max(env(safe-area-inset-bottom),12px)]">
          <div className="tf-card tf-rise flex w-full max-w-md flex-col gap-3 p-5">
            {children}
          </div>
        </div>
      </div>
    );
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-[rgba(20,21,25,0.18)] p-3 pb-[max(env(safe-area-inset-bottom),12px)] sm:items-center">
      <div className="tf-card tf-rise flex w-full max-w-md flex-col gap-3 p-5">
        {children}
      </div>
    </div>
  );
}

function ResultSheet({
  end,
  best,
  onAgain,
  visitOn,
}: {
  end: { result: GameResult; out: RunOutcome };
  best?: number;
  onAgain(): void;
  visitOn: boolean;
}) {
  const { result, out } = end;
  const total = out.awards.reduce((a, b) => a + b.studs, 0);
  const duo = result.won !== undefined;
  return (
    <Sheet>
      {duo ? (
        <h2 className="tf-pop text-3xl leading-tight font-semibold tracking-[-0.04em] text-balance">
          {result.line}
        </h2>
      ) : (
        <div className="flex items-end gap-3">
          <span className="tf-pop tf-num text-7xl leading-none font-semibold tracking-[-0.05em]">
            {result.score}
          </span>
          <span className="pb-2 text-lg font-semibold text-muted-foreground">
            {result.unit ?? "points"}
          </span>
          {out.isBest && (
            <span className="tf-pop mb-3 ml-auto rounded-[4px] bg-yellow px-2 py-1 text-xs font-semibold tracking-[0.06em] text-[#141519] uppercase shadow-[inset_0_-2px_0_0_var(--brick-yellow-deep)]">
              New best
            </span>
          )}
        </div>
      )}
      {!duo && (
        <p className="text-sm text-muted-foreground tf-num">
          {out.isBest
            ? out.prevBest !== null
              ? `Up from ${out.prevBest}. ${result.line ?? ""}`
              : `First score on the board. ${result.line ?? ""}`
            : `Your best is ${best ?? result.score}. ${result.line ?? ""}`}
        </p>
      )}

      {out.awards.length > 0 ? (
        <ul className="flex flex-col gap-1 rounded-md bg-tint-yellow p-3">
          {out.awards.map((a, i) => (
            <li
              key={i}
              className="tf-rise flex items-center justify-between text-sm"
              style={{ animationDelay: `${150 + i * 120}ms` }}
            >
              <span>{a.reason}</span>
              <span className="tf-num font-semibold">+{a.studs}</span>
            </li>
          ))}
          <li className="mt-1 flex items-center justify-between border-t border-[rgba(20,21,25,0.1)] pt-2 font-semibold">
            <span className="inline-flex items-center gap-2">
              <Stud /> Studs earned
            </span>
            <span className="tf-num">+{total}</span>
          </li>
        </ul>
      ) : out.error ? (
        <p className="rounded-md bg-tint-coral p-3 text-sm leading-5">{out.error}</p>
      ) : out.notice ? (
        <p className="rounded-md bg-tint-coral p-3 text-sm leading-5">{out.notice}</p>
      ) : out.practice ? (
        <p className="rounded-md bg-sunken p-3 text-sm leading-5 text-muted-foreground">
          Practice round, so no studs this time.{" "}
          <Link href={`/t/${DEMO_TABLE}`} className="font-semibold text-action">
            Check in at a table
          </Link>{" "}
          to earn them.
        </p>
      ) : (
        <p className="rounded-md bg-sunken p-3 text-sm leading-5 text-muted-foreground">
          {visitOn
            ? "You've hit this visit's stud limit for games. Beat your best to earn more."
            : "No studs this round."}
        </p>
      )}

      <button
        type="button"
        onClick={onAgain}
        className="tf-btn tf-btn--lg w-full"
        autoFocus
      >
        Play again
      </button>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/play" className="tf-btn tf-btn--ghost">
          All games
        </Link>
        <Link href="/play/rewards" className="tf-btn tf-btn--yellow">
          Rewards
        </Link>
      </div>
    </Sheet>
  );
}
