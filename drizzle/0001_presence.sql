ALTER TABLE "venues" ADD COLUMN "table_secret" text DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "radius_m" integer DEFAULT 150 NOT NULL;--> statement-breakpoint
ALTER TABLE "visits" ADD COLUMN "verified" boolean DEFAULT true NOT NULL;