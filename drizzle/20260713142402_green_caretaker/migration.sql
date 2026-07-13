CREATE TABLE "rooms" (
	"room_id" uuid PRIMARY KEY,
	"data" jsonb NOT NULL,
	"revision" bigint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_data_object" CHECK (jsonb_typeof("data") = 'object'),
	CONSTRAINT "rooms_revision_positive" CHECK ("revision" >= 1)
);

-- The application connects with the server-side database owner. Supabase API
-- roles must not gain direct access to room documents.
ALTER TABLE "rooms" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "rooms" FROM PUBLIC;
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
		EXECUTE 'REVOKE ALL ON TABLE "rooms" FROM anon';
	END IF;

	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
		EXECUTE 'REVOKE ALL ON TABLE "rooms" FROM authenticated';
	END IF;
END
$$;
