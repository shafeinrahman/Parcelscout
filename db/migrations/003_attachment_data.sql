-- Migration 003: Store attachment file bytes in PostgreSQL so uploads work
-- reliably on stateless serverless platforms (Vercel + Neon) without local disk.

ALTER TABLE parcel_attachments
    ADD COLUMN IF NOT EXISTS file_data BYTEA;
