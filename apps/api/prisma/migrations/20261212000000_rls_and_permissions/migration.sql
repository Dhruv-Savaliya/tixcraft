-- Tixcraft Row Level Security (RLS) & Least-Privilege Permissions
-- NestJS + Prisma connects as the server-side `postgres` role (BYPASSRLS) and owns all
-- authentication, JWT verification, RBAC, and ownership checks.
-- Supabase Data API roles (`anon`, `authenticated`) and `PUBLIC` must have zero access
-- to application tables and Prisma migration metadata.

ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."_prisma_migrations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."users" FROM PUBLIC;
REVOKE ALL ON TABLE "public"."events" FROM PUBLIC;
REVOKE ALL ON TABLE "public"."bookings" FROM PUBLIC;
REVOKE ALL ON TABLE "public"."_prisma_migrations" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "public"."users", "public"."events", "public"."bookings", "public"."_prisma_migrations" FROM "anon";
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA "public" FROM "anon";
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "public" FROM "anon";
    REVOKE USAGE ON SCHEMA "public" FROM "anon";

    DROP POLICY IF EXISTS "deny_anon_users" ON "public"."users";
    CREATE POLICY "deny_anon_users" ON "public"."users" AS RESTRICTIVE FOR ALL TO "anon" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_anon_events" ON "public"."events";
    CREATE POLICY "deny_anon_events" ON "public"."events" AS RESTRICTIVE FOR ALL TO "anon" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_anon_bookings" ON "public"."bookings";
    CREATE POLICY "deny_anon_bookings" ON "public"."bookings" AS RESTRICTIVE FOR ALL TO "anon" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_anon_prisma_migrations" ON "public"."_prisma_migrations";
    CREATE POLICY "deny_anon_prisma_migrations" ON "public"."_prisma_migrations" AS RESTRICTIVE FOR ALL TO "anon" USING (false) WITH CHECK (false);
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "public"."users", "public"."events", "public"."bookings", "public"."_prisma_migrations" FROM "authenticated";
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA "public" FROM "authenticated";
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "public" FROM "authenticated";
    REVOKE USAGE ON SCHEMA "public" FROM "authenticated";

    DROP POLICY IF EXISTS "deny_authenticated_users" ON "public"."users";
    CREATE POLICY "deny_authenticated_users" ON "public"."users" AS RESTRICTIVE FOR ALL TO "authenticated" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_authenticated_events" ON "public"."events";
    CREATE POLICY "deny_authenticated_events" ON "public"."events" AS RESTRICTIVE FOR ALL TO "authenticated" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_authenticated_bookings" ON "public"."bookings";
    CREATE POLICY "deny_authenticated_bookings" ON "public"."bookings" AS RESTRICTIVE FOR ALL TO "authenticated" USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "deny_authenticated_prisma_migrations" ON "public"."_prisma_migrations";
    CREATE POLICY "deny_authenticated_prisma_migrations" ON "public"."_prisma_migrations" AS RESTRICTIVE FOR ALL TO "authenticated" USING (false) WITH CHECK (false);
  END IF;
END
$$;

