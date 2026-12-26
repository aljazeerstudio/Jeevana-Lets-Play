-- Gym/court bookings made by signed-in users.
CREATE TABLE IF NOT EXISTS public.bookings (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
  facility_id TEXT NOT NULL,
  facility_name TEXT NOT NULL,
  facility_category VARCHAR(10) NOT NULL CHECK (facility_category IN ('GYM', 'COURT')),
  status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS bookings_user_created_at_idx
  ON public.bookings (user_id, created_at DESC);
