CREATE TABLE IF NOT EXISTS public.trainers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  gender TEXT NOT NULL,
  profile_image TEXT,
  email TEXT,
  specialization TEXT NOT NULL,
  training_categories TEXT[] NOT NULL DEFAULT '{}',
  experience_years SMALLINT NOT NULL CHECK (experience_years >= 0),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  gender TEXT NOT NULL,
  profile_image TEXT,
  email TEXT,
  primary_sport TEXT NOT NULL,
  preferred_sports TEXT[] NOT NULL DEFAULT '{}',
  experience_years SMALLINT NOT NULL CHECK (experience_years >= 0),
  skill_level TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.trainer_selections (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
  trainer_id TEXT NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'SELECTED',
  email_sent_at TIMESTAMPTZ,
  UNIQUE (user_id, trainer_id)
);
ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.trainer_selections ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.player_selections (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'SELECTED',
  email_sent_at TIMESTAMPTZ,
  UNIQUE (user_id, player_id)
);
ALTER TABLE public.player_selections ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;

-- Chat is stateless: trainer/player conversations are never stored in the
-- database (see sql/004_drop_chat_conversation_tables.sql). Selections above
-- are unrelated and remain stored.
DROP TABLE IF EXISTS public.trainer_messages CASCADE;
DROP TABLE IF EXISTS public.trainer_conversations CASCADE;
DROP TABLE IF EXISTS public.player_messages CASCADE;
DROP TABLE IF EXISTS public.player_conversations CASCADE;

CREATE INDEX IF NOT EXISTS trainers_name_idx ON public.trainers (name);
CREATE INDEX IF NOT EXISTS players_name_idx ON public.players (name);
CREATE INDEX IF NOT EXISTS trainer_selections_user_idx ON public.trainer_selections (user_id, selected_at DESC);
CREATE INDEX IF NOT EXISTS player_selections_user_idx ON public.player_selections (user_id, selected_at DESC);
