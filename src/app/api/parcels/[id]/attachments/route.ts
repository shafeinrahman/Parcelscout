import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  getAttachmentDiskPath,
  MAX_ATTACHMENT_BYTES,
  normalizeFileType,
  sanitizeFilename,
} from "@/lib/uploads";
import { isValidUuid } from "@/lib/validation";
import type { ParcelAttachment } from "@/types/parcel";

export const runtime = "nodejs";

interface AttachmentRow {
  id: string;
  parcel_id: string;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  file_name: string;
  file_url: string;
  file_type: string | null;
  uploaded_at: Date;
}

function mapAttachmentRow(row: AttachmentRow): ParcelAttachment {
  return {
    id: row.id,
    parcel_id: row.parcel_id,
    uploaded_by: row.uploaded_by,
    uploaded_by_name: row.uploaded_by_name ?? "Team Member",
    file_name: row.file_name,
    file_url: row.file_url,
    file_type: row.file_type,
    uploaded_at: row.uploaded_at.toISOString(),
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
  const result = await pool.query<AttachmentRow>(
    `SELECT
       a.id,
       a.parcel_id,
       a.uploaded_by,
       u.full_name AS uploaded_by_name,
       a.file_name,
       a.file_url,
       a.file_type,
       a.uploaded_at
     FROM parcel_attachments a
     LEFT JOIN users u ON u.id = a.uploaded_by
     WHERE a.parcel_id = $1
     ORDER BY a.uploaded_at DESC`,
    [id]
  );

  return NextResponse.json(
    { attachments: result.rows.map(mapAttachmentRow) },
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "A file field is required." },
      { status: 400 }
    );
  }

  if (fileEntry.size <= 0) {
    return NextResponse.json(
      { error: "Uploaded file cannot be empty." },
      { status: 400 }
    );
  }
  if (fileEntry.size > MAX_ATTACHMENT_BYTES) {
    return NextResponse.json(
      { error: "File exceeds maximum size of 10 MB." },
      { status: 413 }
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

  const attachmentId = randomUUID();
  const safeName = sanitizeFilename(fileEntry.name);
  const fileType = normalizeFileType(fileEntry.type, safeName);
  const fileUrl = `/api/parcels/${id}/attachments/${attachmentId}`;
  const diskPath = getAttachmentDiskPath(id, attachmentId, safeName);

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  await mkdir(path.dirname(diskPath), { recursive: true });
  await writeFile(diskPath, buffer);

  try {
    const insertRes = await pool.query<AttachmentRow>(
      `WITH inserted AS (
         INSERT INTO parcel_attachments (id, parcel_id, uploaded_by, file_name, file_url, file_type)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, parcel_id, uploaded_by, file_name, file_url, file_type, uploaded_at
       )
       SELECT
         i.id,
         i.parcel_id,
         i.uploaded_by,
         u.full_name AS uploaded_by_name,
         i.file_name,
         i.file_url,
         i.file_type,
         i.uploaded_at
       FROM inserted i
       LEFT JOIN users u ON u.id = i.uploaded_by`,
      [attachmentId, id, user.id, safeName, fileUrl, fileType]
    );

    const created = insertRes.rows[0];
    if (!created) {
      await unlink(diskPath).catch(() => {});
      return NextResponse.json(
        { error: "Failed to save attachment metadata." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { attachment: mapAttachmentRow(created) },
      { status: 201 }
    );
  } catch (err) {
    await unlink(diskPath).catch(() => {});
    throw err;
  }
}
