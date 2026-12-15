import { Application, Container } from "pixi.js";
import gsap from "gsap";

import { Juice } from "./juice";
import { getSound } from "./sound";
import { TICK_MS, type GameResult, type GameView, type InputEvent, type LoggedInput, type PixiGame, type Sim } from "./types";

export type RunRecord = { seed: number; inputs: LoggedInput[]; ticks: number; result: GameResult };

type Listeners = {
  onScore?: (score: number) => void;
  onOver?: (run: RunRecord) => void;
  onFirstInput?: () => void;
};

const isDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

function readFont(): string[] {
  const fam = getComputedStyle(document.body).fontFamily || "sans-serif";
  return fam.split(",").map((f) => f.trim().replace(/^["']|["']$/g, ""));
}

/**
 * Runs one Pixi game: owns the canvas, steps the sim at a fixed 60 Hz, feeds sim events to the view,
 * logs every input with its tick, and reports the run when the sim ends.
 */
export class GameHost {
  private app!: Application;
  private root = new Container();
  private juice = new Juice();
  private sound = getSound();
  private sim: Sim | null = null;
  private view: GameView<Sim> | null = null;
  private log: LoggedInput[] = [];
  private acc = 0;
  private paused = false;
  private ended = false;
  private seed = 0;
  private lastScore = -1;
  private overTimer: ReturnType<typeof setTimeout> | null = null;
  private ro: ResizeObserver | null = null;
  private destroyed = false;
  private touched = false;
  reducedMotion = false;

  constructor(
    private el: HTMLElement,
    private game: PixiGame,
    private listeners: Listeners,
  ) {}

  async init() {
    const app = new Application();
    await app.init({
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      width: Math.max(1, this.el.clientWidth),
      height: Math.max(1, this.el.clientHeight),
      preference: "webgl",
    });
    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }
    this.app = app;
    try {
      await document.fonts?.ready;
    } catch {
      /* ignore */
    }
    this.juice.font = readFont();
    this.juice.attach(this.root);
    app.canvas.style.display = "block";
    app.canvas.style.touchAction = "none";
    this.el.appendChild(app.canvas);
    app.stage.addChild(this.root);
    app.stage.eventMode = "static";
    app.stage.hitArea = app.screen;
    app.ticker.add((t) => this.frame(t.deltaMS));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
  }

  private resize() {
    if (!this.app?.renderer) return;
    const w = Math.max(1, this.el.clientWidth);
    const h = Math.max(1, this.el.clientHeight);
    this.app.renderer.resize(w, h);
    this.app.stage.hitArea = this.app.screen;
    this.view?.layout(w, h);
  }

  start(seed: number) {
    if (!this.app) return;
    this.clearRun();
    this.seed = seed;
    this.log = [];
    this.acc = 0;
    this.ended = false;
    this.paused = false;
    this.lastScore = -1;
    this.touched = false;
    this.juice.reduced = this.reducedMotion;
    const sim = this.game.createSim();
    sim.init(seed);
    const view = this.game.createView() as GameView<Sim>;
    this.sim = sim;
    this.view = view;
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    view.mount(
      {
        app: this.app,
        stage: this.root,
        width: w,
        height: h,
        send: (e) => this.send(e),
        sound: this.sound,
        juice: this.juice,
        font: this.juice.font,
        reducedMotion: this.reducedMotion,
        dark: isDark(),
        ink: isDark() ? 0xf3f2ee : 0x141519,
      },
      sim,
    );
    this.root.addChild(this.juice.layer);
    view.layout(w, h);
  }

  private send(e: InputEvent) {
    if (!this.sim || this.paused || this.ended || this.sim.over) return;
    this.sound.unlock();
    if (!this.touched) {
      this.touched = true;
      this.listeners.onFirstInput?.();
    }
    this.log.push({ ...e, t: this.sim.tick });
    this.sim.input(e);
  }

  key(k: string) {
    if (this.paused || this.ended) return;
    this.view?.key?.(k);
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (this.app?.ticker) {
      if (p) gsap.globalTimeline.pause();
      else gsap.globalTimeline.resume();
    }
  }

  private frame(ms: number) {
    const sim = this.sim;
    const view = this.view;
    if (!sim || !view) return;
    const dt = this.paused ? 0 : Math.min(ms, 100) / 1000;
    if (!this.paused && !sim.over) {
      this.acc += Math.min(ms, 250);
      while (this.acc >= TICK_MS) {
        sim.step();
        this.acc -= TICK_MS;
        if (sim.over) break;
      }
    }
    const events = sim.drain();
    if (events.length) view.onEvents(events);
    view.render(dt);
    this.juice.update(dt);
    if (sim.score !== this.lastScore) {
      this.lastScore = sim.score;
      this.listeners.onScore?.(sim.score);
    }
    if (sim.over && !this.ended) {
      this.ended = true;
      const run: RunRecord = { seed: this.seed, inputs: this.log, ticks: sim.tick, result: sim.result() };
      this.overTimer = setTimeout(() => this.listeners.onOver?.(run), this.game.overDelay ?? 900);
    }
  }

  private clearRun() {
    if (this.overTimer) clearTimeout(this.overTimer);
    this.overTimer = null;
    if (this.view) {
      this.view.destroy();
      this.view = null;
    }
    this.sim = null;
    this.juice.clear();
    for (const c of [...this.root.children]) {
      if (c === this.juice.layer) continue;
      this.root.removeChild(c);
      c.destroy({ children: true });
    }
    this.root.removeChild(this.juice.layer);
  }

  destroy() {
    this.destroyed = true;
    this.ro?.disconnect();
    if (this.overTimer) clearTimeout(this.overTimer);
    gsap.globalTimeline.resume();
    if (this.app?.renderer) {
      this.view?.destroy();
      this.view = null;
      this.juice.destroy();
      this.app.destroy(true, { children: true });
    }
  }
}

/** Replay a run on any machine and get the same result. Used to check scores. */
export function replay(createSim: () => Sim, seed: number, inputs: LoggedInput[], maxTicks = 60 * 60 * 10): GameResult {
  const sim = createSim();
  sim.init(seed);
  let i = 0;
  while (!sim.over && sim.tick < maxTicks) {
    while (i < inputs.length && inputs[i].t <= sim.tick) {
      const { t: _t, ...e } = inputs[i++];
      void _t;
      sim.input(e);
    }
    if (sim.over) break;
    sim.step();
    sim.drain();
  }
  return sim.result();
}
