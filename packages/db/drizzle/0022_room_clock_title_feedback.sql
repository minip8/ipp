ALTER TABLE "pads" ADD COLUMN "feedback" jsonb;--> statement-breakpoint
ALTER TABLE "pads" ADD COLUMN "titled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pads" ADD COLUMN "clock_waiting" boolean DEFAULT false NOT NULL;