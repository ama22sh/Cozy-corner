CREATE TABLE "google_logins" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"google_sub" text NOT NULL,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "google_logins_google_sub_unique" UNIQUE("google_sub")
);
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "age_confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "google_logins" ADD CONSTRAINT "google_logins_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;