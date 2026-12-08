import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidUuid } from "@/lib/validation";

export const runtime = "nodejs";

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string; noteId: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, noteId } = context.params;
  if (!isValidUuid(id) || !isValidUuid(noteId)) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const pool = getPool();
  const existing = await pool.query<{ id: string; author_id: string | null }>(
    `SELECT id, author_id
     FROM parcel_notes
     WHERE id = $1 AND parcel_id = $2
     LIMIT 1`,
    [noteId, id]
  );

  const note = existing.rows[0];
  if (!note) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  if (note.author_id !== user.id) {
    return NextResponse.json(
      { error: "You can only delete your own notes." },
      { status: 403 }
    );
  }

  await pool.query(
    `DELETE FROM parcel_notes WHERE id = $1 AND parcel_id = $2`,
    [noteId, id]
  );

  return NextResponse.json({ deleted: true }, { status: 200 });
}
