import "server-only";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Database client.
 *
 * - Production / staging: set DATABASE_URL to any PostgreSQL database
 *   (Neon, Supabase, RDS…) and run `npm run db:migrate` on deploy.
 * - Local development: with no DATABASE_URL, an embedded PostgreSQL (PGlite,
 *   WASM) persists to ./.data/pglite and migrates itself on first use.
 *
 * Both expose the same Drizzle query API (typed as the postgres-js variant).
 * Always `await getDb()` — it guarantees migrations have been applied.
 */

export type DB = PostgresJsDatabase<typeof schema>;
type State = { db: DB; ready: Promise<void>; embedded: boolean };

const g = globalThis as unknown as { __sagelyDb?: State };

function create(): State {
  const url = process.env.DATABASE_URL;
  if (url) {
    const client = postgres(url, { max: Number(process.env.DATABASE_POOL_MAX ?? 5), prepare: false });
    return { db: drizzlePostgres(client, { schema }), ready: Promise.resolve(), embedded: false };
  }
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_EMBEDDED_DB) {
    throw new Error("DATABASE_URL is required in production (or set ALLOW_EMBEDDED_DB=1 for a single-instance demo).");
  }
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite");
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  const ready = migratePglite(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return { db: db as unknown as DB, ready, embedded: true };
}

/** Synchronous handle — only for libraries that need the instance at config time (Better Auth). */
export function dbHandle(): State {
  g.__sagelyDb ??= create();
  return g.__sagelyDb;
}

export async function getDb(): Promise<DB> {
  const s = dbHandle();
  await s.ready;
  return s.db;
}

export { schema };
