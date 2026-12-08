import { Pool, PoolConfig } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __parcelScoutPgPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const connectionString =
    process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL (or POSTGRES_URL) environment variable is required"
    );
  }

  const sslDisabled =
    process.env.DATABASE_SSL === "false" ||
    connectionString.includes("sslmode=disable");

  const requiresSsl =
    !sslDisabled &&
    (process.env.DATABASE_SSL === "true" ||
      connectionString.includes("sslmode=require") ||
      connectionString.includes("sslmode=verify-ca") ||
      connectionString.includes("sslmode=verify-full") ||
      connectionString.includes(".neon.tech") ||
      connectionString.includes(".supabase.co"));

  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  return {
    connectionString,
    max: isServerless ? 3 : 5,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: isServerless,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  };
}

export function getPool(): Pool {
  if (!globalThis.__parcelScoutPgPool) {
    globalThis.__parcelScoutPgPool = new Pool(buildPoolConfig());
  }
  return globalThis.__parcelScoutPgPool;
}
