CREATE TABLE "invite_guests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"link_id" text NOT NULL,
	"email" text NOT NULL,
	"clerk_invitation_id" text,
	"emails_sent" integer DEFAULT 0 NOT NULL,
	"last_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invite_guests_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "invite_links" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"max_people" integer NOT NULL,
	"taken" integer DEFAULT 0 NOT NULL,
	"switched_off_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organisers" ADD COLUMN "guest_id" uuid;--> statement-breakpoint
ALTER TABLE "organisers" ADD COLUMN "photo_checks" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invite_guests" ADD CONSTRAINT "invite_guests_link_id_invite_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."invite_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organisers" ADD CONSTRAINT "organisers_guest_id_invite_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."invite_guests"("id") ON DELETE no action ON UPDATE no action;