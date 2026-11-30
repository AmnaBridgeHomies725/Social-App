ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'posts'
			AND column_name = 'author_id'
	) THEN
		UPDATE "posts"
		SET "user_id" = "author_id"
		WHERE "user_id" IS NULL AND "author_id" IS NOT NULL;
	END IF;
END $$;
--> statement-breakpoint
DELETE FROM "comments"
WHERE "user_id" IS NOT NULL
	AND NOT EXISTS (
		SELECT 1 FROM "user" WHERE "user"."id" = "comments"."user_id"
	);
--> statement-breakpoint
DELETE FROM "likes"
WHERE "user_id" IS NOT NULL
	AND NOT EXISTS (
		SELECT 1 FROM "user" WHERE "user"."id" = "likes"."user_id"
	);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conrelid = 'public.posts'::regclass
			AND confrelid = 'public.user'::regclass
			AND contype = 'f'
	) THEN
		ALTER TABLE "posts"
			ADD CONSTRAINT "posts_user_id_user_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;
	END IF;

	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conrelid = 'public.comments'::regclass
			AND confrelid = 'public.user'::regclass
			AND contype = 'f'
	) THEN
		ALTER TABLE "comments"
			ADD CONSTRAINT "comments_user_id_user_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;
	END IF;

	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conrelid = 'public.likes'::regclass
			AND confrelid = 'public.user'::regclass
			AND contype = 'f'
	) THEN
		ALTER TABLE "likes"
			ADD CONSTRAINT "likes_user_id_user_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;
	END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_depend dep
		JOIN pg_rewrite view_rule ON dep.objid = view_rule.oid
		WHERE dep.classid = 'pg_rewrite'::regclass
			AND dep.refobjid = 'public.posts'::regclass
			AND dep.refobjsubid = (
				SELECT attnum FROM pg_attribute
				WHERE attrelid = 'public.posts'::regclass
					AND attname = 'created_at' AND NOT attisdropped
			)
	) THEN
		ALTER TABLE "posts" ALTER COLUMN "created_at" DROP DEFAULT;
		ALTER TABLE "posts" ALTER COLUMN "created_at" TYPE timestamptz USING "created_at"::timestamptz;
		ALTER TABLE "posts" ALTER COLUMN "created_at" SET DEFAULT now();
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_depend dep
		JOIN pg_rewrite view_rule ON dep.objid = view_rule.oid
		WHERE dep.classid = 'pg_rewrite'::regclass
			AND dep.refobjid = 'public.comments'::regclass
			AND dep.refobjsubid = (
				SELECT attnum FROM pg_attribute
				WHERE attrelid = 'public.comments'::regclass
					AND attname = 'created_at' AND NOT attisdropped
			)
	) THEN
		ALTER TABLE "comments" ALTER COLUMN "created_at" DROP DEFAULT;
		ALTER TABLE "comments" ALTER COLUMN "created_at" TYPE timestamptz USING "created_at"::timestamptz;
		ALTER TABLE "comments" ALTER COLUMN "created_at" SET DEFAULT now();
	END IF;
END $$;
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_username_lower_unique"
	ON "profiles" USING btree (lower("username"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "uploads" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"file_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uploads_file_path_unique" UNIQUE("file_path")
);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conrelid = 'public.uploads'::regclass
			AND confrelid = 'public.user'::regclass
			AND contype = 'f'
	) THEN
		ALTER TABLE "uploads"
			ADD CONSTRAINT "uploads_user_id_user_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
	END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "comments" DROP COLUMN IF EXISTS "author_id";
--> statement-breakpoint
ALTER TABLE "posts" DROP COLUMN IF EXISTS "author";
--> statement-breakpoint
ALTER TABLE "posts" DROP COLUMN IF EXISTS "author_id";
