import fs from "node:fs";
import path from "node:path";
import { Pool, type QueryResultRow } from "pg";

export interface DbQueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<DbQueryResult<T>>;
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

const globalForDb = globalThis as unknown as {
  __hmPgPool?: Pool;
  __hmPglitePromise?: Promise<DbClient>;
  __hmMigrationPromise?: Promise<void>;
};

function isProductionRuntime(): boolean {
  return process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
}

export function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.DATABASE_URL_POOLED?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    undefined
  );
}

function getPool(): Pool {
  if (globalForDb.__hmPgPool) return globalForDb.__hmPgPool;
  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    throw new DatabaseConfigError(
      "DATABASE_URL is not configured. Configure a hosted PostgreSQL database (Neon, Supabase, or Vercel Postgres)."
    );
  }
  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");
  globalForDb.__hmPgPool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  return globalForDb.__hmPgPool;
}

async function getPgliteClient(): Promise<DbClient> {
  if (globalForDb.__hmPglitePromise) return globalForDb.__hmPglitePromise;
  globalForDb.__hmPglitePromise = (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const dataDir =
      process.env.NODE_ENV === "test"
        ? "memory://"
        : path.join(process.cwd(), ".local-db");
    const db = new PGlite(dataDir);
    await db.waitReady;
    return {
      async query<T extends QueryResultRow = QueryResultRow>(
        text: string,
        params: unknown[] = []
      ): Promise<DbQueryResult<T>> {
        const res = await db.query<T>(text, params);
        return {
          rows: res.rows,
          rowCount: res.affectedRows ?? res.rows.length,
        };
      },
    };
  })();
  return globalForDb.__hmPglitePromise;
}

export async function getRawDb(): Promise<DbClient> {
  const hasDatabaseUrl = Boolean(getDatabaseUrl());
  if (isProductionRuntime()) {
    if (!hasDatabaseUrl) {
      throw new DatabaseConfigError(
        "DATABASE_URL is required in production. Ephemeral local databases are disabled."
      );
    }
    const pool = getPool();
    return {
      async query<T extends QueryResultRow = QueryResultRow>(
        text: string,
        params?: unknown[]
      ) {
        const res = await pool.query<T>(text, params);
        return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
      },
    };
  }

  if (hasDatabaseUrl && process.env.LOCAL_DB_DRIVER !== "pglite") {
    const pool = getPool();
    return {
      async query<T extends QueryResultRow = QueryResultRow>(
        text: string,
        params?: unknown[]
      ) {
        const res = await pool.query<T>(text, params);
        return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
      },
    };
  }

  if (
    process.env.NODE_ENV === "test" ||
    process.env.LOCAL_DB_DRIVER === "pglite"
  ) {
    return getPgliteClient();
  }

  throw new DatabaseConfigError(
    "No database configured. Set DATABASE_URL to your PostgreSQL connection string, or set LOCAL_DB_DRIVER=pglite for local development."
  );
}

export async function runMigrations(client?: DbClient): Promise<string[]> {
  const db = client ?? (await getRawDb());
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationsDir = path.join(process.cwd(), "db", "migrations");
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const appliedRes = await db.query<{ filename: string }>(
    "SELECT filename FROM schema_migrations"
  );
  const applied = new Set(appliedRes.rows.map((r) => r.filename));
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const statements = splitSqlStatements(sql);
    for (const stmt of statements) {
      await db.query(stmt);
    }
    await db.query(
      "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
      [file]
    );
    newlyApplied.push(file);
  }

  return newlyApplied;
}

function splitSqlStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.split("\n").every((line) => line.trim().startsWith("--") || line.trim() === ""));
}

export async function getDb(): Promise<DbClient> {
  const db = await getRawDb();
  if (!globalForDb.__hmMigrationPromise) {
    globalForDb.__hmMigrationPromise = runMigrations(db)
      .then(() => undefined)
      .catch((err) => {
        globalForDb.__hmMigrationPromise = undefined;
        throw err;
      });
  }
  await globalForDb.__hmMigrationPromise;
  return db;
}

export function resetDbStateForTests(): void {
  globalForDb.__hmPglitePromise = undefined;
  globalForDb.__hmMigrationPromise = undefined;
}
