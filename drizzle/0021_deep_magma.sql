CREATE TABLE "spotify_items" (
	"uri" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"artists" text[] NOT NULL,
	"album_name" text,
	"release_year" integer NOT NULL,
	"cover_url" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
