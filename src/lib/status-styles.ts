import type { ParcelStatus } from "@/types/parcel";

export interface StatusStyleMeta {
  value: ParcelStatus;
  label: string;
  color: string;
  fillColor: string;
}

export const PARCEL_STATUS_META: Record<ParcelStatus, StatusStyleMeta> = {
  unreviewed: {
    value: "unreviewed",
    label: "Unreviewed",
    color: "#64748b",
    fillColor: "#64748b",
  },
  shortlisted: {
    value: "shortlisted",
    label: "Shortlisted",
    color: "#10b981",
    fillColor: "#10b981",
  },
  in_due_diligence: {
    value: "in_due_diligence",
    label: "In Due Diligence",
    color: "#f59e0b",
    fillColor: "#f59e0b",
  },
  rejected: {
    value: "rejected",
    label: "Rejected",
    color: "#ef4444",
    fillColor: "#ef4444",
  },
  acquired: {
    value: "acquired",
    label: "Acquired",
    color: "#2563eb",
    fillColor: "#2563eb",
  },
};

export function getStatusLabel(status: ParcelStatus): string {
  return PARCEL_STATUS_META[status].label;
}
