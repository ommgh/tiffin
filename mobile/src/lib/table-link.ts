import { API_URL } from "./config";

/*
  What a table's QR says. The cards carry https://playtiffin.vercel.app/t/CK07?k=KEY; the key proves
  the card was scanned (src/server/core/presence.ts in the web app). Matched by hand rather than with
  URL, so a look-alike address (playtiffin.com.evil.site, playtiffin.com@evil.site) can't slip by.
*/

export type TableLink = { code: string; key: string | null };

/** The server's own rule for codes: a cafe's 2 to 4 letters, then the table number. */
const CODE = /^[A-Z]{2,4}\d{1,3}$/;
const KEY = /^[A-Za-z0-9_-]{10}$/;
const WEB = /^(https?:\/\/[^\s/?#\\]+)\/t\/([^\s/?#]+)\/?(?:\?([^\s#]*))?(?:#\S*)?$/i;
const APP = /^tiffin:\/\/\/?t\/([^\s/?#]+)\/?(?:\?([^\s#]*))?(?:#\S*)?$/i;

const origins = ["https://playtiffin.vercel.app", "https://playtiffin.com", /^https?:\/\/[^/]+/i.exec(API_URL)?.[0].toLowerCase()];

const codeOf = (raw: string) => {
  const c = raw.trim().toUpperCase();
  return CODE.test(c) ? c : null;
};

/** A damaged key counts as none: the server then asks for a proper scan. */
function keyOf(query = ""): string | null {
  const k = query
    .split("&")
    .find((p) => p.startsWith("k="))
    ?.slice(2);
  return k && KEY.test(k) ? k : null;
}

/** Read a scanned QR, an opened link or a typed code. Null when it isn't a Tiffin table. */
export function parseTableLink(text: string): TableLink | null {
  const s = text.trim();
  const web = WEB.exec(s);
  if (web && !origins.includes(web[1].toLowerCase())) return null;
  const app = APP.exec(s);
  const code = codeOf(web ? web[2] : app ? app[1] : s);
  return code === null ? null : { code, key: keyOf(web ? web[3] : app?.[2]) };
}

/** The check-in route's params. Each scan gets its own stamp, so scanning the same card again checks in again. */
export const tableParams = ({ code, key }: TableLink) => ({ code, ...(key ? { k: key } : {}), s: String(Date.now()) });

/** The same as a path, for links that arrive from outside the app. */
export function tablePath(link: TableLink): string {
  const { code, k, s } = { k: undefined, ...tableParams(link) };
  return `/t/${code}?${k ? `k=${k}&` : ""}s=${s}`;
}
