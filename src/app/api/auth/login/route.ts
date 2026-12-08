import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { getPool } from "@/lib/db";
import type { AuthUser } from "@/types/parcel";

export const runtime = "nodejs";

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

interface DbUserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string | null;
}

const FAILURE_WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILURES_PER_IP = 15;
const failureAttempts = new Map<string, number[]>();

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.ip ?? "local";
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const recent = (failureAttempts.get(clientKey) ?? []).filter(
    (ts) => now - ts < FAILURE_WINDOW_MS
  );
  failureAttempts.set(clientKey, recent);
  return recent.length >= MAX_FAILURES_PER_IP;
}

function recordFailure(clientKey: string): void {
  const now = Date.now();
  const recent = (failureAttempts.get(clientKey) ?? []).filter(
    (ts) => now - ts < FAILURE_WINDOW_MS
  );
  recent.push(now);
  failureAttempts.set(clientKey, recent);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const clientKey = getClientKey(request);
  if (isRateLimited(clientKey)) {
    return NextResponse.json(
      { error: "Too many failed login attempts. Please wait and try again." },
      { status: 429 }
    );
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const pool = getPool();
  const result = await pool.query<DbUserRow>(
    `SELECT id, email, full_name, password_hash
     FROM users
     WHERE LOWER(email) = $1
     LIMIT 1`,
    [email]
  );

  const row = result.rows[0];
  const passwordMatches =
    row && row.password_hash
      ? await bcrypt.compare(password, row.password_hash)
      : false;

  if (!row || !passwordMatches) {
    recordFailure(clientKey);
    await sleep(250);
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  failureAttempts.delete(clientKey);

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
  };

  const token = await signSessionToken(user);
  const response = NextResponse.json({ user }, { status: 200 });
  attachSessionCookie(response, token);
  return response;
}
