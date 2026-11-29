CREATE TABLE "minigame_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"game" text NOT NULL,
	"mode" text NOT NULL,
	"score" integer NOT NULL,
	"result" jsonb NOT NULL,
	"elapsed_ms" integer NOT NULL,
	"finished_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "minigame_runs" ADD CONSTRAINT "minigame_runs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "minigame_runs_user_game_idx" ON "minigame_runs" USING btree ("user_id","game","finished_at" DESC NULLS LAST);