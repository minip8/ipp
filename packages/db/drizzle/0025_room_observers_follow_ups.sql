ALTER TABLE "messages" ADD COLUMN "observer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pads" ADD COLUMN "observer_token" text;--> statement-breakpoint
ALTER TABLE "pads" ADD COLUMN "follows_id" uuid;--> statement-breakpoint
ALTER TABLE "pads" ADD CONSTRAINT "pads_follows_id_pads_id_fk" FOREIGN KEY ("follows_id") REFERENCES "public"."pads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pads_follows_idx" ON "pads" USING btree ("follows_id") WHERE "pads"."follows_id" is not null;--> statement-breakpoint
ALTER TABLE "pads" ADD CONSTRAINT "pads_observer_token_unique" UNIQUE("observer_token");