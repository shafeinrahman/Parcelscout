import { Pool, PoolConfig } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __parcelScoutPgPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  const requiresSsl =
    connectionString.includes("sslmode=require") ||
    process.env.DATABASE_SSL === "true";

  return {
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  };
}

export function getPool(): Pool {
  if (!globalThis.__parcelScoutPgPool) {
    globalThis.__parcelScoutPgPool = new Pool(buildPoolConfig());
  }
  return globalThis.__parcelScoutPgPool;
}
