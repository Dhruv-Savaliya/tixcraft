-- Tixcraft Initial Schema & Database Integrity Constraints
-- Enforces uniqueness, normalized formats, nonnegative inventory, positive quantities, and safe monetary bounds.

CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'ADMIN');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_users_email_normalized" CHECK ("email" = lower(btrim("email")) AND length(btrim("email")) > 0),
  CONSTRAINT "chk_users_password_hash_nonblank" CHECK (length(btrim("password_hash")) > 0)
);

CREATE TABLE "events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "event_code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "venue" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "starts_at" TIMESTAMPTZ(6) NOT NULL,
  "ticket_price_minor" INTEGER NOT NULL,
  "seats_available" INTEGER NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_events_code_normalized" CHECK ("event_code" = upper(btrim("event_code")) AND length(btrim("event_code")) > 0),
  CONSTRAINT "chk_events_nonblank_fields" CHECK (
    length(btrim("name")) > 0 AND
    length(btrim("venue")) > 0 AND
    length(btrim("category")) > 0
  ),
  CONSTRAINT "chk_events_price_bounds" CHECK ("ticket_price_minor" >= 0 AND "ticket_price_minor" <= 1000000000),
  CONSTRAINT "chk_events_seats_bounds" CHECK ("seats_available" >= 0 AND "seats_available" <= 1000000)
);

CREATE TABLE "bookings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "ticket_count" INTEGER NOT NULL,
  "total_price_minor" BIGINT NOT NULL,
  "booked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  "cancelled_at" TIMESTAMPTZ(6),

  CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_bookings_ticket_count_positive" CHECK ("ticket_count" > 0),
  CONSTRAINT "chk_bookings_total_price_bounds" CHECK ("total_price_minor" >= 0 AND "total_price_minor" <= 1000000000000000)
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "events_event_code_key" ON "events"("event_code");
CREATE INDEX "idx_events_starts_at_id" ON "events"("starts_at", "id");
CREATE INDEX "idx_bookings_user_booked_at_id" ON "bookings"("user_id", "booked_at", "id");
CREATE INDEX "idx_bookings_event_id" ON "bookings"("event_id");

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
