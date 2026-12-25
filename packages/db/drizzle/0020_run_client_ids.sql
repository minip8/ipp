ALTER TABLE "drill_runs" ADD COLUMN "client_id" uuid;--> statement-breakpoint
ALTER TABLE "minigame_runs" ADD COLUMN "client_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "drill_runs_user_client_idx" ON "drill_runs" USING btree ("user_id","client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "minigame_runs_user_client_idx" ON "minigame_runs" USING btree ("user_id","client_id");