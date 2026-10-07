CREATE TABLE "sleep_log_tags" (
	"log_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "sleep_log_tags_log_id_tag_id_pk" PRIMARY KEY("log_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "sleep_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"bed_at" timestamp with time zone NOT NULL,
	"wake_at" timestamp with time zone NOT NULL,
	"cycle_minutes" smallint NOT NULL,
	"fall_asleep_minutes" smallint NOT NULL,
	"feeling" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wake_after_bed" CHECK ("sleep_logs"."wake_at" > "sleep_logs"."bed_at"),
	CONSTRAINT "max_16h" CHECK ("sleep_logs"."wake_at" - "sleep_logs"."bed_at" <= interval '16 hours'),
	CONSTRAINT "feeling_range" CHECK ("sleep_logs"."feeling" between 1 and 5),
	CONSTRAINT "notes_length" CHECK (char_length("sleep_logs"."notes") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"key" text,
	"name" text,
	CONSTRAINT "key_xor_name" CHECK (("tags"."key" is null) <> ("tags"."name" is null))
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"cycle_minutes" smallint DEFAULT 90 NOT NULL,
	"fall_asleep_minutes" smallint DEFAULT 15 NOT NULL,
	"timezone" text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"theme" text DEFAULT 'system' NOT NULL,
	"time_format" text DEFAULT '24h' NOT NULL,
	CONSTRAINT "cycle_range" CHECK ("user_settings"."cycle_minutes" between 60 and 120),
	CONSTRAINT "fall_asleep_range" CHECK ("user_settings"."fall_asleep_minutes" between 0 and 60),
	CONSTRAINT "locale_values" CHECK ("user_settings"."locale" in ('en', 'vi')),
	CONSTRAINT "theme_values" CHECK ("user_settings"."theme" in ('system', 'light', 'dark')),
	CONSTRAINT "time_format_values" CHECK ("user_settings"."time_format" in ('12h', '24h'))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_lowercase" CHECK ("users"."email" = lower("users"."email"))
);
--> statement-breakpoint
ALTER TABLE "sleep_log_tags" ADD CONSTRAINT "sleep_log_tags_log_id_sleep_logs_id_fk" FOREIGN KEY ("log_id") REFERENCES "public"."sleep_logs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleep_log_tags" ADD CONSTRAINT "sleep_log_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleep_logs" ADD CONSTRAINT "sleep_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sleep_log_tags_tag_idx" ON "sleep_log_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "sleep_logs_user_bed_idx" ON "sleep_logs" USING btree ("user_id","bed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "tags_user_key_idx" ON "tags" USING btree ("user_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_user_name_idx" ON "tags" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");