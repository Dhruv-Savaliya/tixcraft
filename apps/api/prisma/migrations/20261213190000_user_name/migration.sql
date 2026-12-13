-- Optional display name. Additive and nullable: existing rows keep working with NULL.
ALTER TABLE "public"."users" ADD COLUMN "name" TEXT;

ALTER TABLE "public"."users"
  ADD CONSTRAINT "chk_users_name_length"
  CHECK ("name" IS NULL OR (length(btrim("name")) > 0 AND length("name") <= 80));
