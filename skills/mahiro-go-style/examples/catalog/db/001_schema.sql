-- Illustrative PostgreSQL baseline for the catalog guide.
-- The Go fixture does not run or depend on these migrations.
CREATE TABLE catalog_items (
    sku text PRIMARY KEY CHECK (sku ~ '^[a-z0-9-]{1,32}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80)
);
