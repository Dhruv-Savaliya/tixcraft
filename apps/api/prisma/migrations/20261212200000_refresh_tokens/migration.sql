-- Refresh-token sessions: hashed tokens, one family per login, rotation + reuse detection.
CREATE TABLE "public"."refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "public"."refresh_tokens"("token_hash");
CREATE INDEX "idx_refresh_tokens_user_id" ON "public"."refresh_tokens"("user_id");
CREATE INDEX "idx_refresh_tokens_family_id" ON "public"."refresh_tokens"("family_id");

ALTER TABLE "public"."refresh_tokens"
  ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id")
  REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same least-privilege posture as every other table: only the server-side role reads or writes.
ALTER TABLE "public"."refresh_tokens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."refresh_tokens" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "public"."refresh_tokens" FROM "anon";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "public"."refresh_tokens" FROM "authenticated";
  END IF;
END
$$;
