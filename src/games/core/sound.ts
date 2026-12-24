import { PLACEHOLDERS, SOUND_FILES, type Cue } from "./sound-cues";

/*
  One shared sound player. Lazily creates its AudioContext on the first user gesture,
  caches every cue as an AudioBuffer, and plays recorded files when they exist.
*/

type PlayOpts = { pitch?: number; volume?: number };

/** Reads a recorded cue's mp3, or null when it can't. The mobile app swaps in files bundled with the app. */
export type SoundReader = (cue: Cue) => Promise<ArrayBuffer | null>;

let readSound: SoundReader = async (cue) => {
  const res = await fetch(`/sounds/${cue}.mp3`);
  return res.ok ? await res.arrayBuffer() : null;
};
export function setSoundReader(fn: SoundReader) {
  readSound = fn;
}

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<Cue, AudioBuffer | Promise<AudioBuffer | null>>();
  enabled = true;

  /** Call from a pointer or key handler. Browsers only start audio after a gesture. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private load(cue: Cue): AudioBuffer | Promise<AudioBuffer | null> {
    const cached = this.buffers.get(cue);
    if (cached) return cached;
    const ctx = this.ctx!;
    const p = (async () => {
      try {
        if (SOUND_FILES.includes(cue)) {
          const file = await readSound(cue);
          if (file) return await ctx.decodeAudioData(file);
        }
        const { ZZFX } = await import("zzfx");
        const samples = ZZFX.buildSamples(...PLACEHOLDERS[cue]);
        const buf = ctx.createBuffer(1, samples.length, ZZFX.sampleRate);
        buf.getChannelData(0).set(samples);
        return buf;
      } catch {
        return null;
      }
    })().then((b) => {
      if (b) this.buffers.set(cue, b);
      else this.buffers.delete(cue);
      return b;
    });
    this.buffers.set(cue, p);
    return p;
  }

  /** Warm the cache so the first play has no delay. */
  preload(cues: readonly Cue[]) {
    if (!this.ctx) return;
    for (const c of cues) void this.load(c);
  }

  play(cue: Cue, opts: PlayOpts = {}) {
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const b = this.load(cue);
    const start = (buf: AudioBuffer | null) => {
      if (!buf || !this.master) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = opts.pitch ?? 1;
      const g = ctx.createGain();
      g.gain.value = opts.volume ?? 1;
      src.connect(g).connect(this.master);
      src.start();
    };
    if (b instanceof Promise) void b.then(start);
    else start(b);
  }
}

let shared: Sound | null = null;
export function getSound(): Sound {
  if (!shared) shared = new Sound();
  return shared;
}

let buzzer: ((ms: number | number[]) => void) | null = null;
/** Send vibrations somewhere else: the mobile app uses the phone's own haptics. */
export function setBuzzer(fn: (ms: number | number[]) => void) {
  buzzer = fn;
}

/** Short vibration on phones that support it (Android). Silent elsewhere. */
export function buzz(ms: number | number[]) {
  if (buzzer) return buzzer(ms);
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }
}
