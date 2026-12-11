import "server-only";
import fs from "node:fs";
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
type State = { db: DB; ready: Promise<void>; embedded: boolean; journal?: number; rerun?: () => Promise<void> };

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
  fs.mkdirSync(path.dirname(dataDir), { recursive: true }); // PGlite only creates the leaf directory
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  const rerun = () => migratePglite(db, { migrationsFolder });
  return { db: db as unknown as DB, ready: rerun(), embedded: true, journal: journalSize(), rerun };
}

/** Synchronous handle — only for libraries that need the instance at config time (Better Auth). */
export function dbHandle(): State {
  g.__sagelyDb ??= create();
  return g.__sagelyDb;
}

function journalSize() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(process.cwd(), "drizzle", "meta", "_journal.json"), "utf8"));
    return (j.entries as unknown[]).length;
  } catch {
    return 0;
  }
}

export async function getDb(): Promise<DB> {
  const s = dbHandle();
  // Dev only: the embedded DB survives hot reloads, so apply newly generated migrations.
  if (s.embedded && process.env.NODE_ENV !== "production") {
    // A handle created by an older version of this module (hot reload) has no rerun hook.
    s.rerun ??= () =>
      migratePglite(s.db as unknown as Parameters<typeof migratePglite>[0], {
        migrationsFolder: path.join(process.cwd(), "drizzle"),
      });
    const n = journalSize();
    if (n !== s.journal) {
      s.journal = n;
      s.ready = s.ready.then(s.rerun!);
    }
  }
  try {
    await s.ready;
  } catch (err) {
    // Don't cache a failed start-up (e.g. migration error) — retry on the next request.
    if (g.__sagelyDb === s) g.__sagelyDb = undefined;
    throw err;
  }
  return s.db;
}

/** db.execute() returns an array (postgres-js) or { rows } (PGlite) — normalise. */
export function rowsOf<T = Record<string, unknown>>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  return ((res as { rows?: T[] })?.rows ?? []) as T[];
}

export { schema };
