import { FillGradient } from "pixi.js";

/*
  Small painting helpers for game scenes. Games draw in their own genre's look (forest, sky, felt, arcade),
  not in the Tiffin brand style, which stays on the marketing site and app chrome.
*/

/** A top-to-bottom gradient in the shape's own space: stops are [offset 0..1, colour]. */
export function vGrad(stops: [number, number][]) {
  return new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    textureSpace: "local",
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  });
}

/** A left-to-right gradient in the shape's own space. */
export function hGrad(stops: [number, number][]) {
  return new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 1, y: 0 },
    textureSpace: "local",
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  });
}

/** Mix two 0xRRGGBB colours. */
export function mixHex(a: number, b: number, t: number) {
  const ch = (c: number, s: number) => (c >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t) << s;
  return m(16) | m(8) | m(0);
}
