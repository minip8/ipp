CREATE TABLE "editor_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"label" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editor_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "local_runs" (
	"id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"problem_slug" text NOT NULL,
	"mode" text NOT NULL,
	"language" text NOT NULL,
	"source" text NOT NULL,
	"verdict" text NOT NULL,
	"passed" integer NOT NULL,
	"total" integer NOT NULL,
	"time_ms" real NOT NULL,
	"ran_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "local_runs_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
ALTER TABLE "editor_tokens" ADD CONSTRAINT "editor_tokens_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "local_runs" ADD CONSTRAINT "local_runs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editor_tokens_user_idx" ON "editor_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "local_runs_problem_idx" ON "local_runs" USING btree ("user_id","problem_slug","ran_at");