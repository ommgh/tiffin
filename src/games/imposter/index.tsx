"use client";

import { useEffect, useState } from "react";

import { buzz, getSound } from "@/games/core/sound";
import type { ReactGame, ReactGameProps } from "@/games/core/types";
import { createRng } from "@/lib/play/rng";
import { cn } from "@/lib/utils";

import { CountDown, nowMs, PlayersSetup, PromptCard, Screen, tap } from "../group/table";
import { PACKS } from "./words";

/*
  Imposter: one phone goes round the table. Everyone holds to see the secret word, except one
  player, who only sees the topic. Two rounds of one-word clues, then everyone points at once.
  Caught imposters get one guess at the word to steal the round.
*/

const TALK_MS = 2 * 60 * 1000;
const TIE_MS = 30 * 1000;

type Deal = { topic: string; word: string; imposter: number; starter: number };

type Stage =
  | { s: "setup" }
  | { s: "pass"; i: number }
  | { s: "reveal"; i: number; seen: boolean }
  | { s: "talk"; endsAt: number; total: number }
  | { s: "count" }
  | { s: "vote" }
  | { s: "guess"; picked: number }
  | { s: "end"; picked: number; guessed: boolean };

function deal(seed: number, players: number): Deal {
  const rng = createRng(seed);
  const pack = rng.pick(PACKS);
  return { topic: pack.topic, word: rng.pick(pack.words), imposter: rng.int(players), starter: rng.int(players) };
}

function Imposter({ seed, onDone, reducedMotion }: ReactGameProps) {
  const [names, setNames] = useState<string[]>([]);
  const [d, setD] = useState<Deal | null>(null);
  const [st, setSt] = useState<Stage>({ s: "setup" });
  const [peeked, setPeeked] = useState(false);

  if (st.s === "setup")
    return (
      <PlayersSetup
        min={3}
        max={8}
        title="Imposter"
        lead="Everyone gets the same secret word except one player. Give one-word clues, then find the faker."
        cta="Deal the words"
        onReady={(list) => {
          setNames(list);
          setD(deal(seed, list.length));
          setSt({ s: "pass", i: 0 });
        }}
      />
    );

  if (!d) return null;
  const name = (i: number) => names[i];
  const n = names.length;

  if (st.s === "pass")
    return (
      <Screen className="justify-center">
        <p className="text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase tf-num">
          Card {st.i + 1} of {n}
        </p>
        <h2 key={st.i} className="tf-rise text-5xl leading-[1.02] font-semibold tracking-[-0.05em] text-balance">
          Pass the phone to {name(st.i)}
        </h2>
        <p className="text-base text-muted-foreground">Everyone else, look away.</p>
        <SeatDots n={n} at={st.i} />
        <button
          type="button"
          className="tf-btn tf-btn--lg mt-6 w-full"
          onClick={() => {
            tap();
            setSt({ s: "reveal", i: st.i, seen: false });
          }}
        >
          I&apos;m {name(st.i)}
        </button>
      </Screen>
    );

  if (st.s === "reveal") {
    const isImp = st.i === d.imposter;
    const last = st.i === n - 1;
    return (
      <Screen className="justify-center">
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">{name(st.i)}, hold the card</h2>
        <HoldCard
          imposter={isImp}
          word={d.word}
          topic={d.topic}
          onSeen={() => !st.seen && setSt({ ...st, seen: true })}
        />
        <p className="text-center text-sm text-muted-foreground">Let go to hide it again.</p>
        <button
          type="button"
          disabled={!st.seen}
          className="tf-btn tf-btn--lg w-full disabled:opacity-50"
          onClick={() => {
            tap();
            setSt(last ? { s: "talk", endsAt: nowMs() + TALK_MS, total: TALK_MS } : { s: "pass", i: st.i + 1 });
          }}
        >
          {st.seen ? (last ? "Everyone's seen it" : "Got it, pass it on") : "Hold the card first"}
        </button>
      </Screen>
    );
  }

  if (st.s === "talk")
    return (
      <Talk
        key={st.endsAt}
        endsAt={st.endsAt}
        total={st.total}
        starter={name(d.starter)}
        topic={d.topic}
        onVote={() => {
          tap();
          setSt({ s: "count" });
        }}
      />
    );

  if (st.s === "count") return <CountDown word="Point!" reducedMotion={reducedMotion} onDone={() => setSt({ s: "vote" })} />;

  if (st.s === "vote")
    return (
      <Screen>
        <h2 className="text-4xl leading-[1.05] font-semibold tracking-[-0.045em] text-balance">Who got the most fingers?</h2>
        <p className="text-base text-muted-foreground">Tap the player the table pointed at.</p>
        <div className="grid grid-cols-2 gap-2">
          {names.map((nm, i) => (
            <button
              key={i}
              type="button"
              className="tf-btn tf-btn--ghost min-h-14 w-full justify-start !px-4 text-left"
              onClick={() => {
                const caught = i === d.imposter;
                getSound().play(caught ? "signal-bell" : "false-start");
                buzz(caught ? [30, 40, 30] : 120);
                setSt(caught ? { s: "guess", picked: i } : { s: "end", picked: i, guessed: false });
              }}
            >
              <span className="truncate">{nm}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="tf-btn tf-btn--yellow mt-1 w-full"
          onClick={() => {
            tap();
            setSt({ s: "talk", endsAt: nowMs() + TIE_MS, total: TIE_MS });
          }}
        >
          It&apos;s a tie: 30 more seconds
        </button>
      </Screen>
    );

  if (st.s === "guess")
    return (
      <Screen className="justify-center">
        <PromptCard tone="coral">
          <p className="text-sm font-semibold tracking-[0.06em] uppercase opacity-70">Caught</p>
          <p className="tf-pop mt-2 text-4xl leading-[1.05] font-semibold tracking-[-0.045em]">{name(d.imposter)} was the imposter.</p>
        </PromptCard>
        <p className="text-xl leading-7 font-semibold tracking-[-0.02em]">
          {name(d.imposter)}, you get one guess. Say the secret word out loud.
        </p>
        <p className="text-sm text-muted-foreground">Then show them the word and let the table judge.</p>
        <WordPeek word={d.word} onOpen={() => setPeeked(true)} />
        <div className={cn("grid grid-cols-2 gap-2 transition-opacity", !peeked && "pointer-events-none opacity-40")} aria-hidden={!peeked}>
          <button
            type="button"
            className="tf-btn tf-btn--coral min-h-14"
            onClick={() => {
              getSound().play("lose");
              setSt({ s: "end", picked: st.picked, guessed: true });
            }}
          >
            Guessed it
          </button>
          <button
            type="button"
            className="tf-btn min-h-14"
            onClick={() => {
              getSound().play("win");
              setSt({ s: "end", picked: st.picked, guessed: false });
            }}
          >
            Wrong guess
          </button>
        </div>
      </Screen>
    );

  // end
  const caught = st.picked === d.imposter;
  const tableWins = caught && !st.guessed;
  const line = tableWins
    ? `The table wins. ${name(d.imposter)} was the imposter.`
    : caught
      ? `${name(d.imposter)} guessed the word and steals it.`
      : `${name(d.imposter)} got away with it.`;
  return (
    <Screen className="justify-center">
      <p className="text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase">{tableWins ? "Table wins" : "Imposter wins"}</p>
      <h2 className="tf-pop text-5xl leading-[1.02] font-semibold tracking-[-0.05em] text-balance">
        {tableWins ? "Caught them." : caught ? "Stolen at the last second." : "Wrong person."}
      </h2>
      {!caught && (
        <p className="text-lg leading-7">
          {name(st.picked)} was innocent. The imposter was <span className="font-semibold">{name(d.imposter)}</span>.
        </p>
      )}
      <PromptCard>
        <p className="text-sm font-semibold tracking-[0.06em] uppercase opacity-70">The word was</p>
        <p className="mt-1 text-5xl leading-[1.05] font-semibold tracking-[-0.05em]">{d.word}</p>
        <p className="mt-3 text-sm font-semibold opacity-75">Topic: {d.topic}</p>
      </PromptCard>
      <button type="button" className="tf-btn tf-btn--lg mt-2 w-full" onClick={() => onDone({ score: 1, won: null, line, unit: "round", noBest: true })}>
        Finish round
      </button>
    </Screen>
  );
}

/** Press and hold to see the card; it hides the moment the thumb lifts. */
function HoldCard({ imposter, word, topic, onSeen }: { imposter: boolean; word: string; topic: string; onSeen(): void }) {
  const [held, setHeld] = useState(false);
  const down = () => {
    if (!held) {
      getSound().play("ui-tap", { pitch: 0.8 });
      buzz(15);
    }
    setHeld(true);
    onSeen();
  };
  const up = () => setHeld(false);
  return (
    <button
      type="button"
      aria-label={held ? undefined : "Hold to see your card"}
      className="block w-full touch-none text-left select-none [-webkit-touch-callout:none]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        down();
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          down();
        }
      }}
      onKeyUp={up}
      onBlur={up}
    >
      {held ? (
        imposter ? (
          <PromptCard tone="coral" className="min-h-64">
            <p className="text-sm font-semibold tracking-[0.06em] uppercase opacity-70">Shh</p>
            <p className="mt-2 text-5xl leading-[1.02] font-semibold tracking-[-0.05em]">You&apos;re the imposter.</p>
            <p className="mt-4 text-lg leading-6 font-semibold">The topic is {topic}. Blend in.</p>
          </PromptCard>
        ) : (
          <PromptCard className="min-h-64">
            <p className="text-sm font-semibold tracking-[0.06em] uppercase opacity-70">Your word</p>
            <p className="mt-2 text-6xl leading-[1.02] font-semibold tracking-[-0.055em] break-words">{word}</p>
            <p className="mt-4 text-base font-semibold opacity-75">Topic: {topic}</p>
          </PromptCard>
        )
      ) : (
        <PromptCard tone="blue" className="grid min-h-64 place-items-center text-center">
          <span>
            <HandIcon />
            <span className="mt-3 block text-2xl font-semibold tracking-[-0.03em]">Hold to see your card</span>
          </span>
        </PromptCard>
      )}
    </button>
  );
}

/** Hidden until tapped, so the imposter can say their guess before seeing it. */
function WordPeek({ word, onOpen }: { word: string; onOpen(): void }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        tap();
        setOpen(true);
        onOpen();
      }}
      className={cn("tf-card flex min-h-14 items-center justify-center p-3 text-lg font-semibold", open && "tf-pop")}
    >
      {open ? `The word was ${word}` : "Show the word"}
    </button>
  );
}

function Talk({ endsAt, total, starter, topic, onVote }: { endsAt: number; total: number; starter: string; topic: string; onVote(): void }) {
  const [left, setLeft] = useState(total);
  useEffect(() => {
    let last = Infinity;
    const id = setInterval(() => {
      const l = Math.max(0, endsAt - nowMs());
      setLeft(l);
      const s = Math.ceil(l / 1000);
      if (s !== last && s <= 5 && s > 0) getSound().play("countdown-tick");
      if (s === 0 && last > 0) {
        getSound().play("signal-bell");
        buzz([40, 60, 40]);
      }
      last = s;
    }, 200);
    return () => clearInterval(id);
  }, [endsAt]);
  const s = Math.ceil(left / 1000);
  const done = left <= 0;
  return (
    <Screen>
      <PromptCard>
        <p className="text-sm font-semibold tracking-[0.06em] uppercase opacity-70">Topic: {topic}</p>
        <p className="mt-2 text-4xl leading-[1.05] font-semibold tracking-[-0.045em] text-balance">{starter} goes first.</p>
      </PromptCard>
      <ol className="flex flex-col gap-2 text-base leading-6">
        <Rule n={1}>Go round the table. Each player says one word that fits the secret word.</Rule>
        <Rule n={2}>Too obvious and the imposter catches on. Too vague and you look guilty.</Rule>
        <Rule n={3}>Two times round, then vote.</Rule>
      </ol>
      <div className="mt-auto flex flex-col items-center gap-3">
        <span className={cn("tf-num text-6xl leading-none font-semibold tracking-[-0.05em]", s <= 10 && !done && "text-coral-deep", done && "tf-pop")}>
          {done ? "Time" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}
        </span>
        <div className="h-2 w-full overflow-hidden rounded-[2px] bg-sunken">
          <div className="h-full bg-yellow transition-[width] duration-200 ease-linear" style={{ width: `${(left / total) * 100}%` }} />
        </div>
        <button type="button" className={cn("tf-btn tf-btn--lg w-full", done && "tf-shake")} onClick={onVote}>
          {done ? "Time to vote" : "Ready to vote"}
        </button>
      </div>
    </Screen>
  );
}

function Rule({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="tf-num mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-[4px] bg-yellow text-sm font-semibold text-[#141519]">{n}</span>
      <span>{children}</span>
    </li>
  );
}

function SeatDots({ n, at }: { n: number; at: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={cn("block h-2 w-6 rounded-[2px]", i < at ? "bg-yellow-deep" : i === at ? "bg-yellow" : "bg-sunken")} />
      ))}
    </div>
  );
}

function HandIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden className="mx-auto">
      <path
        d="M18 26V11a3 3 0 0 1 6 0v12m0-2v-4a3 3 0 0 1 6 0v6m0-2a3 3 0 0 1 6 0v8c0 7-5 13-12 13h-1c-4 0-7-2-9-5l-5-8a3 3 0 0 1 5-3l2 3"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const game: ReactGame = { kind: "react", Component: Imposter };
export default game;
