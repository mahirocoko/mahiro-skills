-- Standalone teaching example. Run only in a disposable PostgreSQL database.
-- It demonstrates durable intent, not a dispatcher or provider acknowledgement.
CREATE TABLE catalog_announcements (
    id bigint PRIMARY KEY,
    state text NOT NULL CHECK (state IN ('draft', 'published'))
);

CREATE TABLE catalog_delivery_intents (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    announcement_id bigint NOT NULL REFERENCES catalog_announcements (id),
    channel text NOT NULL,
    UNIQUE (announcement_id, channel)
);

CREATE FUNCTION publish_catalog_announcement(target_id bigint)
RETURNS bigint
LANGUAGE sql
AS $$
    WITH published AS (
        UPDATE catalog_announcements
        SET state = 'published'
        WHERE id = target_id AND state = 'draft'
        RETURNING id
    )
    INSERT INTO catalog_delivery_intents (announcement_id, channel)
    SELECT id, 'email' FROM published
    RETURNING id;
$$;
