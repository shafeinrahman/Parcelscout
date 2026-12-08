import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, signSessionToken } from "@/lib/auth";
import { getPool } from "@/lib/db";
import type { AuthUser } from "@/types/parcel";

export const runtime = "nodejs";

interface RegisterBody {
  email?: unknown;
  full_name?: unknown;
  password?: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName =
    typeof body.full_name === "string" ? body.full_name.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || email.length > 255 || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (!fullName || fullName.length > 150) {
    return NextResponse.json(
      { error: "Full name is required (max 150 characters)." },
      { status: 400 }
    );
  }

  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be between 8 and 128 characters." },
      { status: 400 }
    );
  }

  const pool = getPool();
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [email]
  );

  if (existing.rows[0]) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const insertRes = await pool.query<AuthUser>(
    `INSERT INTO users (email, full_name, role, password_hash)
     VALUES ($1, $2, 'analyst', $3)
     RETURNING id, email, full_name`,
    [email, fullName, passwordHash]
  );

  const user = insertRes.rows[0];
  if (!user) {
    return NextResponse.json(
      { error: "Failed to register user." },
      { status: 500 }
    );
  }

  const token = await signSessionToken(user);
  const response = NextResponse.json({ user }, { status: 201 });
  attachSessionCookie(response, token);
  return response;
}
