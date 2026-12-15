"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { getSound } from "@/games/core/sound";
import { cn } from "@/lib/utils";

/*
  Shared pieces for the pass-the-phone group games: the table's names, the brick prompt card,
  the 3-2-1 count and the screen frame. Names stay on this phone only (never sent anywhere).
*/

const NAMES_KEY = "tiffin:table-names";
export const nowMs = () => Date.now();

export const tap = () => getSound().play("ui-tap");

function loadNames(min: number): string[] {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(NAMES_KEY) : null;
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    if (Array.isArray(list) && list.every((s) => typeof s === "string") && list.length >= 2) return list as string[];
  } catch {
    /* ignore */
  }
  return Array.from({ length: min }, () => "");
}

/** A name to show for seat i: what they typed, or "Player 3". */
export const seatName = (names: string[], i: number) => names[i]?.trim() || `Player ${i + 1}`;

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex min-h-full w-full max-w-md flex-col gap-4 px-4 pt-[calc(max(env(safe-area-inset-top),12px)+64px)] pb-[max(env(safe-area-inset-bottom),20px)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A brick-shaped card: four studs on top and a deep lip below. */
export function PromptCard({
  tone = "yellow",
  children,
  className,
  studs = 4,
}: {
  tone?: "yellow" | "blue" | "coral" | "paper";
  children: ReactNode;
  className?: string;
  studs?: number;
}) {
  return (
    <div className={cn("tf-pcard", tone !== "yellow" && `tf-pcard--${tone}`, className)}>
      <div className="tf-pcard__studs" aria-hidden>
        {Array.from({ length: studs }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      {children}
    </div>
  );
}

/** Seat count and optional names. Calls onReady with the final list. */
export function PlayersSetup({
  min,
  max,
  title,
  lead,
  cta,
  extra,
  onReady,
}: {
  min: number;
  max: number;
  title: string;
  lead: string;
  cta: string;
  /** more options shown under the names */
  extra?: ReactNode;
  onReady(names: string[]): void;
}) {
  const [names, setNames] = useState<string[]>(() => {
    const n = loadNames(min);
    return n.slice(0, max).concat(Array.from({ length: Math.max(0, min - n.length) }, () => ""));
  });
  const count = names.length;
  const setCount = (c: number) => {
    tap();
    setNames((n) => (c > n.length ? n.concat(Array.from({ length: c - n.length }, () => "")) : n.slice(0, c)));
  };
  const go = () => {
    tap();
    try {
      window.localStorage.setItem(NAMES_KEY, JSON.stringify(names.map((s) => s.trim().slice(0, 16))));
    } catch {
      /* ignore */
    }
    onReady(names.map((_, i) => seatName(names, i)));
  };

  return (
    <Screen>
      <div className="flex flex-col gap-1">
        <span className="tf-chip tf-chip--group self-start">group</span>
        <h1 className="mt-2 text-4xl leading-[1.05] font-semibold tracking-[-0.045em] text-balance">{title}</h1>
        <p className="text-base leading-6 text-muted-foreground">{lead}</p>
      </div>

      <div className="tf-card flex items-center justify-between gap-3 p-3 pl-4">
        <span className="font-semibold">Players</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="tf-btn tf-btn--ghost tf-btn--sm min-h-11 min-w-11 !px-0 disabled:opacity-40"
            onClick={() => setCount(count - 1)}
            disabled={count <= min}
            aria-label="One fewer player"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12h14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          </button>
          <span key={count} className="tf-num tf-bump w-8 text-center text-2xl font-semibold">
            {count}
          </span>
          <button
            type="button"
            className="tf-btn tf-btn--ghost tf-btn--sm min-h-11 min-w-11 !px-0 disabled:opacity-40"
            onClick={() => setCount(count + 1)}
            disabled={count >= max}
            aria-label="One more player"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">Names, if you like</span>
        <div className="grid grid-cols-2 gap-2">
          {names.map((n, i) => (
            <input
              key={i}
              className="tf-field"
              value={n}
              maxLength={16}
              placeholder={`Player ${i + 1}`}
              autoComplete="off"
              enterKeyHint="next"
              aria-label={`Name for player ${i + 1}`}
              onChange={(e) => {
                const v = e.target.value;
                setNames((list) => list.map((s, j) => (j === i ? v : s)));
              }}
            />
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Names stay on this phone.</p>
      </div>

      {extra}

      <button type="button" className="tf-btn tf-btn--lg mt-auto w-full" onClick={go}>
        {cta}
      </button>
    </Screen>
  );
}

/** Full-screen 3, 2, 1, then a word. Calls onDone when it finishes. */
export function CountDown({ word, onDone, reducedMotion }: { word: string; onDone(): void; reducedMotion: boolean }) {
  const [n, setN] = useState(3);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const s = getSound();
    s.play("countdown-tick");
    const step = reducedMotion ? 700 : 850;
    const ids = [
      setTimeout(() => (setN(2), s.play("countdown-tick")), step),
      setTimeout(() => (setN(1), s.play("countdown-tick")), step * 2),
      setTimeout(() => (setN(0), s.play("countdown-go")), step * 3),
      setTimeout(() => done.current(), step * 3 + 900),
    ];
    return () => ids.forEach(clearTimeout);
  }, [reducedMotion]);
  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-yellow" aria-live="assertive">
      <span
        key={n}
        className={cn(
          "tf-count tf-num leading-none font-semibold tracking-[-0.06em] text-[#141519]",
          n > 0 ? "text-[34vw] sm:text-[160px]" : "text-[20vw] sm:text-[104px]",
        )}
      >
        {n > 0 ? n : word}
      </span>
    </div>
  );
}

/** A little stack of bricks for a vote count, used in the table results. */
export function BrickStack({ n, tone = "yellow" }: { n: number; tone?: "yellow" | "blue" | "coral" }) {
  const bg = tone === "blue" ? "bg-blue" : tone === "coral" ? "bg-coral" : "bg-yellow";
  return (
    <span className="flex flex-col-reverse items-center gap-[2px]" aria-label={`${n} votes`}>
      {Array.from({ length: Math.min(n, 10) }, (_, i) => (
        <i key={i} className={cn("block h-[7px] w-6 rounded-[2px] shadow-[inset_0_-2px_0_0_rgba(20,21,25,0.18)]", bg)} />
      ))}
    </span>
  );
}

/** A row of brick toggles for a small set of choices. */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(v: T): void;
}) {
  return (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label={label}>
      <span className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">{label}</span>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={cn("tf-btn tf-btn--sm min-h-11 !px-2", o.value === value ? "tf-btn--yellow" : "tf-btn--ghost")}
            onClick={() => {
              tap();
              onChange(o.value);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
