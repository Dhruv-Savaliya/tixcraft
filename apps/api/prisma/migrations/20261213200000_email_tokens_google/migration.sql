-- Additive: existing rows keep working. Existing accounts stay unverified (email_verified_at NULL).
ALTER TABLE "public"."users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "public"."users" ADD COLUMN "email_verified_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."users" ADD COLUMN "google_sub" TEXT;
CREATE UNIQUE INDEX "users_google_sub_key" ON "public"."users"("google_sub");
-- A user must be able to sign in some way.
ALTER TABLE "public"."users" ADD CONSTRAINT "chk_users_has_credential"
  CHECK ("password_hash" IS NOT NULL OR "google_sub" IS NOT NULL);

CREATE TYPE "public"."EmailTokenPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

CREATE TABLE "public"."email_tokens" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "purpose" "public"."EmailTokenPurpose" NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_tokens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "email_tokens_token_hash_key" ON "public"."email_tokens"("token_hash");
CREATE INDEX "idx_email_tokens_user_purpose" ON "public"."email_tokens"("user_id", "purpose", "created_at");
ALTER TABLE "public"."email_tokens" ADD CONSTRAINT "email_tokens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
