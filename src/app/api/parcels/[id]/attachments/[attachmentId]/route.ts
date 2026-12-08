import { unlink } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  ensureAttachmentDataColumn,
  getAttachmentDiskPath,
  readAttachmentResponse,
} from "@/lib/uploads";
import { isValidUuid } from "@/lib/validation";

export const runtime = "nodejs";

interface AttachmentMetaRow {
  id: string;
  parcel_id: string;
  uploaded_by: string | null;
  file_name: string;
  file_type: string | null;
  file_data: Buffer | null;
}

export async function GET(
  _request: NextRequest,
  context: { params: { id: string; attachmentId: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, attachmentId } = context.params;
  if (!isValidUuid(id) || !isValidUuid(attachmentId)) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const pool = getPool();
  await ensureAttachmentDataColumn(pool);
  const result = await pool.query<AttachmentMetaRow>(
    `SELECT id, parcel_id, uploaded_by, file_name, file_type, file_data
     FROM parcel_attachments
     WHERE id = $1 AND parcel_id = $2
     LIMIT 1`,
    [attachmentId, id]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json(
      { error: "Attachment not found." },
      { status: 404 }
    );
  }

  return readAttachmentResponse(
    id,
    attachmentId,
    row.file_name,
    row.file_type,
    row.file_data
  );
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string; attachmentId: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, attachmentId } = context.params;
  if (!isValidUuid(id) || !isValidUuid(attachmentId)) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const pool = getPool();
  const existing = await pool.query<Omit<AttachmentMetaRow, "file_data">>(
    `SELECT id, parcel_id, uploaded_by, file_name, file_type
     FROM parcel_attachments
     WHERE id = $1 AND parcel_id = $2
     LIMIT 1`,
    [attachmentId, id]
  );

  const row = existing.rows[0];
  if (!row) {
    return NextResponse.json(
      { error: "Attachment not found." },
      { status: 404 }
    );
  }

  if (row.uploaded_by !== user.id) {
    return NextResponse.json(
      { error: "You can only delete your own attachments." },
      { status: 403 }
    );
  }

  await pool.query(
    `DELETE FROM parcel_attachments WHERE id = $1 AND parcel_id = $2`,
    [attachmentId, id]
  );

  // Best-effort cleanup if a legacy local-disk file exists
  const diskPath = getAttachmentDiskPath(id, attachmentId, row.file_name);
  await unlink(diskPath).catch(() => {});

  return NextResponse.json({ deleted: true }, { status: 200 });
}
