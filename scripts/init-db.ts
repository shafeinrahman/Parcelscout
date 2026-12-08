import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPool } from "../src/lib/db";

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const pool = getPool();

  try {
    const schemaCheck = await pool.query<{ tbl: string | null }>(
      `SELECT to_regclass('public.parcels')::text AS tbl`
    );

    if (!schemaCheck.rows[0]?.tbl) {
      console.log("Applying project.sql (base PostGIS schema)...");
      const baseSql = await readFile(path.join(rootDir, "project.sql"), "utf8");
      await pool.query(baseSql);
    } else {
      console.log("Base schema already exists; skipping project.sql.");
    }

    const migrations = [
      "db/migrations/002_auth_and_seed.sql",
      "db/migrations/003_attachment_data.sql",
    ];

    for (const relPath of migrations) {
      console.log(`Applying ${relPath}...`);
      const sql = await readFile(path.join(rootDir, relPath), "utf8");
      await pool.query(sql);
    }

    const countRes = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM parcels`
    );
    console.log(
      `Database initialization complete. Total parcels: ${countRes.rows[0]?.count ?? "0"}`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Database initialization failed: ${message}`);
  process.exit(1);
});
