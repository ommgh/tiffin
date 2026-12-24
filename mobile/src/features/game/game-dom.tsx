"use dom";

import { useEffect, useRef, useState } from "react";

import { GameCanvas } from "@/components/play/game-canvas";
import type { GameHost, RunRecord } from "@/games/core/host";
import { getSound, setBuzzer, setSoundReader } from "@/games/core/sound";
import type { Cue } from "@/games/core/sound-cues";
import type { GameModule } from "@/games/core/types";
import { hashSeed } from "@/lib/play/rng";

import { soundFiles } from "./generated/sounds";
import { gameCss } from "./generated/styles";
import { modules } from "./registry";
import type { Buzz, GameMeta, Over, Run } from "./types";

/*
  The game itself, running in a web view: the same canvas host and boards as the web app. Everything
  around it (intro, HUD, pause, result) is native, in game-screen.tsx.

  Props come in and actions go out as async JSON. The screen starts a round by sending a new `run`;
  this side plays it and posts it back once, through onOver.
*/

type Props = {
  id: string;
  run: Run | null;
  paused: boolean;
  sound: boolean;
  dark: boolean;
  reducedMotion: boolean;
  insetTop: number;
  insetBottom: number;
  /** plays when n changes: the sounds of the native result sheet */
  cue: { n: number; name: Cue } | null;
  /** what the boards saved on this phone last time (player names) */
  saved: Record<string, string>;
  /** the game has loaded. Called again if the system had to restart the web view. */
  onReady: (meta: GameMeta) => Promise<void>;
  onStarted: (n: number) => Promise<void>;
  onScore: (n: number, score: number) => Promise<void>;
  onTouched: (n: number) => Promise<void>;
  onOver: (n: number, over: Over) => Promise<void>;
  onBuzz: (kind: Buzz) => Promise<void>;
  onSave: (key: string, value: string) => Promise<void>;
  dom?: import("expo/dom").DOMProps;
};

/* A still page: no scrolling, zoom, selection, long-press menu or tap flash. Boards scroll inside
   their own box when the phone is short. The page is see-through, so the native backdrop shows. */
const PAGE_CSS = `
html, body { height: 100%; margin: 0; overflow: hidden; overscroll-behavior: none; }
html body { background: transparent; position: fixed; inset: 0; }
#root { height: 100%; }
* { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
input { -webkit-user-select: text; user-select: text; }
.game-board { touch-action: manipulation; overscroll-behavior: contain; scrollbar-width: none; }
`;

function setUpPage() {
  if (document.getElementById("game-css")) return;
  const style = document.createElement("style");
  style.id = "game-css";
  style.textContent = gameCss + PAGE_CSS;
  document.head.append(style);
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  // iOS ignores user-scalable=no
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  setSoundReader(async (cue) => {
    const b64 = soundFiles[cue];
    return b64 ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer : null;
  });
}
setUpPage();

/** Today's date as YYYY-MM-DD in the player's own time zone: the daily seed when there's no server. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Runs fn once the next frame is on screen, or soon after if frames aren't coming. */
function afterPaint(fn: () => void) {
  let done = false;
  const once = () => {
    if (!done) fn();
    done = true;
  };
  requestAnimationFrame(() => requestAnimationFrame(once));
  setTimeout(once, 250);
}

/** The games' vibration patterns, as the phone's own haptics. */
function buzzKind(ms: number | number[]): Buzz {
  if (Array.isArray(ms)) return Math.max(...ms) >= 40 ? "nope" : "cheer";
  return ms < 10 ? "tap" : "thud";
}

const SCORE_MS = 100;
const BUZZ_MS = 50;

export default function GameDom(p: Props) {
  const { id, run, paused, sound, dark, reducedMotion, insetTop, insetBottom, cue } = p;
  const mod: GameModule | null = modules[id] ?? null;
  const [fontReady, setFontReady] = useState(false);
  const host = useRef<GameHost | null>(null);
  const [hostReady, setHostReady] = useState(false);
  const started = useRef(0);
  const props = useRef(p);
  useEffect(() => {
    props.current = p;
  });

  // canvas text doesn't make the browser fetch a font, so load it before the first text is drawn
  useEffect(() => {
    let alive = true;
    void document.fonts
      .load("600 20px Geist")
      .catch(() => {})
      .then(() => {
        if (alive) setFontReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // vibration and the boards' saved names go through the app
  useEffect(() => {
    let last = 0;
    setBuzzer((ms) => {
      const now = performance.now();
      const kind = buzzKind(ms);
      if ((kind === "tap" || kind === "thud") && now - last < BUZZ_MS) return;
      last = now;
      void props.current.onBuzz(kind);
    });
    const mem = new Map(Object.entries(props.current.saved));
    // Android's web view has no storage of its own
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (mem.get(k) === v) return;
          mem.set(k, v);
          void props.current.onSave(k, v);
        },
        removeItem: (k: string) => mem.delete(k),
      },
    });
  }, []);

  useEffect(() => {
    getSound().enabled = sound;
  }, [sound]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    root.style.setProperty("--inset-top", `${insetTop}px`);
    root.style.setProperty("--inset-bottom", `${insetBottom}px`);
  }, [dark, insetTop, insetBottom]);

  const pixi = mod?.kind === "pixi" && fontReady ? mod : null;
  const Board = mod?.kind === "react" ? mod.Component : null;

  const ready = !!Board || (!!pixi && hostReady);
  useEffect(() => {
    if (!ready) return;
    void props.current.onReady(
      pixi ? { kind: "pixi", hideScore: !!pixi.hideScore, scoreLabel: pixi.scoreLabel ?? "score" } : { kind: "react", hideScore: true, scoreLabel: "" },
    );
  }, [ready, pixi]);

  // a new run from the app: play it
  useEffect(() => {
    if (!run || !ready || run.n === started.current) return;
    started.current = run.n;
    getSound().unlock();
    getSound().play("ui-tap");
    const h = host.current;
    if (pixi && h) {
      h.reducedMotion = reducedMotion;
      // the web HUD sits 12px down; here it clears the status bar
      h.safeTop = Math.max(0, insetTop - 12);
      h.start(run.offline && pixi.dailySeed ? hashSeed(`daily:${today()}`) : run.seed);
    }
    afterPaint(() => void props.current.onStarted(run.n));
  }, [run, ready, pixi, reducedMotion, insetTop]);

  useEffect(() => {
    host.current?.setPaused(paused);
  }, [hostReady, paused]);

  const cueN = cue?.n;
  useEffect(() => {
    if (cueN && props.current.cue) getSound().play(props.current.cue.name);
  }, [cueN]);

  // the score can change many times a second; the HUD needs the latest, not every one
  const score = useRef({ value: 0, sent: -1, timer: 0 });
  const [onScore] = useState(() => (value: number) => {
    const s = score.current;
    s.value = value;
    if (s.timer) return;
    const send = () => {
      s.timer = 0;
      if (s.value === s.sent) return;
      s.sent = s.value;
      void props.current.onScore(started.current, s.value);
      s.timer = window.setTimeout(send, SCORE_MS);
    };
    send();
  });

  return (
    <>
      {pixi && (
        <GameCanvas
          game={pixi}
          reducedMotion={reducedMotion}
          onHost={(h) => {
            host.current = h;
            setHostReady(!!h);
          }}
          onScore={pixi.hideScore ? noop : onScore}
          onOver={(r: RunRecord) => void p.onOver(started.current, r)}
          onFirstInput={() => void p.onTouched(started.current)}
          className="tf-game-surface fixed inset-0"
        />
      )}
      {Board && run && (
        <div className="tf-game-surface game-board fixed inset-0 overflow-y-auto">
          <Board
            key={run.n}
            seed={run.seed}
            reducedMotion={reducedMotion}
            onDone={(result) => void p.onOver(run.n, { seed: run.seed, ticks: 0, inputs: [], result })}
          />
        </div>
      )}
    </>
  );
}

const noop = () => {};
