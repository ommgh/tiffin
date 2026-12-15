"use client";

import { useState } from "react";

import { buzz, getSound } from "@/games/core/sound";
import type { ReactGame, ReactGameProps } from "@/games/core/types";
import { createRng } from "@/lib/play/rng";
import { cn } from "@/lib/utils";

import { BrickStack, Choice, CountDown, PlayersSetup, PromptCard, Screen, tap } from "../group/table";
import { PROMPTS } from "./prompts";

/*
  Most Likely To: read a card out, count to three, and everyone points at once.
  Tap whoever got the most fingers and they take the card. After ten cards the table
  sees who collected the most, and the card each person is best known for.
*/

const LENGTHS = [5, 10, 15] as const;

type Stage = { s: "setup" } | { s: "card" } | { s: "count" } | { s: "pick" } | { s: "end" };

function shuffled(seed: number) {
  const rng = createRng(seed);
  const deck = PROMPTS.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function MostLikelyTo({ seed, onDone, reducedMotion }: ReactGameProps) {
  const [names, setNames] = useState<string[]>([]);
  const [deck] = useState(() => shuffled(seed));
  const [top, setTop] = useState(0); // index of the card on top of the deck
  const [played, setPlayed] = useState(0);
  const [won, setWon] = useState<string[][]>([]); // cards each player took
  const [st, setSt] = useState<Stage>({ s: "setup" });
  const [flash, setFlash] = useState<string | null>(null);
  const [round, setRound] = useState<number>(10);

  const card = deck[top % deck.length];

  if (st.s === "setup")
    return (
      <PlayersSetup
        min={3}
        max={10}
        title="Most Likely To"
        lead="Read the card, count to three, and everyone points at once. Whoever gets the most fingers takes the card."
        cta="Deal the cards"
        extra={
          <Choice<number>
            label="Round length"
            value={round}
            options={LENGTHS.map((n) => ({ value: n, label: `${n} cards` }))}
            onChange={setRound}
          />
        }
        onReady={(list) => {
          setNames(list);
          setWon(list.map(() => []));
          setSt({ s: "card" });
        }}
      />
    );

  const next = () => {
    const p = played + 1;
    setPlayed(p);
    setTop((t) => t + 1);
    setSt({ s: p >= round ? "end" : "card" });
  };

  if (st.s === "card")
    return (
      <Screen>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase tf-num">
            Card {played + 1} of {round}
          </span>
          <CardPips done={played} total={round} />
        </div>
        <div className="h-7">
          {flash && (
            <p key={`${played}-f`} className="tf-pop inline-block rounded-[4px] bg-tint-yellow px-3 py-1 text-sm font-semibold">
              {flash}
            </p>
          )}
        </div>
        <PromptCard key={top} className="tf-rise min-h-72">
          <p className="text-lg font-semibold opacity-75">Who&apos;s most likely to</p>
          <p className="mt-2 text-4xl leading-[1.08] font-semibold tracking-[-0.045em] text-balance">{card}?</p>
        </PromptCard>
        <p className="text-center text-sm text-muted-foreground">Read it out loud. Then count down together.</p>
        <div className="mt-auto flex flex-col gap-2">
          <button
            type="button"
            className="tf-btn tf-btn--lg w-full"
            onClick={() => {
              tap();
              setFlash(null);
              setSt({ s: "count" });
            }}
          >
            Count down
          </button>
          <button
            type="button"
            className="tf-btn tf-btn--ghost w-full"
            onClick={() => {
              tap();
              setFlash(null);
              setTop((t) => t + 1);
            }}
          >
            Skip this card
          </button>
        </div>
      </Screen>
    );

  if (st.s === "count") return <CountDown word="Point!" reducedMotion={reducedMotion} onDone={() => setSt({ s: "pick" })} />;

  if (st.s === "pick")
    return (
      <Screen>
        <h2 className="text-4xl leading-[1.05] font-semibold tracking-[-0.045em] text-balance">Who got the most fingers?</h2>
        <p className="text-base leading-6 text-muted-foreground">Most likely to {card}.</p>
        <div className="grid grid-cols-2 gap-2">
          {names.map((nm, i) => (
            <button
              key={i}
              type="button"
              className="tf-btn tf-btn--ghost min-h-14 w-full justify-between !px-4 text-left"
              onClick={() => {
                getSound().play("piece-place", { pitch: 1 + won[i].length * 0.05 });
                buzz(20);
                setWon((w) => w.map((list, j) => (j === i ? [...list, card] : list)));
                setFlash(`${nm} takes the card`);
                next();
              }}
            >
              <span className="truncate">{nm}</span>
              {won[i].length > 0 && <span className="tf-num text-sm text-muted-foreground">{won[i].length}</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="tf-btn tf-btn--yellow mt-1 w-full"
          onClick={() => {
            tap();
            setFlash("A tie, so nobody takes it");
            next();
          }}
        >
          It&apos;s a tie
        </button>
      </Screen>
    );

  // end: the table's titles
  const order = names.map((nm, i) => ({ nm, cards: won[i] })).sort((a, b) => b.cards.length - a.cards.length);
  const most = order[0]?.cards.length ?? 0;
  const leaders = order.filter((o) => o.cards.length === most && most > 0).map((o) => o.nm);
  const line =
    leaders.length === 0
      ? "All ties. A very fair table."
      : leaders.length === 1
        ? `${leaders[0]} took the most cards.`
        : `${leaders.slice(0, -1).join(", ")} and ${leaders.at(-1)} tied for the most cards.`;

  return (
    <Screen>
      <p className="text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase">Table titles</p>
      <h2 className="tf-pop text-5xl leading-[1.02] font-semibold tracking-[-0.05em] text-balance">{line}</h2>
      <ul className="flex flex-col gap-2">
        {order.map((o, i) => (
          <li
            key={o.nm + i}
            className={cn("tf-card tf-rise flex items-end gap-3 p-3", i === 0 && most > 0 && "bg-tint-yellow")}
            style={{ animationDelay: `${120 + i * 80}ms` }}
          >
            <div className="flex w-7 justify-center pb-1">
              <BrickStack n={o.cards.length} tone={i === 0 && most > 0 ? "yellow" : "blue"} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-semibold">{o.nm}</span>
                <span className="tf-num text-sm text-muted-foreground">
                  {o.cards.length} {o.cards.length === 1 ? "card" : "cards"}
                </span>
              </div>
              <p className="text-sm leading-5 text-muted-foreground">
                {o.cards.length ? `Most likely to ${o.cards[0]}.` : "Got off lightly this time."}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="tf-btn tf-btn--lg mt-auto w-full"
        onClick={() => onDone({ score: played, won: null, line, unit: "cards", noBest: true })}
      >
        Finish round
      </button>
    </Screen>
  );
}

function CardPips({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn("block h-2 w-3 rounded-[2px]", i < done ? "bg-yellow-deep" : i === done ? "bg-yellow" : "bg-sunken")} />
      ))}
    </div>
  );
}

const game: ReactGame = { kind: "react", Component: MostLikelyTo };
export default game;
