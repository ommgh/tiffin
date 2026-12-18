import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;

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

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 32;

/** scrypt, stored as "scrypt$N$r$p$salt$hash". */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const got = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return got.length === expected.length && timingSafeEqual(got, expected);
}
