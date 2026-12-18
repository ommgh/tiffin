import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;
/** A database handle or an open transaction: everything in core/ takes either. */
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0] | DB;

/*
  One pool per server instance. Without DATABASE_URL the app runs in demo mode: the player app
  and console keep everything on the device, as before the database existed.
*/

const g = globalThis as unknown as { __tiffinPool?: Pool; __tiffinDb?: DB };

export function databaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}

export function hasDatabase(): boolean {
  return databaseUrl() !== null;
}

export function makeDb(url: string): { db: DB; pool: Pool } {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 10_000,
    ssl: local ? undefined : { rejectUnauthorized: true },
  });
  return { db: drizzle(pool, { schema }), pool };
}

/** The database, or null in demo mode. */
export function getDb(): DB | null {
  const url = databaseUrl();
  if (!url) return null;
  if (!g.__tiffinDb) {
    const { db, pool } = makeDb(url);
    g.__tiffinPool = pool;
    g.__tiffinDb = db;
  }
  return g.__tiffinDb;
}

export { schema };
