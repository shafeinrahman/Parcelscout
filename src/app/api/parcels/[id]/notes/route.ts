import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidUuid } from "@/lib/validation";
import type { ParcelNote } from "@/types/parcel";

export const runtime = "nodejs";

interface NoteRow {
  id: string;
  parcel_id: string;
  author_id: string | null;
  author_name: string | null;
  author_email: string | null;
  content: string;
  created_at: Date;
}

function mapNoteRow(row: NoteRow): ParcelNote {
  return {
    id: row.id,
    parcel_id: row.parcel_id,
    author_id: row.author_id,
    author_name: row.author_name ?? "Team Member",
    author_email: row.author_email,
    content: row.content,
    created_at: row.created_at.toISOString(),
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid parcel ID." }, { status: 400 });
  }

  const pool = getPool();
  const result = await pool.query<NoteRow>(
    `SELECT
       n.id,
       n.parcel_id,
       n.author_id,
       u.full_name AS author_name,
       u.email AS author_email,
       n.content,
       n.created_at
     FROM parcel_notes n
     LEFT JOIN users u ON u.id = n.author_id
     WHERE n.parcel_id = $1
     ORDER BY n.created_at DESC`,
    [id]
  );

  return NextResponse.json(
    { notes: result.rows.map(mapNoteRow) },
    { status: 200 }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid parcel ID." }, { status: 400 });
  }

  let body: { content?: unknown };
  try {
    body = (await request.json()) as { content?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const content =
    typeof body.content === "string" ? body.content.trim() : "";
  if (!content) {
    return NextResponse.json(
      { error: "Note content cannot be empty." },
      { status: 400 }
    );
  }
  if (content.length > 4000) {
    return NextResponse.json(
      { error: "Note content cannot exceed 4,000 characters." },
      { status: 400 }
    );
  }

  const pool = getPool();
  const parcelCheck = await pool.query<{ id: string }>(
    `SELECT id FROM parcels WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (!parcelCheck.rows[0]) {
    return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
  }

  const insertRes = await pool.query<NoteRow>(
    `WITH inserted AS (
       INSERT INTO parcel_notes (parcel_id, author_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, parcel_id, author_id, content, created_at
     )
     SELECT
       i.id,
       i.parcel_id,
       i.author_id,
       u.full_name AS author_name,
       u.email AS author_email,
       i.content,
       i.created_at
     FROM inserted i
     LEFT JOIN users u ON u.id = i.author_id`,
    [id, user.id, content]
  );

  const created = insertRes.rows[0];
  if (!created) {
    return NextResponse.json(
      { error: "Failed to create note." },
      { status: 500 }
    );
  }

  return NextResponse.json({ note: mapNoteRow(created) }, { status: 201 });
}
