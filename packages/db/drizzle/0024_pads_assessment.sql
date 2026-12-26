ALTER TABLE "pads" ADD COLUMN "assessment_id" uuid;--> statement-breakpoint
CREATE INDEX "pads_assessment_idx" ON "pads" USING btree ("assessment_id") WHERE "pads"."assessment_id" is not null;