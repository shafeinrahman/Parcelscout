import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { isValidUuid } from "@/lib/validation";

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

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

export async function readAttachmentResponse(
  parcelId: string,
  attachmentId: string,
  fileName: string,
  fileType: string | null
): Promise<NextResponse> {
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
