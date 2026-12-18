CREATE TABLE "prize_claims" (
	"venue_id" text NOT NULL,
	"month" text NOT NULL,
	"game" text NOT NULL,
	"rank" integer NOT NULL,
	"player_id" text NOT NULL,
	"prize" text NOT NULL,
	"claimed_at" timestamp with time zone NOT NULL,
	"claimed_by" text,
	CONSTRAINT "prize_claims_venue_id_month_game_rank_pk" PRIMARY KEY("venue_id","month","game","rank")
);
--> statement-breakpoint
CREATE TABLE "spend_cards" (
	"player_id" text NOT NULL,
	"venue_id" text NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"completed" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"last_entry_at" timestamp with time zone NOT NULL,
	CONSTRAINT "spend_cards_player_id_venue_id_pk" PRIMARY KEY("player_id","venue_id")
);
--> statement-breakpoint
CREATE TABLE "spend_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"player_id" text NOT NULL,
	"visit_id" text,
	"table_code" text DEFAULT '' NOT NULL,
	"amount" integer NOT NULL,
	"progress_after" integer NOT NULL,
	"completed_card" boolean DEFAULT false NOT NULL,
	"reward" text DEFAULT '' NOT NULL,
	"entered_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by" text
);
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "spend_card" jsonb DEFAULT '{"on":false,"threshold":1000,"reward":"Free cookie","headStartPct":20,"maxBill":5000,"expiryDays":90}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "board" jsonb DEFAULT '{"on":false,"prize":"","winners":3}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "visits" ADD COLUMN "bill_code" text;--> statement-breakpoint
ALTER TABLE "prize_claims" ADD CONSTRAINT "prize_claims_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prize_claims" ADD CONSTRAINT "prize_claims_player_id_user_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prize_claims" ADD CONSTRAINT "prize_claims_claimed_by_user_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_cards" ADD CONSTRAINT "spend_cards_player_id_user_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_cards" ADD CONSTRAINT "spend_cards_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_entries_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_entries_player_id_user_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_entries_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_entries_entered_by_user_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_entries_voided_by_user_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spend_entries_venue_idx" ON "spend_entries" USING btree ("venue_id","created_at");--> statement-breakpoint
CREATE INDEX "spend_entries_visit_idx" ON "spend_entries" USING btree ("visit_id");