import { NextResponse, type NextRequest } from "next/server";
import { verifyAttachmentShareToken } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  ensureAttachmentDataColumn,
  readAttachmentResponse,
} from "@/lib/uploads";
import { isValidUuid } from "@/lib/validation";

export const runtime = "nodejs";

interface SharedAttachmentRow {
  id: string;
  parcel_id: string;
  file_name: string;
  file_type: string | null;
  file_data: Buffer | null;
}

export async function GET(
  request: NextRequest,
  context: { params: { attachmentId: string } }
): Promise<NextResponse> {
  const { attachmentId } = context.params;
  if (!isValidUuid(attachmentId)) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json(
      { error: "Share token is required." },
      { status: 401 }
    );
  }

  const verified = await verifyAttachmentShareToken(token);
  if (!verified || verified.attachmentId !== attachmentId) {
    return NextResponse.json(
      { error: "Invalid or expired share link." },
      { status: 401 }
    );
  }

  const pool = getPool();
  await ensureAttachmentDataColumn(pool);
  const result = await pool.query<SharedAttachmentRow>(
    `SELECT id, parcel_id, file_name, file_type, file_data
     FROM parcel_attachments
     WHERE id = $1 AND parcel_id = $2
     LIMIT 1`,
    [attachmentId, verified.parcelId]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json(
      { error: "Attachment not found." },
      { status: 404 }
    );
  }

  return readAttachmentResponse(
    row.parcel_id,
    row.id,
    row.file_name,
    row.file_type,
    row.file_data
  );
}
