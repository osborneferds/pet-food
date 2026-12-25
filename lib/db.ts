import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV === "production") {
  console.warn("DATABASE_URL is not configured. Database-backed routes will return a service error.");
}

declare global {
  // eslint-disable-next-line no-var
  var postgresPool: Pool | undefined;
}

export const pool = globalThis.postgresPool ?? new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
  ssl: connectionString ? { rejectUnauthorized: false } : undefined
});

if (process.env.NODE_ENV !== "production") globalThis.postgresPool = pool;

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(text: string, values: unknown[] = []) {
  return pool.query<T>(text, values);
}
