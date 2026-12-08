import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { Pool } from "pg";
import { isValidUuid } from "@/lib/validation";

export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB (within Vercel 4.5 MB request body limit)

declare global {
  // eslint-disable-next-line no-var
  var __parcelScoutAttachmentSchemaReady: Promise<void> | undefined;
}

/**
 * Ensures `parcel_attachments.file_data` exists even if migration 003
 * has not yet been applied manually against an existing Neon/Postgres DB.
 */
export async function ensureAttachmentDataColumn(pool: Pool): Promise<void> {
  if (!globalThis.__parcelScoutAttachmentSchemaReady) {
    globalThis.__parcelScoutAttachmentSchemaReady = pool
      .query(
        `ALTER TABLE parcel_attachments
         ADD COLUMN IF NOT EXISTS file_data BYTEA`
      )
      .then(() => undefined)
      .catch((err) => {
        globalThis.__parcelScoutAttachmentSchemaReady = undefined;
        throw err;
      });
  }
  await globalThis.__parcelScoutAttachmentSchemaReady;
}

const MIME_SHORT_MAP: Record<string, string> = {
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "application/docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "application/xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "application/pptx",
  "application/vnd.google-earth.kml+xml": "application/vnd.kml+xml",
  "application/vnd.google-earth.kmz": "application/vnd.kmz",
};

export function getUploadBaseDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), "uploads");
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || "attachment").trim();
  const cleaned = base.replace(/[^\w.\- ()]/g, "_").slice(0, 200);
  return cleaned || "attachment";
}

export function getSafeExtension(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (/^\.[a-z0-9]{1,10}$/.test(ext)) {
    return ext;
  }
  return "";
}

export function getAttachmentDiskPath(
  parcelId: string,
  attachmentId: string,
  fileName: string
): string {
  if (!isValidUuid(parcelId) || !isValidUuid(attachmentId)) {
    throw new Error("Invalid identifier for attachment storage path.");
  }
  const baseDir = getUploadBaseDir();
  const ext = getSafeExtension(fileName);
  return path.join(baseDir, parcelId, `${attachmentId}${ext}`);
}

export function normalizeFileType(mimeType: string, fileName: string): string {
  const trimmed = mimeType.trim().toLowerCase();
  if (trimmed && trimmed in MIME_SHORT_MAP) {
    return MIME_SHORT_MAP[trimmed]!;
  }
  if (trimmed && trimmed.length <= 50) {
    return trimmed;
  }
  const ext = getSafeExtension(fileName).replace(".", "").toUpperCase();
  if (ext) {
    return ext.slice(0, 50);
  }
  return "application/octet-stream";
}

export function buildAttachmentDownloadResponse(
  fileBuffer: Buffer,
  fileName: string,
  fileType: string | null
): NextResponse {
  const contentType =
    fileType && fileType.includes("/") ? fileType : "application/octet-stream";

  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileBuffer.byteLength),
      "Content-Disposition": `attachment; filename="${fileName.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function readAttachmentResponse(
  parcelId: string,
  attachmentId: string,
  fileName: string,
  fileType: string | null,
  fileData?: Buffer | null
): Promise<NextResponse> {
  if (fileData) {
    return buildAttachmentDownloadResponse(fileData, fileName, fileType);
  }

  // Fallback for legacy local-disk attachments
  const diskPath = getAttachmentDiskPath(parcelId, attachmentId, fileName);
  let fileBuffer: Buffer;
  try {
    fileBuffer = await readFile(diskPath);
  } catch {
    return NextResponse.json(
      { error: "Attachment file is missing from storage." },
      { status: 404 }
    );
  }

  return buildAttachmentDownloadResponse(fileBuffer, fileName, fileType);
}
