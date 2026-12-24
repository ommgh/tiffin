/** The Tiffin server. Point EXPO_PUBLIC_API_URL at a local `next dev` while developing. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://playtiffin.vercel.app").replace(/\/$/, "");
/** The app's own URL scheme, as in app.json. The server trusts it in src/server/auth.ts. */
export const SCHEME = "tiffin";
/** The public demo cafe's table: no location check, and guests confirm their own codes. */
export const DEMO_TABLE = "CK07";
