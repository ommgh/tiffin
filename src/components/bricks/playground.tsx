"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { Minus, Plus, RotateCcw, Undo2 } from "lucide-react";

import { cn } from "@/lib/utils";

import { BrickShapes, Imprint, StudDefs, sceneBounds } from "./brick-scene";
import { BRICK_H, DEFAULT_CAMERA, PALETTE, brickOrder, projectBrick, type Tone } from "./geometry";

type Piece = { id: number; w: number; tone: Tone; x: number };

const MAX = 8;
const TONES: Tone[] = ["yellow", "coral", "blue", "ice"];
const OFFSETS = [0, 0.5, -0.5, 1, -1, 0.5, 0, -0.5];
const START: Piece[] = [
  { id: 1, w: 4, tone: "coral", x: 0 },
  { id: 2, w: 3, tone: "yellow", x: 0.5 },
  { id: 3, w: 2, tone: "blue", x: -0.5 },
];

/** Brick Studio, rebuilt light: SVG bricks, orthographic projection, no WebGL. */
export function BrickPlayground() {
  const [pieces, setPieces] = useState<Piece[]>(START);
  const [tone, setTone] = useState<Tone>("yellow");
  const [width, setWidth] = useState(2);
  const [yaw, setYaw] = useState(DEFAULT_CAMERA.yaw);
  const [imprint, setImprint] = useState("tiffin");
  const [sway, setSway] = useState(0);
  const [touched, setTouched] = useState(false);
  const nextId = useRef(4);

  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { margin: "-80px" });
  const reduce = useReducedMotion();

  // gentle idle sway until the visitor touches the stack
  useEffect(() => {
    if (!inView || reduce || touched) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setSway(Math.sin((now - start) / 1400) * 10);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, touched]);

  const cam = { ...DEFAULT_CAMERA, scale: 50, yaw: yaw + (touched ? 0 : sway) };

  const specs = pieces.map((p, i) => ({ key: p.id, w: p.w, d: 2, tone: p.tone, x: p.x, y: i * BRICK_H, imprint: i === 0 ? imprint : undefined }));
  const ordered = [...specs].sort((a, b) => brickOrder(a, cam) - brickOrder(b, cam));
  const projected = ordered.map((s) => projectBrick(s, cam));

  // A stable frame anchored to the ground point (0,0,0), growing upward with the stack, so swaying never shifts it.
  const height = Math.max(420, pieces.length * BRICK_H * Math.cos((cam.pitch * Math.PI) / 180) * cam.scale + 190);
  const vb = [-240, 92 - height, 480, height];

  const add = () => {
    if (pieces.length >= MAX) return;
    const top = pieces[pieces.length - 1];
    const off = OFFSETS[pieces.length % OFFSETS.length];
    const limit = Math.max(0, (top ? top.w : 4) / 2 - 0.5);
    const x = Math.max(-limit, Math.min(limit, (top?.x ?? 0) + off * 0.5));
    setPieces([...pieces, { id: nextId.current++, w: width, tone, x: Math.round(x * 2) / 2 }]);
  };
  const undo = () => setPieces((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const reset = () => {
    setPieces(START);
    setYaw(DEFAULT_CAMERA.yaw);
  };

  // drag to turn
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, yaw: cam.yaw };
    setTouched(true);
    setYaw(cam.yaw);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const next = drag.current.yaw + (e.clientX - drag.current.x) * 0.45;
    setYaw(Math.max(-80, Math.min(80, next)));
  };
  const onUp = () => (drag.current = null);

  const newest = pieces[pieces.length - 1]?.id;
  const edge = cam.scale * 0.06;
  const ground = projected.filter((_, i) => (ordered[i].y ?? 0) === 0);
  const sh = ground.length ? sceneBounds(ground, 0) : undefined;

  return (
    <div className="grid overflow-hidden rounded-[18px] bg-surface/80 ring-1 ring-line backdrop-blur lg:grid-cols-[1fr_320px]">
      {/* stage */}
      <div
        ref={stageRef}
        className="relative min-h-[440px] lg:min-h-[520px] cursor-grab touch-pan-y select-none bg-[radial-gradient(ellipse_70%_60%_at_50%_70%,var(--tint-blue),transparent_75%)] active:cursor-grabbing"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <svg viewBox={vb.join(" ")} className="absolute inset-0 h-full w-full" role="img" aria-label={`A stack of ${pieces.length} bricks`}>
          <StudDefs />
          {sh && (
            <g fill="#141519" opacity={0.14}>
              <ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - 2} rx={sh[2] * 0.55} ry={18} opacity={0.4} />
              <ellipse cx={sh[0] + sh[2] / 2} cy={sh[1] + sh[3] - 3} rx={sh[2] * 0.45} ry={10} opacity={0.6} />
            </g>
          )}
          {projected.map((p, i) => {
            const s = ordered[i];
            return (
              <g key={s.key} className={s.key === newest && pieces.length > START.length ? "tf-drop" : undefined}>
                <BrickShapes p={p} tone={s.tone} edge={edge} />
                {s.imprint && <Imprint p={p} text={s.imprint} size={36} />}
              </g>
            );
          })}
        </svg>
        <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-surface/80 px-3 py-1 text-[12px] text-muted-foreground ring-1 ring-line">
          Drag to turn
        </p>
      </div>

      {/* controls */}
      <div className="grid content-start gap-6 border-t border-line/70 p-6 lg:border-t-0 lg:border-l">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Colour</p>
          <div className="mt-2 flex gap-2">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                aria-label={t}
                aria-pressed={tone === t}
                className={cn(
                  "size-9 rounded-[6px] ring-offset-2 ring-offset-surface transition-transform hover:-translate-y-0.5",
                  tone === t && "ring-2 ring-ink",
                )}
                style={{ background: PALETTE[t].face, boxShadow: `inset 0 -4px 0 0 ${PALETTE[t].deep}` }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium text-muted-foreground">Studs</p>
          <div className="flex items-center gap-1 rounded-[8px] bg-sunken p-1">
            <button type="button" aria-label="Shorter" onClick={() => setWidth((w) => Math.max(1, w - 1))} className="grid size-7 place-items-center rounded-[6px] hover:bg-surface">
              <Minus className="size-4" />
            </button>
            <span className="tf-num w-6 text-center text-sm font-semibold">{width}</span>
            <button type="button" aria-label="Longer" onClick={() => setWidth((w) => Math.min(4, w + 1))} className="grid size-7 place-items-center rounded-[6px] hover:bg-surface">
              <Plus className="size-4" />
            </button>
          </div>
        </div>

        <label className="grid gap-2">
          <span className="text-[13px] font-medium text-muted-foreground">Imprint</span>
          <input
            value={imprint}
            maxLength={12}
            onChange={(e) => setImprint(e.target.value)}
            className="h-10 rounded-[8px] bg-sunken px-3 text-sm font-medium ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
            placeholder="Your text"
          />
        </label>

        <label className="grid gap-2">
          <span className="flex justify-between text-[13px] font-medium text-muted-foreground">
            Angle <span className="tf-num text-ink">{Math.round(cam.yaw)}°</span>
          </span>
          <input
            type="range"
            min={-80}
            max={80}
            value={Math.round(cam.yaw)}
            onChange={(e) => {
              setTouched(true);
              setYaw(Number(e.target.value));
            }}
            className="accent-[var(--action)]"
            aria-label="Angle"
          />
        </label>

        <div className="flex items-center gap-2 pt-1">
          <button type="button" onClick={add} disabled={pieces.length >= MAX} className="tf-btn flex-1">
            Add brick
          </button>
          <button type="button" onClick={undo} aria-label="Remove top brick" className="tf-btn tf-btn--ghost px-3">
            <Undo2 className="size-4" />
          </button>
          <button type="button" onClick={reset} aria-label="Start over" className="tf-btn tf-btn--ghost px-3">
            <RotateCcw className="size-4" />
          </button>
        </div>
        <p className="tf-num -mt-2 text-[13px] text-muted-foreground">
          {pieces.length} / {MAX} bricks{pieces.length >= MAX ? ". That's a full tiffin." : ""}
        </p>
      </div>
    </div>
  );
}
