import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
  Checks that a guest is really at the cafe before a visit pays studs.

  1. Table key. Each table's QR carries ?k=<key>, an HMAC of the table code with the venue's
     secret. A typed-in /t/BD07 or a guessed table finds no key. The owner can make a new secret
     from the console, which switches off every printed card at once.
  2. Location. When the cafe has set its map pin, the phone sends its position at check-in and
     the visit pays only within the cafe's radius. Without a position the visit still starts so
     the guest can play, but it pays nothing until a later check-in passes.

  The demo cafe skips both, so the landing page's "play a round" link keeps working.
*/

export function newTableSecret(): string {
  return randomBytes(32).toString("hex");
}

/** The key printed in a table's QR: 10 URL-safe characters, 60 bits. */
export function tableKey(secret: string, code: string): string {
  return createHmac("sha256", secret).update(code.toUpperCase()).digest("base64url").slice(0, 10);
}

export function keyMatches(secret: string, code: string, given: unknown): boolean {
  if (typeof given !== "string" || given.length !== 10) return false;
  const want = Buffer.from(tableKey(secret, code));
  const got = Buffer.from(given);
  return got.length === want.length && timingSafeEqual(got, want);
}

export type Position = { lat: number; lng: number; acc: number };

/** A position from the request body, or null if it is missing or nonsense. */
export function positionOf(raw: unknown): Position | null {
  if (!raw || typeof raw !== "object") return null;
  const { lat, lng, acc } = raw as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const a = typeof acc === "number" && Number.isFinite(acc) && acc >= 0 ? acc : 9999;
  return { lat, lng, acc: a };
}

/** Metres between two points (haversine). */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Phones indoors are often 30 to 80 m off, so the reported accuracy widens the radius, up to 100 m. */
export const MAX_ACCURACY_SLACK_M = 100;

export function withinCafe(v: { lat: number; lng: number; radiusM: number }, p: Position): { ok: boolean; distance: number } {
  const distance = Math.round(distanceM(v.lat, v.lng, p.lat, p.lng));
  return { ok: distance <= v.radiusM + Math.min(p.acc, MAX_ACCURACY_SLACK_M), distance };
}
