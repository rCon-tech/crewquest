CREATE TYPE "public"."check_status" AS ENUM('pending', 'passed', 'flagged', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."consent_status" AS ENUM('pending', 'approved', 'declined', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."flag_status" AS ENUM('open', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."game_status" AS ENUM('draft', 'awaiting_consent', 'checking', 'generating', 'in_review', 'ready', 'rejected', 'failed', 'hidden');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('running', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."tone" AS ENUM('gentle', 'cheeky', 'roast');--> statement-breakpoint
CREATE TABLE "context_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" text NOT NULL,
	"kind" text NOT NULL,
	"body" text,
	"storage_key" text,
	"check" "check_status" DEFAULT 'pending' NOT NULL,
	"check_result" jsonb,
	"delete_after" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "friends" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" text NOT NULL,
	"display_name" text NOT NULL,
	"profile" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"off_limits" text[] DEFAULT '{}'::text[] NOT NULL,
	"drawn_only" boolean DEFAULT false NOT NULL,
	"consent_status" "consent_status" DEFAULT 'pending' NOT NULL,
	"consent_token_hash" text NOT NULL,
	"consented_at" timestamp with time zone,
	"adult_declared" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" text PRIMARY KEY NOT NULL,
	"organiser_id" uuid NOT NULL,
	"title" text NOT NULL,
	"group_name" text NOT NULL,
	"tone" "tone" DEFAULT 'cheeky' NOT NULL,
	"status" "game_status" DEFAULT 'draft' NOT NULL,
	"passcode_hash" text,
	"pack" jsonb,
	"pack_version" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"last_played_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" text NOT NULL,
	"run_id" text NOT NULL,
	"step" text NOT NULL,
	"status" "run_status" DEFAULT 'running' NOT NULL,
	"model" text,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"cache_read_tokens" integer DEFAULT 0 NOT NULL,
	"cost_usd" numeric(10, 4) DEFAULT '0' NOT NULL,
	"output" jsonb,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "organisers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"email" text NOT NULL,
	"adult_confirmed_at" timestamp with time zone,
	"is_reviewer" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organisers_clerk_user_id_unique" UNIQUE("clerk_user_id")
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"friend_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"check" "check_status" DEFAULT 'pending' NOT NULL,
	"check_result" jsonb,
	"delete_after" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" text NOT NULL,
	"subject" text NOT NULL,
	"subject_id" text,
	"reason" text NOT NULL,
	"detail" jsonb,
	"status" "flag_status" DEFAULT 'open' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "context_docs" ADD CONSTRAINT "context_docs_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friends" ADD CONSTRAINT "friends_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_organiser_id_organisers_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."organisers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_steps" ADD CONSTRAINT "generation_steps_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_friend_id_friends_id_fk" FOREIGN KEY ("friend_id") REFERENCES "public"."friends"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_decided_by_organisers_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."organisers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "friends_game_idx" ON "friends" USING btree ("game_id");--> statement-breakpoint
CREATE UNIQUE INDEX "friends_consent_token_idx" ON "friends" USING btree ("consent_token_hash");--> statement-breakpoint
CREATE INDEX "games_organiser_idx" ON "games" USING btree ("organiser_id");--> statement-breakpoint
CREATE INDEX "generation_steps_game_idx" ON "generation_steps" USING btree ("game_id","run_id");--> statement-breakpoint
CREATE INDEX "photos_friend_idx" ON "photos" USING btree ("friend_id");--> statement-breakpoint
CREATE INDEX "review_flags_open_idx" ON "review_flags" USING btree ("status","created_at");