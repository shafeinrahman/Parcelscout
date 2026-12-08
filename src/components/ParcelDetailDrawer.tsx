"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatBdtCurrency } from "@/lib/format";
import { PARCEL_STATUS_META } from "@/lib/status-styles";
import {
  PARCEL_STATUSES,
  type AuthUser,
  type ParcelAttachment,
  type ParcelDetail,
  type ParcelNote,
  type ParcelStatus,
} from "@/types/parcel";

interface ParcelDetailDrawerProps {
  parcelId: string | null;
  currentUser: AuthUser;
  onClose: () => void;
  onParcelUpdated: (updated: ParcelDetail) => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ParcelDetailDrawer({
  parcelId,
  currentUser,
  onClose,
  onParcelUpdated,
}: ParcelDetailDrawerProps) {
  const [detail, setDetail] = useState<ParcelDetail | null>(null);
  const [notes, setNotes] = useState<ParcelNote[]>([]);
  const [attachments, setAttachments] = useState<ParcelAttachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  // Status editing state
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Notes state
  const [noteContent, setNoteContent] = useState("");
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  // Attachment upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Close drawer on Esc
  useEffect(() => {
    if (!parcelId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [parcelId, onClose]);

  useEffect(() => {
    if (!parcelId) {
      setDetail(null);
      setNotes([]);
      setAttachments([]);
      setError(null);
      setLoading(false);
      setStatusFeedback(null);
      setStatusError(null);
      setNoteContent("");
      setNoteError(null);
      setSelectedFile(null);
      setUploadError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setStatusFeedback(null);
    setStatusError(null);
    setNoteError(null);
    setUploadError(null);

    Promise.all([
      fetch(`/api/parcels/${encodeURIComponent(parcelId)}`, {
        signal: controller.signal,
      }).then(async (res) => {
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            payload.error ?? `Failed to load parcel (${res.status})`
          );
        }
        return (await res.json()) as ParcelDetail;
      }),
      fetch(`/api/parcels/${encodeURIComponent(parcelId)}/notes`, {
        signal: controller.signal,
      }).then(async (res) => {
        if (!res.ok) {
          return { notes: [] as ParcelNote[] };
        }
        return (await res.json()) as { notes: ParcelNote[] };
      }),
      fetch(`/api/parcels/${encodeURIComponent(parcelId)}/attachments`, {
        signal: controller.signal,
      }).then(async (res) => {
        if (!res.ok) {
          return { attachments: [] as ParcelAttachment[] };
        }
        return (await res.json()) as { attachments: ParcelAttachment[] };
      }),
    ])
      .then(([parcelData, notesData, attachmentsData]) => {
        setDetail(parcelData);
        setNotes(notesData.notes);
        setAttachments(attachmentsData.attachments);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load parcel details."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [parcelId, retryCounter]);

  if (!parcelId) {
    return null;
  }

  async function handleStatusChange(nextStatus: ParcelStatus) {
    if (!detail || nextStatus === detail.status) {
      return;
    }
    setStatusSaving(true);
    setStatusError(null);
    setStatusFeedback(null);

    try {
      const res = await fetch(
        `/api/parcels/${encodeURIComponent(detail.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to update status.");
      }
      const updated = (await res.json()) as ParcelDetail;
      setDetail(updated);
      setStatusFeedback("Saved");
      onParcelUpdated(updated);
    } catch (err: unknown) {
      setStatusError(
        err instanceof Error ? err.message : "Failed to update status."
      );
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) {
      return;
    }
    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError("Please enter a note before submitting.");
      return;
    }

    setNoteSubmitting(true);
    setNoteError(null);

    try {
      const res = await fetch(
        `/api/parcels/${encodeURIComponent(detail.id)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
        }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to add note.");
      }
      const data = (await res.json()) as { note: ParcelNote };
      setNotes((prev) => [data.note, ...prev]);
      setNoteContent("");
    } catch (err: unknown) {
      setNoteError(
        err instanceof Error ? err.message : "Failed to add note."
      );
    } finally {
      setNoteSubmitting(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!detail) {
      return;
    }
    setNoteError(null);
    try {
      const res = await fetch(
        `/api/parcels/${encodeURIComponent(detail.id)}/notes/${encodeURIComponent(noteId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to delete note.");
      }
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err: unknown) {
      setNoteError(
        err instanceof Error ? err.message : "Failed to delete note."
      );
    }
  }

  async function handleUploadAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !selectedFile) {
      setUploadError("Select a file to upload.");
      return;
    }

    if (selectedFile.size > 4 * 1024 * 1024) {
      setUploadError("File exceeds maximum size of 4 MB.");
      return;
    }

    setUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch(
        `/api/parcels/${encodeURIComponent(detail.id)}/attachments`,
        {
          method: "POST",
          body: formData,
        }
      );
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error("File exceeds maximum upload size of 4 MB.");
        }
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to upload file.");
      }
      const data = (await res.json()) as { attachment: ParcelAttachment };
      setAttachments((prev) => [data.attachment, ...prev]);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload file."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(attachmentId: string) {
    if (!detail) {
      return;
    }
    setUploadError(null);
    try {
      const res = await fetch(
        `/api/parcels/${encodeURIComponent(detail.id)}/attachments/${encodeURIComponent(attachmentId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to delete attachment.");
      }
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to delete attachment."
      );
    }
  }

  const statusMeta = detail ? PARCEL_STATUS_META[detail.status] : null;

  return (
    <aside
      aria-label="Parcel detail drawer"
      className="w-[390px] bg-surface-container-lowest border-l border-outline-variant flex flex-col shrink-0 z-20"
    >
      {/* Header Bar */}
      <div className="h-12 bg-surface-container-low border-b border-outline-variant px-space-md flex items-center justify-between shrink-0">
        <div className="flex flex-col min-w-0">
          <span className="text-label-sm uppercase font-semibold text-outline">
            Selected Parcel Record
          </span>
          <span className="font-mono-data text-label-md font-semibold text-on-surface truncate">
            {loading
              ? "APN: LOADING..."
              : detail
                ? `APN: ${detail.apn}`
                : "APN: --"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close parcel details"
          title="Close (Esc)"
          className="w-7 h-7 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-high flex items-center justify-center text-on-surface rounded-DEFAULT cursor-pointer shrink-0"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="p-space-md flex flex-col gap-space-md">
          <div className="h-14 bg-surface-container-low border border-outline-variant rounded-DEFAULT animate-pulse" />
          <div className="h-48 bg-surface-container-low border border-outline-variant rounded-DEFAULT animate-pulse" />
          <div className="h-24 bg-surface-container-low border border-outline-variant rounded-DEFAULT animate-pulse" />
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-space-md flex flex-col gap-space-sm">
          <div
            role="alert"
            className="p-space-sm border border-error bg-error-container text-on-error-container rounded-DEFAULT font-mono-data text-body-sm"
          >
            {error}
          </div>
          <button
            type="button"
            onClick={() => setRetryCounter((c) => c + 1)}
            className="h-8 px-space-md border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
          >
            [ Retry ]
          </button>
        </div>
      )}

      {/* Loaded Content */}
      {!loading && !error && detail && statusMeta && (
        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* Editable Pipeline Status */}
          <div className="p-space-md border-b border-outline-variant bg-surface-container-lowest shrink-0">
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="parcel-status-select"
                  className="text-label-sm uppercase font-semibold text-outline"
                >
                  [ Pipeline Status ]
                </label>
                <span className="font-mono-data text-[10px] text-outline uppercase">
                  {statusSaving
                    ? "SAVING..."
                    : statusFeedback
                      ? statusFeedback
                      : "EDITABLE"}
                </span>
              </div>
              <div className="flex items-center gap-2 border border-outline-variant bg-surface-container-low px-space-sm h-9 rounded-DEFAULT focus-within:border-primary">
                <span
                  className="w-2.5 h-2.5 rounded-DEFAULT border border-black/15 shrink-0"
                  style={{ backgroundColor: statusMeta.color }}
                  aria-hidden="true"
                />
                <select
                  id="parcel-status-select"
                  value={detail.status}
                  disabled={statusSaving}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as ParcelStatus)
                  }
                  className="flex-1 bg-transparent font-mono-data text-mono-data font-semibold text-on-surface focus:outline-none cursor-pointer disabled:opacity-60"
                >
                  {PARCEL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PARCEL_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
              {statusError && (
                <span className="font-mono-data text-[11px] text-error">
                  {statusError}
                </span>
              )}
            </div>
          </div>

          {/* Core Land Attributes Matrix */}
          <div className="p-space-md border-b border-outline-variant flex flex-col gap-2 shrink-0">
            <span className="text-label-sm uppercase font-semibold text-outline">
              [ Core Land Attributes ]
            </span>
            <div className="grid grid-cols-2 text-mono-data text-label-sm border border-outline-variant bg-surface-container-low p-space-sm gap-y-2 gap-x-2 rounded-DEFAULT">
              <div className="text-outline">District / Region:</div>
              <div className="text-right font-semibold text-on-surface truncate">
                {detail.county}, {detail.state}
              </div>

              <div className="text-outline">Gross Acreage:</div>
              <div className="text-right font-semibold text-on-surface">
                {detail.acreage.toFixed(2)} AC
              </div>

              <div className="text-outline">Assessed Owner:</div>
              <div
                className="text-right truncate font-semibold text-on-surface"
                title={detail.owner_name ?? undefined}
              >
                {detail.owner_name ?? "—"}
              </div>

              <div className="text-outline">Zoning Code:</div>
              <div className="text-right font-semibold text-on-surface truncate">
                {detail.zoning_code ?? "—"}
              </div>

              <div className="text-outline">Assessed Value (BDT):</div>
              <div className="text-right font-semibold text-on-surface">
                {detail.assessed_value !== null
                  ? formatBdtCurrency(detail.assessed_value)
                  : "—"}
              </div>

              <div className="text-outline">Nearest Substation:</div>
              <div className="text-right font-semibold text-on-surface">
                {detail.nearest_substation_km !== null
                  ? `${detail.nearest_substation_km.toFixed(2)} km`
                  : "—"}
              </div>

              <div className="text-outline">Nearest Trans. Line:</div>
              <div className="text-right font-semibold text-on-surface">
                {detail.nearest_line_km !== null
                  ? `${detail.nearest_line_km.toFixed(2)} km`
                  : "—"}
              </div>
            </div>
          </div>

          {/* Team Notes */}
          <div className="p-space-md border-b border-outline-variant flex flex-col gap-space-sm shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase font-semibold text-outline">
                [ Team Notes ]
              </span>
              <span className="font-mono-data text-[10px] text-outline">
                {notes.length} {notes.length === 1 ? "NOTE" : "NOTES"}
              </span>
            </div>

            <form onSubmit={handleAddNote} className="flex flex-col gap-1.5">
              <textarea
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                disabled={noteSubmitting}
                placeholder="Add due-diligence or site review note..."
                className="w-full p-space-xs border border-outline-variant bg-surface-container-lowest text-body-sm text-on-surface rounded-DEFAULT focus:outline-none focus:border-primary placeholder:text-outline resize-y"
              />
              {noteError && (
                <span className="font-mono-data text-[11px] text-error">
                  {noteError}
                </span>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={noteSubmitting || !noteContent.trim()}
                  className="h-7 px-space-sm bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer disabled:cursor-not-allowed"
                >
                  {noteSubmitting ? "[ Saving... ]" : "[ Add Note ]"}
                </button>
              </div>
            </form>

            {notes.length === 0 ? (
              <div className="p-space-sm border border-dashed border-outline-variant rounded-DEFAULT font-mono-data text-[11px] text-outline text-center">
                No team notes yet for this parcel.
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
                {notes.map((note) => {
                  const canDelete = note.author_id === currentUser.id;
                  return (
                    <div
                      key={note.id}
                      className="p-space-sm border border-outline-variant bg-surface-container-low rounded-DEFAULT flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-data text-[11px] font-semibold text-on-surface truncate">
                          {note.author_name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-data text-[10px] text-outline">
                            {formatDateTime(note.created_at)}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(note.id)}
                              className="font-mono-data text-[10px] text-error hover:underline cursor-pointer"
                            >
                              [Del]
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-body-sm text-on-surface whitespace-pre-wrap break-words">
                        {note.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* File Attachments */}
          <div className="p-space-md border-b border-outline-variant flex flex-col gap-space-sm shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase font-semibold text-outline">
                [ Attachments ]
              </span>
              <span className="font-mono-data text-[10px] text-outline">
                {attachments.length} {attachments.length === 1 ? "FILE" : "FILES"}
              </span>
            </div>

            <form
              onSubmit={handleUploadAttachment}
              className="flex flex-col gap-1.5 p-space-xs border border-outline-variant bg-surface-container-low rounded-DEFAULT"
            >
              <input
                ref={fileInputRef}
                type="file"
                disabled={uploading}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setUploadError(null);
                }}
                aria-label="Choose attachment file"
                className="text-label-sm font-mono-data text-on-surface file:mr-2 file:py-1 file:px-2 file:border file:border-outline-variant file:rounded-DEFAULT file:bg-surface-container-lowest file:text-on-surface file:font-mono-data file:text-[11px] file:cursor-pointer"
              />
              {uploadError && (
                <span className="font-mono-data text-[11px] text-error">
                  {uploadError}
                </span>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-data text-[10px] text-outline">
                  Max 4 MB · Shared with team
                </span>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="h-7 px-space-sm bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer disabled:cursor-not-allowed"
                >
                  {uploading ? "[ Uploading... ]" : "[ Upload File ]"}
                </button>
              </div>
            </form>

            {attachments.length === 0 ? (
              <div className="p-space-sm border border-dashed border-outline-variant rounded-DEFAULT font-mono-data text-[11px] text-outline text-center">
                No files attached yet.
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
                {attachments.map((att) => {
                  const canDelete = att.uploaded_by === currentUser.id;
                  return (
                    <div
                      key={att.id}
                      className="p-space-xs border border-outline-variant bg-surface-container-low rounded-DEFAULT flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex flex-col">
                        <a
                          href={att.file_url}
                          download={att.file_name}
                          className="font-mono-data text-label-sm font-semibold text-primary hover:underline truncate"
                          title={att.file_name}
                        >
                          {att.file_name}
                        </a>
                        <span className="font-mono-data text-[10px] text-outline truncate">
                          {att.uploaded_by_name} · {formatDateTime(att.uploaded_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={att.file_url}
                          download={att.file_name}
                          className="px-1.5 py-0.5 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-high font-mono-data text-[10px] uppercase text-on-surface rounded-DEFAULT"
                        >
                          DL
                        </a>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(att.id)}
                            className="px-1.5 py-0.5 border border-outline-variant bg-surface-container-lowest hover:bg-error-container font-mono-data text-[10px] uppercase text-error rounded-DEFAULT cursor-pointer"
                          >
                            Del
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Spatial & Record Provenance */}
          <div className="p-space-md flex flex-col gap-2 shrink-0">
            <span className="text-label-sm uppercase font-semibold text-outline">
              [ Record Metadata ]
            </span>
            <div className="grid grid-cols-2 text-mono-data text-label-sm border border-outline-variant bg-surface-container-low p-space-sm gap-y-2 gap-x-2 rounded-DEFAULT">
              <div className="text-outline">Centroid:</div>
              <div className="text-right text-on-surface">
                {detail.centroid.lat.toFixed(4)}°, {detail.centroid.lng.toFixed(4)}°
              </div>

              <div className="text-outline">Data Source:</div>
              <div className="text-right text-on-surface uppercase">
                {detail.data_source ?? "—"}
              </div>

              <div className="text-outline">Last Updated:</div>
              <div className="text-right text-on-surface">
                {formatDate(detail.updated_at)}
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
