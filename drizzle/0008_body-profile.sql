CREATE TABLE "body_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"measured_on" date NOT NULL,
	"value" numeric(8, 4) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "body_entries_user_kind_day_unique" UNIQUE("user_id","kind","measured_on"),
	CONSTRAINT "body_entries_kind_valid" CHECK ("body_entries"."kind" in ('weight', 'body_fat')),
	CONSTRAINT "body_entries_value_valid" CHECK (case "body_entries"."kind"
        when 'weight' then "body_entries"."value" between 20 and 400
        when 'body_fat' then "body_entries"."value" between 2 and 70 and "body_entries"."value" * 10 = trunc("body_entries"."value" * 10)
        else false end),
	CONSTRAINT "body_entries_measured_on_valid" CHECK ("body_entries"."measured_on" >= '1900-01-01')
);
--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "sex" text DEFAULT 'unstated' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "height_cm" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "birth_date" date;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "weight_reminder_on" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "weight_reminder_days" integer DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "weight_reminder_skipped_on" date;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "body_fat_reminder_on" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "body_fat_reminder_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "body_fat_reminder_skipped_on" date;--> statement-breakpoint
ALTER TABLE "body_entries" ADD CONSTRAINT "body_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_sex_valid" CHECK ("user_settings"."sex" in ('female', 'male', 'unstated'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_height_valid" CHECK ("user_settings"."height_cm" is null or "user_settings"."height_cm" between 100 and 250);--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_birth_date_valid" CHECK ("user_settings"."birth_date" is null or "user_settings"."birth_date" >= '1900-01-01');--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_reminder_days_valid" CHECK ("user_settings"."weight_reminder_days" between 1 and 90 and "user_settings"."body_fat_reminder_days" between 1 and 90);