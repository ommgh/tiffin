"use client";

import { useEffect, useRef } from "react";

import { GameHost, type RunRecord } from "@/games/core/host";
import type { PixiGame } from "@/games/core/types";

type Props = {
  game: PixiGame;
  reducedMotion: boolean;
  onHost(host: GameHost | null): void;
  onScore(score: number): void;
  onOver(run: RunRecord): void;
  onFirstInput?(): void;
  className?: string;
};

/** Mounts a Pixi game host into a div that fills its parent. */
export function GameCanvas({ game, reducedMotion, onHost, onScore, onOver, onFirstInput, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onScore, onOver, onFirstInput, onHost });
  useEffect(() => {
    cbs.current = { onScore, onOver, onFirstInput, onHost };
  });

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const host = new GameHost(node, game, {
      onScore: (s) => cbs.current.onScore(s),
      onOver: (r) => cbs.current.onOver(r),
      onFirstInput: () => cbs.current.onFirstInput?.(),
    });
    host.reducedMotion = reducedMotion;
    let alive = true;
    void host.init().then(() => {
      if (alive) cbs.current.onHost(host);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") e.preventDefault();
      host.key(e.key);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
      cbs.current.onHost(null);
      host.destroy();
    };
    // the host lives as long as the game screen; settings changes apply on the next run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  return <div ref={el} className={className} style={{ touchAction: "none" }} />;
}
