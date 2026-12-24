import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, BackHandler, LogBox, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Cue } from "@/games/core/sound-cues";
import { gameById, type Game } from "@/lib/games";
import { cheer, nope, tap, thud } from "~/lib/haptics";
import { activeVisit, recordRun, startRun, useNow, usePlayer, useSettings } from "~/lib/store";
import { Text } from "~/ui";
import { useIsDark } from "~/theme";

import GameDom from "./game-dom";
import { Hud } from "./hud";
import { ClosedSheet, IntroSheet, PausedSheet, ResultSheet, type End } from "./sheets";
import type { Buzz, GameMeta, Over, Run } from "./types";

/*
  One game, start to finish. The game runs in a web view (game-dom.tsx) that stays mounted for as long
  as this screen does, so "play again" starts at once and leaving frees it. The rules are the web
  app's (src/components/play/game-screen.tsx): the server gives the ticket and seed, the finished run
  goes back with its full input log, and the server's own score is the one shown.
*/

const BUZZ: Record<Buzz, () => void> = { tap, thud, cheer, nope };

type Phase = "loading" | "ready" | "playing" | "paused" | "result";
const pauseIfPlaying = (ph: Phase): Phase => (ph === "playing" ? "paused" : ph);

/** Same key as the web app keeps in the browser, so only names the boards know are read back. */
const SAVED = ["tiffin:table-names"];
const store = (k: string) => `tiffin.board.${k}`;

/** The colour under the canvas until its first frame: the web app's scene backdrop, or the boards' felt. */
const SCENE = "#1b2444";
const FELT = "#1d6a40";

/* Expo's web view wrapper sends the first props before the native view exists, which rejects. It sends
   them again once the page is ready, so nothing is lost; this only keeps the warning off dev screens. */
LogBox.ignoreLogs([/DomWebView\.injectJavaScript/]);

const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
const scan = () => router.push("/scan");
const treats = () => router.dismissTo("/treats");

export function GameScreen({ id }: { id: string }) {
  const game = gameById(id);
  const player = usePlayer();
  const now = useNow(30_000);
  const visit = activeVisit(player, now);
  if (!game) return <ClosedSheet game={null} line="This game isn't on the table any more. Pick another one." onLeave={leave} />;
  if (visit && player?.venueInfo[visit.venueId]?.gamesOff.includes(id))
    return <ClosedSheet game={game} line={`This cafe has switched ${game.name} off for now. Pick another game.`} onLeave={leave} />;
  return <Playing key={id} game={game} />;
}

/** A 32-bit seed for a round the server doesn't know about. Practice only, so Math.random is enough. */
const localSeed = () => Math.floor(Math.random() * 0x1_0000_0000);

function Playing({ game }: { game: Game }) {
  const id = game.id;
  const player = usePlayer();
  const settings = useSettings();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const now = useNow(30_000);
  const visit = activeVisit(player, now);
  const still = settings.reducedMotion;

  const [phase, setPhase] = useState<Phase>("loading");
  const [meta, setMeta] = useState<GameMeta | null>(null);
  const [saved, setSaved] = useState<Record<string, string> | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [starting, setStarting] = useState(false);
  const [score, setScore] = useState(0);
  const [touched, setTouched] = useState(false);
  const [end, setEnd] = useState<End | null>(null);
  const [cue, setCue] = useState<{ n: number; name: Cue } | null>(null);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  /** the round in play. Messages from any other round are late, and do nothing. */
  const round = useRef({ n: 0, live: false, ticket: null as string | null });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // names typed into Ludo and Snakes & Ladders, kept on this phone
  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet(SAVED.map(store))
      .then((rows) => rows.flatMap(([, v], i) => (v ? [[SAVED[i], v] as const] : [])))
      .catch(() => [])
      .then((rows) => {
        if (alive) setSaved(Object.fromEntries(rows));
      });
    return () => {
      alive = false;
    };
  }, []);

  const start = async () => {
    if (starting) return;
    setStarting(true);
    const n = round.current.n + 1;
    round.current = { n, live: false, ticket: null };
    // the server picks the seed, so it can replay the round; offline, pick one here
    const t = await startRun(id);
    if (!mounted.current || round.current.n !== n) return;
    round.current.ticket = t?.ticket ?? null;
    setRun({ n, seed: t?.seed ?? localSeed(), offline: !t });
    // onStarted takes it from here, once the first frame is drawn
  };

  const onReady = async (m: GameMeta) => {
    setMeta(m);
    // called again mid-round only if the system killed the web view: that round is gone
    round.current = { n: round.current.n, live: false, ticket: null };
    setRun(null);
    setStarting(false);
    setPhase((ph) => (ph === "result" ? ph : "ready"));
  };

  const onStarted = async (n: number) => {
    if (n !== round.current.n) return;
    round.current.live = true;
    setScore(0);
    setTouched(false);
    setEnd(null);
    setStarting(false);
    // the phone may have locked while the round was starting
    setPhase(AppState.currentState === "active" ? "playing" : "paused");
  };

  const onScore = async (n: number, s: number) => {
    if (n === round.current.n) setScore(s);
  };
  const onTouched = async (n: number) => {
    if (n === round.current.n) setTouched(true);
  };

  const finish = async (over: Over, ticket: string | null) => {
    const { result } = over;
    const out = await recordRun({ ticket, game: id, seed: over.seed, score: result.score, won: result.won, noBest: result.noBest, ticks: over.ticks, inputs: over.inputs });
    if (!mounted.current) return;
    // the server's replayed score stands
    setEnd({ result: out.error ? result : { ...result, score: out.score }, out });
    setPhase("result");
    const newBest = out.isBest && out.prevBest !== null;
    const say = (name: Cue) => setCue((c) => ({ n: (c?.n ?? 0) + 1, name }));
    if (newBest) say("new-best");
    else if (result.won === true) say("win");
    else if (result.won === false) say("lose");
    if (newBest || result.won || out.awards.length) cheer();
    if (out.awards.length) setTimeout(() => mounted.current && say("stud-earn"), 450);
  };

  const onOver = async (n: number, over: Over) => {
    const r = round.current;
    if (n !== r.n || !r.live) return;
    r.live = false;
    // not awaited: the web view needn't wait for the network
    void finish(over, r.ticket);
  };

  const onBuzz = async (kind: Buzz) => BUZZ[kind]();
  const onSave = async (key: string, value: string) => {
    if (SAVED.includes(key)) await AsyncStorage.setItem(store(key), value).catch(() => {});
  };

  // pause when the phone locks or the app goes to the background. A board waits for its next turn anyway.
  const board = meta?.kind === "react";
  useEffect(() => {
    if (board) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") setPhase(pauseIfPlaying);
    });
    return () => sub.remove();
  }, [board]);

  // Android back: pause a round in play, leave from anywhere else
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (phaseRef.current === "playing") setPhase(pauseIfPlaying);
      else leave();
      return true;
    });
    return () => sub.remove();
  }, []);

  const best = player?.bests[id];
  const earning = !!visit && visit.verified !== false;
  const over = phase === "playing" || phase === "paused";
  // drawn for a phone held upright: on anything wider the game sits in a phone-shaped column
  const width = Math.min(win.width, Math.max(320, Math.min(480, win.height * 0.62)));

  return (
    <View style={{ flex: 1, alignItems: "center", backgroundColor: game.mode === "group" ? FELT : SCENE }}>
      <StatusBar style={over || dark ? "light" : "dark"} />
      <View style={{ flex: 1, width, overflow: "hidden" }}>
        {saved && (
          <GameDom
            id={id}
            run={run}
            paused={phase === "paused" && !board}
            sound={settings.sound}
            dark={dark}
            reducedMotion={still}
            insetTop={insets.top}
            insetBottom={insets.bottom}
            cue={cue}
            saved={saved}
            onReady={onReady}
            onStarted={onStarted}
            onScore={onScore}
            onTouched={onTouched}
            onOver={onOver}
            onBuzz={onBuzz}
            onSave={onSave}
            dom={DOM}
          />
        )}

        {over && meta && <Hud meta={meta} score={score} earning={earning} top={insets.top} reducedMotion={still} onPause={() => setPhase(pauseIfPlaying)} />}
        {phase === "playing" && !touched && meta && !meta.hideScore && best !== undefined && (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom, 20) }}>
            <Text size="sm" weight="semibold" num center maxFontSizeMultiplier={1.2} color="#ffffff" style={{ textShadowColor: "rgba(0,0,0,0.5)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
              Your best is {best}
            </Text>
          </View>
        )}

        {(phase === "loading" || phase === "ready") && (
          <IntroSheet game={game} best={best} loading={phase === "loading"} starting={starting} practice={!!player && !visit} still={still} onPlay={() => void start()} onLeave={leave} onScan={scan} />
        )}
        {phase === "paused" && <PausedSheet board={board} still={still} onResume={() => setPhase("playing")} onLeave={leave} />}
        {phase === "result" && end && (
          <ResultSheet end={end} best={best} visitOn={!!visit} busy={starting} still={still} onAgain={() => void start()} onLeave={leave} onTreats={treats} onScan={scan} />
        )}
      </View>
    </View>
  );
}

/* A still, see-through web view: no scrolling or bounce, no bars, and sound without a tap first
   (Play is a native button, so the page never sees that tap). */
const DOM = {
  style: { flex: 1, backgroundColor: "transparent" },
  scrollEnabled: false,
  bounces: false,
  showsHorizontalScrollIndicator: false,
  showsVerticalScrollIndicator: false,
  contentInsetAdjustmentBehavior: "never",
  automaticallyAdjustsScrollIndicatorInsets: false,
  mediaPlaybackRequiresUserAction: false,
  hideKeyboardAccessoryView: true,
} as const;
