import { createHash, randomBytes } from "node:crypto";

const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/** A random id like "pl_7f3k2m9x1q4z8c0w", 80 bits. */
export function newId(prefix: string): string {
  // 32 divides 256, so each byte maps to a letter with no bias
  return `${prefix}_${Array.from(randomBytes(16), (x) => ALPHABET[x % 32]).join("")}`;
}

/** A secret for a cookie: 256 bits, URL-safe. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** A random 4-digit code, 1000 to 9999. */
export function code4(): string {
  return String(1000 + (randomBytes(2).readUInt16BE(0) % 9000));
}
