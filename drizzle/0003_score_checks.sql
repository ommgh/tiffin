CREATE TABLE "run_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"player_id" text NOT NULL,
	"game" text NOT NULL,
	"seed" bigint NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "checked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "check_note" text;--> statement-breakpoint
ALTER TABLE "run_tickets" ADD CONSTRAINT "run_tickets_player_id_user_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "run_tickets_player_idx" ON "run_tickets" USING btree ("player_id","issued_at");