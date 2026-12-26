-- Rename the legacy bookings table to `bookings` (rows are preserved)
-- and drop the obsolete flag column. Safe to run on a fresh database
-- where neither table exists yet (the server also performs this rename
-- automatically at startup via ensureBookingsTable).
DO $$
BEGIN
  IF to_regclass('public.demo_bookings') IS NOT NULL
     AND to_regclass('public.bookings') IS NULL THEN
    ALTER TABLE public.demo_bookings RENAME TO bookings;
  END IF;
END $$;

ALTER TABLE IF EXISTS public.bookings DROP COLUMN IF EXISTS is_demo;
ALTER INDEX IF EXISTS public.demo_bookings_user_created_at_idx
  RENAME TO bookings_user_created_at_idx;
