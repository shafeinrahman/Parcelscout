import { NextResponse } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import type { AuthUser } from "@/types/parcel";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const sessionUser = await getSessionUserFromCookies();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pool = getPool();
  const result = await pool.query<AuthUser>(
    `SELECT id, email, full_name
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [sessionUser.id]
  );

  const user = result.rows[0];
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ user }, { status: 200 });
}
