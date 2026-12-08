import bcrypt from "bcryptjs";
import { getPool } from "../src/lib/db";

interface ParsedArgs {
  email: string;
  name: string;
  password: string;
}

function parseCliArgs(argv: string[]): ParsedArgs {
  const values: Record<string, string> = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token || !token.startsWith("--")) {
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      throw new Error(`Missing value for flag --${key}`);
    }
    values[key] = next;
    i += 1;
  }

  const email = (values.email ?? "").trim().toLowerCase();
  const name = (values.name ?? "").trim();
  const password = values.password ?? "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("A valid --email address is required.");
  }
  if (!name) {
    throw new Error("A non-empty --name is required.");
  }
  if (password.length < 8) {
    throw new Error("A --password of at least 8 characters is required.");
  }

  return { email, name, password };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const passwordHash = await bcrypt.hash(args.password, 12);
  const pool = getPool();

  try {
    const result = await pool.query<{
      id: string;
      email: string;
      full_name: string;
    }>(
      `INSERT INTO users (email, full_name, role, password_hash)
       VALUES ($1, $2, 'analyst', $3)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             role = 'analyst',
             password_hash = EXCLUDED.password_hash
       RETURNING id, email, full_name`,
      [args.email, args.name, passwordHash]
    );

    const user = result.rows[0];
    if (!user) {
      throw new Error("Failed to upsert user record.");
    }

    console.log(
      `Analyst upserted successfully: id=${user.id} email=${user.email} name="${user.full_name}"`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "Unknown error";
  console.error(`Error creating user: ${message}`);
  console.error(
    'Usage: npm run create-user -- --email user@company.com --name "Full Name" --password "StrongPassword"'
  );
  process.exit(1);
});
