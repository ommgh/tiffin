"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
  Brick Stack, the landing-page demo.
  A brick slides across; tap (or press Space) to drop it on the tower.
  Whatever hangs over the edge falls off, so the tower narrows.
  A near-perfect drop keeps the full width.
*/

type Brick = { x: number; w: number; tone: number };
type Debris = { x: number; y: number; w: number; tone: number; vy: number; vr: number; r: number };
type Phase = "ready" | "playing" | "over";

const TONES = [
  { face: "#ff6b77", lip: "#e04a5a" }, // coral
  { face: "#ffd16b", lip: "#e9a93a" }, // yellow
  { face: "#5b97ff", lip: "#2a62e0" }, // blue
];
const BH = 30; // brick height
const LIP = 6;
const FLOOR = 28; // space under the base brick
const PERFECT = 5; // px of slack for a perfect drop
const BEST_KEY = "tiffin.brickstack.best";

/* The best score lives in localStorage; read it through an external store so the server render shows 0. */
const bestListeners = new Set<() => void>();
const bestStore = {
  subscribe(fn: () => void) {
    bestListeners.add(fn);
    return () => bestListeners.delete(fn);
  },
  get: () => Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0,
  getServer: () => 0,
  set(value: number) {
    window.localStorage.setItem(BEST_KEY, String(value));
    bestListeners.forEach((fn) => fn());
  },
};

/** World y of the brick at index i (0 = base), before the camera offset. */
const brickY = (h: number, i: number) => h - FLOOR - (i + 1) * BH;

export function BrickStack() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 400, h: 440 });
  const stack = useRef<Brick[]>([]);
  const moving = useRef({ x: 0, w: 0, dir: 1, speed: 0.16 });
  const debris = useRef<Debris[]>([]);
  const camera = useRef(0);
  const phaseRef = useRef<Phase>("ready");
  const flash = useRef(0);

  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const best = useSyncExternalStore(bestStore.subscribe, bestStore.get, bestStore.getServer);
  const [perfect, setPerfect] = useState(false);

  const reset = useCallback(() => {
    const { w } = size.current;
    const baseW = Math.min(200, w * 0.62);
    stack.current = [{ x: (w - baseW) / 2, w: baseW, tone: 0 }];
    moving.current = { x: -baseW, w: baseW, dir: 1, speed: 0.16 };
    debris.current = [];
    camera.current = 0;
    setScore(0);
    setPerfect(false);
  }, []);

  const spawnNext = useCallback(() => {
    const { w } = size.current;
    const top = stack.current[stack.current.length - 1];
    const level = stack.current.length;
    const fromLeft = level % 2 === 1;
    moving.current = {
      x: fromLeft ? -top.w : w,
      w: top.w,
      dir: fromLeft ? 1 : -1,
      speed: Math.min(0.16 + level * 0.012, 0.5),
    };
  }, []);

  const drop = useCallback(() => {
    if (phaseRef.current === "ready" || phaseRef.current === "over") {
      reset();
      phaseRef.current = "playing";
      setPhase("playing");
      spawnNext();
      return;
    }

    const top = stack.current[stack.current.length - 1];
    const m = moving.current;
    const level = stack.current.length;
    const tone = level % 3;
    const y = brickY(size.current.h, level);

    if (Math.abs(m.x - top.x) <= PERFECT) {
      stack.current.push({ x: top.x, w: top.w, tone });
      flash.current = 1;
      setPerfect(true);
    } else {
      const left = Math.max(m.x, top.x);
      const right = Math.min(m.x + m.w, top.x + top.w);
      if (right - left <= 0) {
        debris.current.push({ x: m.x, y, w: m.w, tone, vy: 0, vr: (Math.random() - 0.5) * 0.004, r: 0 });
        phaseRef.current = "over";
        setPhase("over");
        const final = stack.current.length - 1;
        if (final > bestStore.get()) {
          bestStore.set(final);
        }
        return;
      }
      // the overhang falls off
      const offX = m.x < top.x ? m.x : right;
      const offW = m.w - (right - left);
      debris.current.push({ x: offX, y, w: offW, tone, vy: 0, vr: (m.x < top.x ? -1 : 1) * 0.002, r: 0 });
      stack.current.push({ x: left, w: right - left, tone });
      setPerfect(false);
    }

    setScore(stack.current.length - 1);
    spawnNext();
  }, [reset, spawnNext]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const first = size.current.w === 400 && stack.current.length === 0;
      size.current = { w: rect.width, h: rect.height };
      if (first || phaseRef.current !== "playing") reset();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawBrick = (x: number, y: number, w: number, tone: number, studs = true) => {
      const t = TONES[tone];
      if (studs) {
        ctx.fillStyle = t.face;
        for (let sx = x + 10; sx + 16 <= x + w - 6; sx += 30) {
          ctx.beginPath();
          ctx.roundRect(sx, y - 6, 16, 8, [3, 3, 0, 0]);
          ctx.fill();
        }
      }
      ctx.fillStyle = t.lip;
      ctx.beginPath();
      ctx.roundRect(x, y, w, BH, 4);
      ctx.fill();
      ctx.fillStyle = t.face;
      ctx.beginPath();
      ctx.roundRect(x, y, w, BH - LIP, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(x + 3, y + 1, Math.max(0, w - 6), 1);
    };

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(now - last, 40);
      last = now;
      const { w, h } = size.current;

      // move the sliding brick
      if (phaseRef.current === "playing") {
        const m = moving.current;
        m.x += m.dir * m.speed * dt;
        if (m.x + m.w > w + 8) {
          m.x = w + 8 - m.w;
          m.dir = -1;
        } else if (m.x < -8) {
          m.x = -8;
          m.dir = 1;
        }
      }

      // camera follows the tower once it passes ~60% of the height
      const targetCam = Math.max(0, stack.current.length * BH - h * 0.55);
      camera.current += (targetCam - camera.current) * Math.min(1, dt * 0.008);
      flash.current = Math.max(0, flash.current - dt * 0.004);

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(0, camera.current);

      // floor shadow
      ctx.fillStyle = "rgba(20,21,25,0.08)";
      const base = stack.current[0];
      if (base) {
        ctx.beginPath();
        ctx.ellipse(base.x + base.w / 2, h - FLOOR + 6, base.w / 2 + 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      stack.current.forEach((b, i) => drawBrick(b.x, brickY(h, i), b.w, b.tone));

      if (flash.current > 0 && stack.current.length > 1) {
        const top = stack.current[stack.current.length - 1];
        ctx.strokeStyle = `rgba(255,209,107,${flash.current})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(top.x - 4, brickY(h, stack.current.length - 1) - 10, top.w + 8, BH + 14, 6);
        ctx.stroke();
      }

      // falling debris
      debris.current = debris.current.filter((d) => d.y - camera.current < h + 80);
      for (const d of debris.current) {
        d.vy += 0.0016 * dt;
        d.y += d.vy * dt;
        d.r += d.vr * dt;
        ctx.save();
        ctx.translate(d.x + d.w / 2, d.y + BH / 2);
        ctx.rotate(d.r);
        drawBrick(-d.w / 2, -BH / 2, d.w, d.tone, false);
        ctx.restore();
      }

      if (phaseRef.current === "playing") {
        const m = moving.current;
        drawBrick(m.x, brickY(h, stack.current.length), m.w, stack.current.length % 3);
      }

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [reset]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || phaseRef.current !== "playing") return;
      const el = document.activeElement;
      if (el && el !== document.body && !canvasRef.current?.parentElement?.contains(el)) return;
      e.preventDefault();
      drop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drop]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-2.5 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-semibold tracking-[-0.01em]">Sky Stack</span>
          <span className="tf-chip tf-chip--solo !bg-surface/70">Solo</span>
        </div>
        <span className="tf-studs !bg-surface/70" aria-label={`Best ${best}`}>
          <i className="tf-stud" aria-hidden />
          Best {best}
        </span>
      </div>

      <div className="relative flex-1">
        <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden />

        <div className="pointer-events-none absolute inset-x-0 top-6 text-center">
          <div className="tf-num text-[56px] leading-[56px] font-bold tracking-[-0.03em]" aria-live="polite">
            {score}
          </div>
          <div
            className={`type-label mt-1 text-positive transition-opacity duration-150 ${
              perfect && phase === "playing" ? "opacity-100" : "opacity-0"
            }`}
          >
            Perfect drop
          </div>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            drop();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              drop();
            }
          }}
          className="absolute inset-0 cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:ring-inset"
          aria-label={phase === "playing" ? "Drop the brick" : "Start Sky Stack"}
        />

        {phase !== "playing" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 flex flex-col items-center gap-3 px-6 text-center">
            {phase === "over" ? (
              // a solid card behind the result, so it reads over the tower in light and dark
              <div className="flex flex-col items-center gap-2 rounded-[10px] bg-surface/95 px-5 py-4 text-ink shadow-[0_12px_30px_-12px_rgba(0,0,0,0.45)] ring-1 ring-line backdrop-blur">
                <p className="type-h2">
                  {score} {score === 1 ? "brick" : "bricks"} high
                </p>
                <p className="text-sm text-muted-foreground">
                  {score >= best && score > 0 ? "New best. " : ""}At a Tiffin table, that run earns studs.
                </p>
                <span className="tf-btn tf-btn--sm mt-1">Again</span>
              </div>
            ) : (
              <>
                <span className="tf-btn tf-btn--yellow tf-btn--sm">Tap to play</span>
                <p className="text-sm text-muted-foreground">Tap or press Space to drop each brick.</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
