-- User supplied gym and court records used by Book Gym and Book Court.
-- Add facilities with real coordinates; discovery computes straight-line
-- Haversine distances from the browser's current location.
CREATE TABLE IF NOT EXISTS public.facilities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category VARCHAR(10) NOT NULL CHECK (category IN ('GYM', 'COURT')),
  address TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  sport_types TEXT[] NOT NULL DEFAULT '{}',
  description TEXT,
  amenities TEXT[] NOT NULL DEFAULT '{}',
  activities TEXT[] NOT NULL DEFAULT '{}',
  rating NUMERIC(2,1) CHECK (rating BETWEEN 0 AND 5),
  review_count INTEGER CHECK (review_count >= 0),
  open_now BOOLEAN,
  opening_hours TEXT[] NOT NULL DEFAULT '{}',
  phone TEXT,
  website TEXT,
  photo_url TEXT,
  reviews JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(reviews) = 'array'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS facilities_category_active_idx
ON public.facilities (category, is_active);
