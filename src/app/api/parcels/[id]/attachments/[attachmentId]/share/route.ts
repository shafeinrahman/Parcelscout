import { NextResponse, type NextRequest } from "next/server";
import {
  getSessionUserFromCookies,
  signAttachmentShareToken,
} from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidUuid } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(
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
  const result = await pool.query<{ id: string }>(
    `SELECT id
     FROM parcel_attachments
     WHERE id = $1 AND parcel_id = $2
     LIMIT 1`,
    [attachmentId, id]
  );

  if (!result.rows[0]) {
    return NextResponse.json(
      { error: "Attachment not found." },
      { status: 404 }
    );
  }

  const token = await signAttachmentShareToken(id, attachmentId);
  const sharePath = `/api/shared/attachments/${attachmentId}?token=${encodeURIComponent(token)}`;

  return NextResponse.json(
    { sharePath, expiresInDays: 7 },
    { status: 200 }
  );
}
