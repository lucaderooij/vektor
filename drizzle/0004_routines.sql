CREATE TABLE "routine_exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routine_exercises_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "routine_exercises_position_valid" CHECK ("routine_exercises"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "routine_sets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"weight_kg" numeric(8, 4),
	"reps" integer NOT NULL,
	"rpe" numeric(3, 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routine_sets_position_valid" CHECK ("routine_sets"."position" >= 0),
	CONSTRAINT "routine_sets_weight_valid" CHECK ("routine_sets"."weight_kg" is null or "routine_sets"."weight_kg" >= 0),
	CONSTRAINT "routine_sets_reps_valid" CHECK ("routine_sets"."reps" >= 1),
	CONSTRAINT "routine_sets_rpe_valid" CHECK ("routine_sets"."rpe" is null or ("routine_sets"."rpe" between 1 and 10 and "routine_sets"."rpe" * 2 = trunc("routine_sets"."rpe" * 2)))
);
--> statement-breakpoint
CREATE TABLE "routines" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"schedule_kind" text DEFAULT 'none' NOT NULL,
	"schedule_weekdays" integer[],
	"schedule_interval_days" integer,
	"schedule_start" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routines_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "routines_name_length" CHECK (char_length("routines"."name") between 1 and 80),
	CONSTRAINT "routines_schedule_valid" CHECK (case "routines"."schedule_kind"
        when 'none' then "routines"."schedule_weekdays" is null and "routines"."schedule_interval_days" is null
          and "routines"."schedule_start" is null
        when 'weekdays' then "routines"."schedule_weekdays" is not null
          and cardinality("routines"."schedule_weekdays") between 1 and 7
          and "routines"."schedule_weekdays" <@ array[1, 2, 3, 4, 5, 6, 7]
          and "routines"."schedule_interval_days" is null and "routines"."schedule_start" is null
        when 'interval' then "routines"."schedule_weekdays" is null
          and "routines"."schedule_interval_days" is not null
          and "routines"."schedule_interval_days" between 1 and 365 and "routines"."schedule_start" is not null
        else false end)
);
--> statement-breakpoint
ALTER TABLE "routine_exercises" ADD CONSTRAINT "routine_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_exercises" ADD CONSTRAINT "routine_exercises_routine_fk" FOREIGN KEY ("routine_id","user_id") REFERENCES "public"."routines"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_sets" ADD CONSTRAINT "routine_sets_routine_exercise_fk" FOREIGN KEY ("routine_exercise_id","user_id") REFERENCES "public"."routine_exercises"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "routine_exercises_routine_idx" ON "routine_exercises" USING btree ("routine_id");--> statement-breakpoint
CREATE INDEX "routine_exercises_exercise_idx" ON "routine_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "routine_sets_routine_exercise_idx" ON "routine_sets" USING btree ("routine_exercise_id");--> statement-breakpoint
CREATE INDEX "routines_user_idx" ON "routines" USING btree ("user_id");