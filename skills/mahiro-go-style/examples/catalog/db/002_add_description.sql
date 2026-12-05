-- Additive step only: older writers can still omit description.
-- This does not backfill or require a description.
ALTER TABLE catalog_items ADD COLUMN description text;
