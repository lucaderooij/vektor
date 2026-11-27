CREATE TABLE "exercise_loads" (
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"share_pct" smallint NOT NULL,
	"origin" text NOT NULL,
	"study_row" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_loads_user_id_exercise_id_pk" PRIMARY KEY("user_id","exercise_id"),
	CONSTRAINT "exercise_loads_share_valid" CHECK ("exercise_loads"."share_pct" between 1 and 100),
	CONSTRAINT "exercise_loads_origin_valid" CHECK ("exercise_loads"."origin" in ('study', 'calculated', 'measured', 'typed')),
	CONSTRAINT "exercise_loads_study_row_valid" CHECK ("exercise_loads"."study_row" is null or "exercise_loads"."study_row" in ('pushUp', 'pushUpFeet30', 'pushUpFeet60', 'pushUpHands30', 'pushUpHands60', 'pushUpKnees', 'pullUp'))
);
--> statement-breakpoint
ALTER TABLE "exercise_loads" ADD CONSTRAINT "exercise_loads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_loads" ADD CONSTRAINT "exercise_loads_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exercise_loads_exercise_idx" ON "exercise_loads" USING btree ("exercise_id");