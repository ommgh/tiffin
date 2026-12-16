"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GameArt } from "@/components/play/game-art";
import { BoardArt, QUAD, YARD_SPOTS } from "./art";
import { BoardSetup, Die, SEATS, Segment, WinnerBanner, type Player } from "@/games/board/kit";
import { buzz, getSound } from "@/games/core/sound";
import type { ReactGame, ReactGameProps } from "@/games/core/types";
import { createRng } from "@/lib/play/rng";
import { cn } from "@/lib/utils";

import {
  afterRoll,
  applyMove,
  botPick,
  cellOf,
  HOME,
  legalMoves,
  newGame,
  pass,
  pathFor,
  YARD,
  type LudoState,
} from "./logic";

type Phase = "roll" | "rolling" | "pick" | "move" | "over";


function seatsFor(n: number) {
  return n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
}

function LudoGame({ seed, onDone, reducedMotion }: ReactGameProps) {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [mode, setMode] = useState<"quick" | "classic">("quick");

  if (!players)
    return (
      <BoardSetup
        title="Ludo"
        lead="Roll, race your pieces round the board and home. Land on a rival to send them back."
        art={<GameArt id="ludo" className="h-auto w-full" />}
        seatsFor={seatsFor}
        extra={
          <Segment
            label="Game"
            value={mode}
            options={[
              { value: "quick", label: "Quick", hint: "2 pieces, 1 or 6 out" },
              { value: "classic", label: "Classic", hint: "4 pieces, 6 out" },
            ]}
            onChange={setMode}
          />
        }
        onReady={setPlayers}
      />
    );
  return <Board seed={seed} onDone={onDone} reducedMotion={reducedMotion} players={players} quick={mode === "quick"} />;
}

function Board({ seed, onDone, reducedMotion, players, quick }: ReactGameProps & { players: Player[]; quick: boolean }) {
  const [rng] = useState(() => createRng(seed));
  const [game, setGame] = useState<LudoState>(() =>
    newGame(
      players.map((p) => p.seat),
      quick ? 2 : 4,
      quick,
    ),
  );
  const [shown, setShown] = useState<number[][]>(() => game.pieces);
  const [phase, setPhase] = useState<Phase>("roll");
  const [die, setDie] = useState(6);
  const [movable, setMovable] = useState<number[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [lastMoved, setLastMoved] = useState<string | null>(null);

  const gameRef = useRef(game);
  const phaseRef = useRef(phase);
  useEffect(() => {
    gameRef.current = game;
    phaseRef.current = phase;
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const speed = reducedMotion ? 0.5 : 1;
  const current = players[game.turn];

  const choose = useCallback(
    (piece: number) => {
      const g = gameRef.current;
      if (g.roll === null) return;
      const roll = g.roll;
      const from = g.pieces[g.turn][piece];
      const res = applyMove(g, piece, roll);
      const steps = pathFor(from, roll);
      const me = g.turn;
      setMovable([]);
      setPhase("move");
      setLastMoved(`${me}:${piece}`);
      const stepMs = 150 * speed;
      steps.forEach((p, k) => {
        later(k * stepMs, () => {
          setShown((cur) => cur.map((list, pl) => (pl === me ? list.map((q, qi) => (qi === piece ? p : q)) : list)));
          getSound().play("token-hop", { pitch: 1 + k * 0.04 });
        });
      });
      later(steps.length * stepMs + 40, () => {
        setGame(res.state);
        setShown(res.state.pieces);
        if (res.captured.length) {
          getSound().play("capture");
          buzz(40);
          setNote(`${players[me].name} sent ${res.captured.map((c) => players[c.player].name).join(" and ")} home`);
        } else if (res.reachedHome) {
          getSound().play("stud-earn");
          setNote(`${players[me].name} got a piece home`);
        } else if (roll === 6 && res.again) setNote("Six! Roll again");
        else setNote(null);
        if (res.state.winner !== null) {
          getSound().play("win");
          setPhase("over");
        } else later(220 * speed, () => setPhase("roll"));
      });
    },
    [later, players, speed],
  );

  const settle = useCallback(
    (roll: number) => {
      const g = gameRef.current;
      const { state, forfeit } = afterRoll(g, roll);
      setGame(state);
      if (forfeit) {
        setNote("Three sixes in a row. Turn over");
        later(900 * speed, () => setPhase("roll"));
        return;
      }
      const moves = legalMoves(state, roll);
      if (!moves.length) {
        const allYard = state.pieces[state.turn].every((q) => q === YARD);
        setNote(allYard ? (state.easyOut ? "Need a 1 or a 6 to come out" : "Need a 6 to come out") : "No move this time");
        later(900 * speed, () => {
          setGame(pass(state));
          setPhase("roll");
        });
        return;
      }
      setNote(null);
      const positions = new Set(moves.map((i) => state.pieces[state.turn][i]));
      const bot = players[state.turn].bot;
      if (moves.length === 1 || positions.size === 1) {
        gameRef.current = state;
        later(260 * speed, () => choose(moves[0]));
      } else if (bot) {
        gameRef.current = state;
        later(520 * speed, () => choose(botPick(state, roll)));
      } else {
        setMovable(moves);
        setPhase("pick");
      }
    },
    [choose, later, players, speed],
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
      settle(r);
    });
  }, [later, rng, settle, speed]);

  // the computer rolls on its own turns
  useEffect(() => {
    if (phase !== "roll" || !players[game.turn].bot) return;
    const id = setTimeout(roll, 700 * speed);
    return () => clearTimeout(id);
  }, [phase, game.turn, players, roll, speed]);

  const finish = () => {
    const w = game.winner ?? 0;
    const vsBot = players.some((p) => p.bot);
    onDone({ score: 1, won: vsBot ? w === 0 : null, line: `${players[w].name} wins`, unit: "game", noBest: true });
  };

  // where each piece is drawn
  const spots: { key: string; x: number; y: number; s: number; player: number; piece: number }[] = [];
  const byCell = new Map<string, number>();
  shown.forEach((list, pl) =>
    list.forEach((p) => {
      const c = cellOf(game.seats[pl], p);
      if (c) byCell.set(`${c[0]},${c[1]}`, (byCell.get(`${c[0]},${c[1]}`) ?? 0) + 1);
    }),
  );
  const seen = new Map<string, number>();
  shown.forEach((list, pl) => {
    const seat = game.seats[pl];
    list.forEach((p, i) => {
      let x: number;
      let y: number;
      let s = 1;
      if (p === YARD) {
        const [ox, oy] = QUAD[seat];
        const [sx, sy] = YARD_SPOTS[i];
        x = ox + sx;
        y = oy + sy;
      } else if (p === HOME) {
        const off = (i - (list.length - 1) / 2) * 0.34;
        s = 0.62;
        [x, y] = seat === 0 ? [6.55, 7.5 + off] : seat === 1 ? [7.5 + off, 6.55] : seat === 2 ? [8.45, 7.5 + off] : [7.5 + off, 8.45];
      } else {
        const c = cellOf(seat, p)!;
        const key = `${c[0]},${c[1]}`;
        const n = byCell.get(key) ?? 1;
        const k = seen.get(key) ?? 0;
        seen.set(key, k + 1);
        x = c[0] + 0.5;
        y = c[1] + 0.5;
        if (n > 1) {
          s = 0.72;
          const d = 0.2;
          const offs = n === 2 ? [[-d, 0], [d, 0]] : [[-d, -d], [d, -d], [-d, d], [d, d]];
          const o = offs[k % offs.length];
          x += o[0];
          y += o[1];
        }
      }
      spots.push({ key: `${pl}:${i}`, x, y, s, player: pl, piece: i });
    });
  });
  // the moving piece draws on top
  spots.sort((a, b) => (a.key === lastMoved ? 1 : b.key === lastMoved ? -1 : 0));

  const canPick = phase === "pick" && !current.bot;
  const isHumanRoll = phase === "roll" && !current.bot;
  const seatColour = SEATS[current.seat];
  const prompt =
    note ??
    (phase === "pick"
      ? "Tap a glowing piece to move it"
      : phase === "roll"
        ? current.bot
          ? `${current.name} is rolling`
          : "Tap the die to roll"
        : phase === "rolling"
          ? "Rolling"
          : "");

  return (
    <div className="tb-felt flex min-h-full flex-col items-center gap-3 px-3 pt-[calc(max(env(safe-area-inset-top),12px)+60px)] pb-[max(env(safe-area-inset-bottom),16px)]">
      {/* players */}
      <div className="flex w-full max-w-[min(94vw,60vh,520px)] flex-wrap justify-center gap-1.5">
        {players.map((p, i) => {
          const home = game.pieces[i].filter((q) => q === HOME).length;
          const on = i === game.turn && phase !== "over";
          return (
            <span
              key={i}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm font-semibold transition-all",
                on ? "bg-white text-[#1d1d1f] shadow-[0_2px_8px_rgba(0,0,0,0.25)]" : "bg-white/15 text-white/85",
              )}
            >
              <i className="size-5 rounded-full ring-2 ring-white" style={{ background: SEATS[p.seat].fill }} />
              <span className="max-w-[7.5rem] truncate">{p.name}</span>
              <span className="tf-num text-xs opacity-70">
                {home}/{game.pieces[i].length}
              </span>
            </span>
          );
        })}
      </div>

      {/* board */}
      <div className="w-full max-w-[min(94vw,60vh,520px)] rounded-[14px] bg-[#5b3a1e] p-[6px] shadow-[0_14px_30px_rgba(0,0,0,0.35)]">
        <svg viewBox="0 0 15 15" className="block h-auto w-full rounded-[8px] bg-white" role="img" aria-label="Ludo board">
          <BoardArt />
          {spots.map(({ key, x, y, s, player, piece }) => {
            const seat = game.seats[player];
            const c = SEATS[seat];
            const pick = canPick && player === game.turn && movable.includes(piece);
            return (
              <g
                key={key}
                style={{ transform: `translate(${x}px, ${y}px) scale(${s})`, transition: reducedMotion ? undefined : "transform 140ms ease-out" }}
              >
                {pick && <circle r={0.52} className="tb-ring" fill="none" stroke={c.fill} strokeWidth={0.09} />}
                <ellipse cx={0} cy={0.27} rx={0.3} ry={0.11} fill="rgba(0,0,0,0.28)" />
                <circle r={0.36} cy={0.03} fill={c.deep} />
                <circle r={0.33} fill={c.fill} stroke="#ffffff" strokeWidth={0.06} />
                <circle r={0.14} fill="#ffffff" opacity={0.55} />
                {pick && (
                  <circle
                    r={0.7}
                    fill="transparent"
                    onClick={() => {
                      getSound().play("ui-tap");
                      choose(piece);
                    }}
                    style={{ cursor: "pointer" }}
                    role="button"
                    aria-label={`Move ${c.name} piece ${piece + 1}`}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* turn */}
      <div
        className="flex w-full max-w-[min(94vw,60vh,520px)] items-center gap-4 rounded-2xl bg-white p-3 pr-4 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
        style={{ boxShadow: `inset 6px 0 0 ${seatColour.fill}, 0 8px 24px rgba(0,0,0,0.25)` }}
      >
        <Die
          value={die}
          rolling={phase === "rolling"}
          disabled={!isHumanRoll}
          onRoll={roll}
          label={`Roll the die for ${current.name}`}
          reducedMotion={reducedMotion}
        />
        <div className="flex min-w-0 flex-col" aria-live="polite">
          <span className="truncate text-xl font-bold tracking-[-0.02em] text-[#1d1d1f]">{current.bot ? current.name : `${current.name}'s turn`}</span>
          <span className="text-sm text-[#5b5448]">{prompt}</span>
        </div>
      </div>

      {phase === "over" && game.winner !== null && <WinnerBanner name={players[game.winner].name} seat={players[game.winner].seat} onNext={finish} />}
    </div>
  );
}

const game: ReactGame = { kind: "react", Component: LudoGame };
export default game;
