"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { getSound } from "@/games/core/sound";
import { cn } from "@/lib/utils";

/*
  Shared pieces for the table board games (Ludo, Snakes & Ladders): the four classic seat colours,
  a real-looking die, the who's-playing setup and the winner banner. These games use the look people
  know from the board, not the Tiffin brand. Names stay on this phone.
*/

import { SEATS } from "./colors";

export { SEATS };

export type Player = { seat: number; name: string; bot: boolean };

const NAMES_KEY = "tiffin:table-names";
export const tap = () => getSound().play("ui-tap");

function loadNames(): string[] {
  try {
    const raw = window.localStorage.getItem(NAMES_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    if (Array.isArray(list) && list.every((s) => typeof s === "string")) return list as string[];
  } catch {
    /* ignore */
  }
  return [];
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [27, 27],
    [73, 27],
    [50, 50],
    [27, 73],
    [73, 73],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

/** An ivory die with black pips (one red pip on the 1, as on many Indian sets). */
export function DieFace({ value, className }: { value: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id="die-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9e4da" />
        </linearGradient>
      </defs>
      <rect x="4" y="8" width="92" height="88" rx="20" fill="#bdb5a6" />
      <rect x="4" y="4" width="92" height="88" rx="20" fill="url(#die-g)" stroke="#d7d0c3" strokeWidth="1.5" />
      {(PIPS[value] ?? PIPS[1]).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y - 2} r={value === 1 ? 11 : 8.5} fill={value === 1 ? "#d62828" : "#1d1d1f"} />
      ))}
    </svg>
  );
}

/**
 * The die the current player taps. While rolling it tumbles through faces, then lands on `value`.
 * `rolling` flips to true for one roll; the parent sets it back when the roll is applied.
 */
export function Die({
  value,
  rolling,
  disabled,
  onRoll,
  label,
  reducedMotion,
}: {
  value: number;
  rolling: boolean;
  disabled: boolean;
  onRoll(): void;
  label: string;
  reducedMotion: boolean;
}) {
  const [face, setFace] = useState(value);
  useEffect(() => {
    if (!rolling || reducedMotion) {
      const id = setTimeout(() => setFace(value), 0);
      return () => clearTimeout(id);
    }
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setFace(((value + n * 7) % 6) + 1);
    }, 70);
    return () => clearInterval(id);
  }, [rolling, value, reducedMotion]);

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative grid size-[76px] shrink-0 place-items-center rounded-[22px] transition-transform active:scale-95 disabled:cursor-default",
        !disabled && "tb-die-ready",
      )}
    >
      <DieFace value={face} className={cn("size-[68px] drop-shadow-[0_6px_8px_rgba(0,0,0,0.18)]", rolling && !reducedMotion && "tb-die-roll")} />
    </button>
  );
}

/** Pick 2 to 4 players and whether the others are friends or the computer. */
export function BoardSetup({
  title,
  lead,
  art,
  seatsFor,
  extra,
  onReady,
}: {
  title: string;
  lead: string;
  art: ReactNode;
  /** which colour seats are used for a player count, e.g. 2 players sit opposite */
  seatsFor(count: number): number[];
  extra?: ReactNode;
  onReady(players: Player[]): void;
}) {
  const [count, setCount] = useState(2);
  const [vs, setVs] = useState<"friends" | "computer">("friends");
  const [names, setNames] = useState<string[]>(["", "", "", ""]);
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const n = loadNames();
    if (n.length) {
      const id = setTimeout(() => setNames((cur) => cur.map((s, i) => n[i] ?? s)), 0);
      return () => clearTimeout(id);
    }
  }, []);

  const seats = seatsFor(count);
  const go = () => {
    tap();
    if (vs === "friends") {
      try {
        window.localStorage.setItem(NAMES_KEY, JSON.stringify(names.map((s) => s.trim().slice(0, 16))));
      } catch {
        /* ignore */
      }
    }
    onReady(
      seats.map((seat, i) => ({
        seat,
        bot: vs === "computer" && i > 0,
        name:
          vs === "computer"
            ? i === 0
              ? names[0]?.trim() || "You"
              : count > 2
                ? `Computer ${i}`
                : "Computer"
            : names[i]?.trim() || SEATS[seat].name,
      })),
    );
  };

  return (
    <div className="tb-felt min-h-full">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-4 px-4 pt-[calc(max(env(safe-area-inset-top),12px)+64px)] pb-[max(env(safe-area-inset-bottom),20px)]">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="w-40">{art}</div>
          <h1 className="text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.2)]">{title}</h1>
          <p className="text-base leading-6 text-white/80">{lead}</p>
        </div>

        <div className="tb-panel flex flex-col gap-4 p-4">
          <Segment
            label="Players"
            value={count}
            options={[2, 3, 4].map((n) => ({ value: n, label: String(n) }))}
            onChange={setCount}
          />
          <Segment
            label="Play with"
            value={vs}
            options={[
              { value: "friends", label: "Friends here" },
              { value: "computer", label: "Computer" },
            ]}
            onChange={setVs}
          />
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold tracking-[0.06em] text-[#5b5448] uppercase">{vs === "computer" ? "Your name, if you like" : "Names, if you like"}</span>
            <div className="grid grid-cols-2 gap-2">
              {(vs === "computer" ? seats.slice(0, 1) : seats).map((seat, i) => (
                <label key={seat} className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-[#1f74dd]">
                  <i className="size-4 shrink-0 rounded-full ring-2 ring-white" style={{ background: SEATS[seat].fill, boxShadow: `0 0 0 1px ${SEATS[seat].deep}` }} />
                  <input
                    className="min-h-11 w-full min-w-0 bg-transparent text-base text-[#1d1d1f] outline-none placeholder:text-[#8b8478]"
                    value={names[i]}
                    maxLength={16}
                    placeholder={vs === "computer" ? "You" : SEATS[seat].name}
                    autoComplete="off"
                    aria-label={`Name for ${SEATS[seat].name}`}
                    onChange={(e) => {
                      const v = e.target.value;
                      setNames((list) => list.map((s, j) => (j === i ? v : s)));
                    }}
                  />
                </label>
              ))}
            </div>
            <p className="text-xs text-[#5b5448]">Names stay on this phone.</p>
          </div>
          {extra}
        </div>

        <button type="button" className="tb-go mt-auto w-full" onClick={go}>
          Start game
        </button>
      </div>
    </div>
  );
}

export function Segment<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: NoInfer<T>;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: NoInfer<T>) => void;
}) {
  return (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label={label}>
      <span className="text-xs font-bold tracking-[0.06em] text-[#5b5448] uppercase">{label}</span>
      <div className="grid gap-1 rounded-xl bg-[#e9e2d3] p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center rounded-lg px-2 text-[15px] font-semibold text-[#3a352d] transition-colors",
              o.value === value && "bg-white text-[#1d1d1f] shadow-[0_1px_3px_rgba(0,0,0,0.15)]",
            )}
            onClick={() => {
              tap();
              onChange(o.value);
            }}
          >
            {o.label}
            {o.hint && <span className="text-[11px] font-medium text-[#7a7365]">{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Full-width banner for the winner, then hands the result on. */
export function WinnerBanner({ name, seat, onNext }: { name: string; seat: number; onNext(): void }) {
  const c = SEATS[seat];
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-black/45 p-6" role="alertdialog" aria-label={`${name} wins`}>
      <div className="tb-pop flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl bg-white p-6 text-center shadow-2xl">
        <svg viewBox="0 0 64 64" className="size-20" aria-hidden>
          <path d="M14 18h36v8a18 18 0 0 1-36 0z" fill="#f5c211" stroke="#b48800" strokeWidth="2.5" />
          <path d="M14 22H6a10 10 0 0 0 10 10M50 22h8a10 10 0 0 1-10 10" fill="none" stroke="#b48800" strokeWidth="3" />
          <rect x="28" y="42" width="8" height="8" fill="#b48800" />
          <rect x="20" y="50" width="24" height="7" rx="2" fill="#7a5c00" />
        </svg>
        <p className="text-sm font-bold tracking-[0.08em] uppercase" style={{ color: c.deep }}>
          Winner
        </p>
        <h2 className="text-4xl leading-tight font-bold tracking-[-0.03em] text-[#1d1d1f]">{name} wins!</h2>
        <button type="button" className="tb-go w-full" onClick={onNext} autoFocus>
          See your studs
        </button>
      </div>
    </div>
  );
}
