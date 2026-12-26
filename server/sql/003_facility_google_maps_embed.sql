-- Add the supplied Google Maps Embed URL without changing other facility data.
ALTER TABLE public.facilities
ADD COLUMN IF NOT EXISTS map_embed_url TEXT;

-- The CSV uses {} to represent no reviews for some facilities. Preserve JSONB
-- as supplied; the frontend only renders reviews when the value is an array.
ALTER TABLE public.facilities
DROP CONSTRAINT IF EXISTS facilities_reviews_check;
