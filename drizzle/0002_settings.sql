CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"weight_unit" text DEFAULT 'kg' NOT NULL,
	"effort_unit" text DEFAULT 'rir' NOT NULL,
	"theme" text DEFAULT 'dark' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_weight_unit_valid" CHECK ("user_settings"."weight_unit" in ('kg', 'lb')),
	CONSTRAINT "user_settings_effort_unit_valid" CHECK ("user_settings"."effort_unit" in ('rir', 'rpe')),
	CONSTRAINT "user_settings_theme_valid" CHECK ("user_settings"."theme" in ('dark', 'light')),
	CONSTRAINT "user_settings_language_valid" CHECK ("user_settings"."language" in ('en', 'nl'))
);
--> statement-breakpoint
ALTER TABLE "sets" ALTER COLUMN "weight_kg" SET DATA TYPE numeric(8, 4);--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;