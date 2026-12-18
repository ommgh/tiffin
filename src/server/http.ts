import "server-only";

import { getSession } from "./auth";
import { membershipOf, type Membership } from "./core/console";
import { getDb, type DB } from "./db";

/*
  Small helpers for the API routes: the database, who is calling, and JSON answers.
  Player routes take any signed-in account, guests included. Console routes need a real
  (not guest) account that belongs to a venue.
*/

export const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
export const ok = (body: unknown) => Response.json(body, { headers: { "cache-control": "no-store" } });

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const b = await req.json();
    return (b && typeof b === "object" ? b : {}) as T;
  } catch {
    return {} as T;
  }
}

type SessionUser = { id: string; isAnonymous?: boolean | null; email: string; name: string };

async function caller(req: Request): Promise<{ db: DB; user: SessionUser } | Response> {
  const db = getDb();
  if (!db) return fail(503, "The server has no database yet.");
  const s = await getSession(req.headers);
  if (!s) return fail(401, "Not signed in.");
  return { db, user: s.user as SessionUser };
}

export async function withPlayer(req: Request, fn: (db: DB, userId: string) => Promise<Response>) {
  const c = await caller(req);
  if (c instanceof Response) return c;
  try {
    return await fn(c.db, c.user.id);
  } catch (e) {
    console.error(e);
    return fail(500, "Something went wrong on our side. Try again.");
  }
}

export async function withStaff(
  req: Request,
  fn: (db: DB, user: SessionUser, m: Membership) => Promise<Response>,
  opts: { owner?: boolean } = {},
) {
  const c = await caller(req);
  if (c instanceof Response) return c;
  if (c.user.isAnonymous) return fail(401, "Sign in to the console.");
  try {
    const m = await membershipOf(c.db, c.user.id);
    if (!m) return fail(403, "This account isn't linked to a cafe yet.");
    if (opts.owner && m.role !== "owner") return fail(403, "Only the cafe's owner can change this.");
    return await fn(c.db, c.user, m);
  } catch (e) {
    console.error(e);
    return fail(500, "Something went wrong on our side. Try again.");
  }
}

/** Signed in with a real account, venue or not (for the console's first-run step). */
export async function withAccount(req: Request, fn: (db: DB, user: SessionUser) => Promise<Response>) {
  const c = await caller(req);
  if (c instanceof Response) return c;
  if (c.user.isAnonymous) return fail(401, "Sign in to the console.");
  try {
    return await fn(c.db, c.user);
  } catch (e) {
    console.error(e);
    return fail(500, "Something went wrong on our side. Try again.");
  }
}
