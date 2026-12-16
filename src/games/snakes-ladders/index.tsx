"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GameArt } from "@/components/play/game-art";
import { BoardSetup, Die, SEATS, WinnerBanner, type Player } from "@/games/board/kit";
import { buzz, getSound } from "@/games/core/sound";
import type { ReactGame, ReactGameProps } from "@/games/core/types";
import { createRng } from "@/lib/play/rng";
import { cn } from "@/lib/utils";

import { center, SnakesBoardArt, snakePoints, type Pt } from "./art";
import { move } from "./logic";

type Phase = "roll" | "rolling" | "move" | "over";

function seatsFor(n: number) {
  return n === 2 ? [0, 3] : n === 3 ? [0, 3, 2] : [0, 3, 2, 1];
}

function SnakesGame({ seed, onDone, reducedMotion }: ReactGameProps) {
  const [players, setPlayers] = useState<Player[] | null>(null);
  if (!players)
    return (
      <BoardSetup
        title="Snakes & Ladders"
        lead="Roll and race to 100. Ladders lift you up, snakes slide you down. Land on 100 exactly."
        art={<GameArt id="snakes-ladders" className="h-auto w-full" />}
        seatsFor={seatsFor}
        onReady={setPlayers}
      />
    );
  return <Board seed={seed} onDone={onDone} reducedMotion={reducedMotion} players={players} />;
}

function Board({ seed, onDone, reducedMotion, players }: ReactGameProps & { players: Player[] }) {
  const [rng] = useState(() => createRng(seed));
  const [pos, setPos] = useState<number[]>(() => players.map(() => 0));
  /** where a piece is drawn while it slides along a snake or ladder */
  const [slide, setSlide] = useState<{ player: number; pt: Pt } | null>(null);
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<Phase>("roll");
  const [die, setDie] = useState(6);
  const [note, setNote] = useState<string | null>(null);
  const [winner, setWinner] = useState<number | null>(null);

  const posRef = useRef(pos);
  const turnRef = useRef(turn);
  const phaseRef = useRef(phase);
  useEffect(() => {
    posRef.current = pos;
    turnRef.current = turn;
    phaseRef.current = phase;
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const speed = reducedMotion ? 0.5 : 1;

  const go = useCallback(
    (roll: number) => {
      const me = turnRef.current;
      const from = posRef.current[me];
      const m = move(from, roll);
      setPhase("move");
      const stepMs = 130 * speed;
      m.steps.forEach((p, k) =>
        later(k * stepMs, () => {
          setPos((cur) => cur.map((q, i) => (i === me ? p : q)));
          getSound().play("token-hop", { pitch: 1 + (p % 10) * 0.03 });
        }),
      );
      let t = m.steps.length * stepMs + 120;
      if (m.via) {
        const pts: Pt[] =
          m.via === "snake"
            ? snakePoints(m.landed, m.final)
            : Array.from({ length: 21 }, (_, i) => {
                const [ax, ay] = center(m.landed);
                const [bx, by] = center(m.final);
                return [ax + ((bx - ax) * i) / 20, ay + ((by - ay) * i) / 20] as Pt;
              });
        later(t, () => {
          getSound().play(m.via === "snake" ? "branch-hit" : "stud-earn");
          if (m.via === "snake") buzz(50);
          setNote(m.via === "snake" ? `Snake! Down to ${m.final}` : `Ladder! Up to ${m.final}`);
        });
        const slideMs = (m.via === "snake" ? 26 : 22) * speed;
        pts.forEach((pt, i) => later(t + 160 + i * slideMs, () => setSlide({ player: me, pt })));
        t += 160 + pts.length * slideMs + 60;
        later(t, () => {
          setSlide(null);
          setPos((cur) => cur.map((q, i) => (i === me ? m.final : q)));
        });
      }
      later(t + 30, () => {
        if (m.final === 100) {
          setWinner(me);
          setPhase("over");
          getSound().play("win");
          return;
        }
        const again = roll === 6;
        if (again) setNote((n) => (n ? `${n}. Six, roll again` : "Six! Roll again"));
        else if (!m.via) setNote(from + roll > 100 ? "Bounced back from 100" : null);
        if (!again) setTurn((x) => (x + 1) % players.length);
        later(240 * speed, () => setPhase("roll"));
      });
    },
    [later, players.length, speed],
  );

  const roll = useCallback(() => {
    if (phaseRef.current !== "roll") return;
    const r = rng.int(6) + 1;
    setDie(r);
    setPhase("rolling");
    setNote(null);
    getSound().play("dice-roll");
    later(560 * speed, () => {
      getSound().play("drop-land", { volume: 0.6 });
      go(r);
    });
  }, [go, later, rng, speed]);

  useEffect(() => {
    if (phase !== "roll" || !players[turn].bot) return;
    const id = setTimeout(roll, 700 * speed);
    return () => clearTimeout(id);
  }, [phase, turn, players, roll, speed]);

  const finish = () => {
    const w = winner ?? 0;
    const vsBot = players.some((p) => p.bot);
    onDone({ score: 1, won: vsBot ? w === 0 : null, line: `${players[w].name} wins`, unit: "game", noBest: true });
  };

  // piece positions
  const groups = new Map<number, number[]>();
  pos.forEach((p, i) => {
    if (slide?.player === i) return;
    groups.set(p, [...(groups.get(p) ?? []), i]);
  });
  const pieces: { i: number; x: number; y: number; s: number }[] = [];
  groups.forEach((list, p) => {
    list.forEach((i, k) => {
      if (p === 0) {
        pieces.push({ i, x: 0.55 + i * 0.75, y: 10.45, s: 0.9 });
        return;
      }
      const [x, y] = center(p);
      const n = list.length;
      const d = 0.2;
      const offs = n === 1 ? [[0, 0]] : n === 2 ? [[-d, 0], [d, 0]] : [[-d, -d], [d, -d], [-d, d], [d, d]];
      const o = offs[k % offs.length];
      pieces.push({ i, x: x + o[0], y: y + o[1], s: n > 1 ? 0.75 : 1 });
    });
  });
  if (slide) pieces.push({ i: slide.player, x: slide.pt[0], y: slide.pt[1], s: 1.1 });

  const current = players[turn];
  const isHumanRoll = phase === "roll" && !current.bot;
  const prompt = note ?? (phase === "roll" ? (current.bot ? `${current.name} is rolling` : "Tap the die to roll") : phase === "rolling" ? "Rolling" : "");

  return (
    <div className="tb-felt flex min-h-full flex-col items-center gap-3 px-3 pt-[calc(max(env(safe-area-inset-top),12px)+60px)] pb-[max(env(safe-area-inset-bottom),16px)]">
      <div className="flex w-full max-w-[min(94vw,58vh,520px)] flex-wrap justify-center gap-1.5">
        {players.map((p, i) => (
          <span
            key={i}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm font-semibold transition-all",
              i === turn && phase !== "over" ? "bg-white text-[#1d1d1f] shadow-[0_2px_8px_rgba(0,0,0,0.25)]" : "bg-white/15 text-white/85",
            )}
          >
            <i className="size-5 rounded-full ring-2 ring-white" style={{ background: SEATS[p.seat].fill }} />
            <span className="max-w-[7.5rem] truncate">{p.name}</span>
            <span className="tf-num text-xs opacity-70">{pos[i] || "start"}</span>
          </span>
        ))}
      </div>

      <div className="w-full max-w-[min(94vw,58vh,520px)] rounded-[14px] bg-[#5b3a1e] p-[6px] shadow-[0_14px_30px_rgba(0,0,0,0.35)]">
        <svg viewBox="0 0 10 10.9" className="block h-auto w-full rounded-[8px] bg-[#f6ecd6]" role="img" aria-label="Snakes and ladders board">
          <SnakesBoardArt />
          <text x={9.75} y={10.6} textAnchor="end" fontSize={0.36} fontWeight={700} fill="#8a7a5c">
            START
          </text>
          {pieces.map(({ i, x, y, s }) => {
            const c = SEATS[players[i].seat];
            return (
              <g
                key={i}
                style={{
                  transform: `translate(${x}px, ${y}px) scale(${s})`,
                  transition: reducedMotion || slide?.player === i ? undefined : "transform 120ms ease-out",
                }}
              >
                <ellipse cx={0} cy={0.26} rx={0.28} ry={0.1} fill="rgba(0,0,0,0.3)" />
                <circle r={0.33} cy={0.03} fill={c.deep} />
                <circle r={0.3} fill={c.fill} stroke="#ffffff" strokeWidth={0.06} />
                <circle r={0.12} fill="#ffffff" opacity={0.55} />
              </g>
            );
          })}
        </svg>
      </div>

      <div
        className="flex w-full max-w-[min(94vw,58vh,520px)] items-center gap-4 rounded-2xl bg-white p-3 pr-4"
        style={{ boxShadow: `inset 6px 0 0 ${SEATS[current.seat].fill}, 0 8px 24px rgba(0,0,0,0.25)` }}
      >
        <Die value={die} rolling={phase === "rolling"} disabled={!isHumanRoll} onRoll={roll} label={`Roll the die for ${current.name}`} reducedMotion={reducedMotion} />
        <div className="flex min-w-0 flex-col" aria-live="polite">
          <span className="truncate text-xl font-bold tracking-[-0.02em] text-[#1d1d1f]">{current.bot ? current.name : `${current.name}'s turn`}</span>
          <span className="text-sm text-[#5b5448]">{prompt}</span>
        </div>
      </div>

      {phase === "over" && winner !== null && <WinnerBanner name={players[winner].name} seat={players[winner].seat} onNext={finish} />}
    </div>
  );
}

const game: ReactGame = { kind: "react", Component: SnakesGame };
export default game;
