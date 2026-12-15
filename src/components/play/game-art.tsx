import { BrickScene, type SceneBrick } from "@/components/bricks/brick-scene";

/* Small brick scenes for each game tile. Pure SVG, so they render on the server. */

const P = 0.6; // plate height

const ART: Record<string, { bricks: SceneBrick[]; yaw?: number }> = {
  "brick-stack": {
    bricks: [
      { w: 3, d: 3, tone: "ice", h: P },
      { w: 3, d: 3, tone: "blue", y: P, h: P, studs: false },
      { w: 2.6, d: 3, tone: "yellow", y: P * 2, x: 0.2, h: P, studs: false },
      { w: 2.6, d: 2.4, tone: "coral", y: P * 3, x: 0.2, z: -0.3, h: P },
    ],
  },
  timber: {
    bricks: [
      { w: 2, d: 2, tone: "yellow" },
      { w: 2, d: 2, tone: "yellow", y: 1.2, studs: false },
      { w: 3, d: 1, tone: "blue", y: 1.6, x: 2.5, h: 0.4 },
      { w: 2, d: 2, tone: "yellow", y: 2.4 },
    ],
    yaw: -20,
  },
  "block-fit": {
    bricks: [
      { w: 1, d: 1, tone: "blue", h: P, x: -1, z: -0.5 },
      { w: 1, d: 1, tone: "blue", h: P, x: -1, z: 0.5 },
      { w: 1, d: 1, tone: "blue", h: P, x: 0, z: 0.5 },
      { w: 2, d: 2, tone: "yellow", h: P, x: 1.6, z: -0.6 },
      { w: 1, d: 1, tone: "coral", h: P, x: 0.6, z: -1.6, y: 0 },
    ],
  },
  "daily-brick": {
    bricks: [
      { w: 1, d: 1, tone: "blue", h: P, x: -1, z: -1 },
      { w: 1, d: 1, tone: "yellow", h: P, x: 0, z: -1 },
      { w: 1, d: 1, tone: "coral", h: P, x: 1, z: -1 },
      { w: 1, d: 1, tone: "yellow", h: P, x: -1, z: 0 },
      { w: 1, d: 1, tone: "coral", h: P, x: 0, z: 0 },
      { w: 1, d: 1, tone: "blue", h: P, x: 1, z: 0 },
      { w: 1, d: 1, tone: "coral", h: P, x: -1, z: 1 },
      { w: 1, d: 1, tone: "blue", h: P, x: 0, z: 1 },
      { w: 1, d: 1, tone: "yellow", h: P, x: 1, z: 1 },
    ],
  },
  "tap-tug": {
    bricks: [
      { w: 2, d: 2, tone: "blue", x: -2.6 },
      { w: 1, d: 1, tone: "yellow", h: 0.4, x: -1.1, y: 0.4 },
      { w: 1, d: 1, tone: "yellow", h: 0.4, x: 0, y: 0.4 },
      { w: 1, d: 1, tone: "yellow", h: 0.4, x: 1.1, y: 0.4 },
      { w: 2, d: 2, tone: "coral", x: 2.6 },
    ],
    yaw: -12,
  },
  "quick-draw": {
    bricks: [
      { w: 2, d: 1, tone: "blue", x: -2.2 },
      { w: 2, d: 2, tone: "yellow", y: 0 },
      { w: 2, d: 1, tone: "coral", x: 2.2 },
    ],
    yaw: -14,
  },
  "four-up": {
    bricks: [
      { w: 1, d: 1, tone: "coral", h: 1, x: -1.5 },
      { w: 1, d: 1, tone: "coral", h: 1, x: -0.5 },
      { w: 1, d: 1, tone: "coral", h: 1, x: 0.5 },
      { w: 1, d: 1, tone: "blue", h: 1, x: 1.5 },
      { w: 1, d: 1, tone: "blue", h: 1, x: -0.5, y: 1 },
      { w: 1, d: 1, tone: "blue", h: 1, x: 0.5, y: 1 },
      { w: 1, d: 1, tone: "coral", h: 1, x: 0.5, y: 2 },
    ],
    yaw: -10,
  },
  imposter: {
    bricks: [
      { w: 1, d: 1, tone: "yellow", x: -2.2 },
      { w: 1, d: 1, tone: "yellow", x: -0.75 },
      { w: 1, d: 1, tone: "coral", x: 0.75, y: 0 },
      { w: 1, d: 1, tone: "yellow", x: 2.2 },
    ],
    yaw: -16,
  },
  "most-likely-to": {
    bricks: [
      { w: 1, d: 1, tone: "blue", x: -2 },
      { w: 1, d: 1, tone: "coral", x: 2 },
      { w: 2, d: 2, tone: "yellow", h: 0.6 },
      { w: 1, d: 1, tone: "yellow", y: 0.6 },
      { w: 1, d: 1, tone: "yellow", y: 1.8 },
    ],
    yaw: -18,
  },
};

export function GameArt({ id, className }: { id: string; className?: string }) {
  const a = ART[id];
  if (!a) return null;
  return <BrickScene bricks={a.bricks} camera={{ yaw: a.yaw ?? -24, scale: 24 }} pad={6} className={className} />;
}
