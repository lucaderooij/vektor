CREATE TABLE "planned_sets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"workout_exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"weight_kg" numeric(8, 4),
	"reps" integer NOT NULL,
	"rpe" numeric(3, 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planned_sets_position_valid" CHECK ("planned_sets"."position" >= 0),
	CONSTRAINT "planned_sets_weight_valid" CHECK ("planned_sets"."weight_kg" is null or "planned_sets"."weight_kg" >= 0),
	CONSTRAINT "planned_sets_reps_valid" CHECK ("planned_sets"."reps" >= 1),
	CONSTRAINT "planned_sets_rpe_valid" CHECK ("planned_sets"."rpe" is null or ("planned_sets"."rpe" between 1 and 10 and "planned_sets"."rpe" * 2 = trunc("planned_sets"."rpe" * 2)))
);
--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "routine_id" uuid;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "routine_name" text;--> statement-breakpoint
ALTER TABLE "planned_sets" ADD CONSTRAINT "planned_sets_workout_exercise_fk" FOREIGN KEY ("workout_exercise_id","user_id") REFERENCES "public"."workout_exercises"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "planned_sets_workout_exercise_idx" ON "planned_sets" USING btree ("workout_exercise_id");--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_routine_fk" FOREIGN KEY ("routine_id","user_id") REFERENCES "public"."routines"("id","user_id") ON DELETE set null ("routine_id") ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workouts_routine_idx" ON "workouts" USING btree ("routine_id");--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_routine_name_length" CHECK ("workouts"."routine_name" is null or char_length("workouts"."routine_name") between 1 and 80);--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_routine_named" CHECK ("workouts"."routine_id" is null or "workouts"."routine_name" is not null);