ALTER TABLE "currently" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "currently" ADD CONSTRAINT "currently_source" CHECK ("currently"."source" in ('album', 'game', 'show', 'book'));