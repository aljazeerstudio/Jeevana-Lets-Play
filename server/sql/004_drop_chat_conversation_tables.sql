-- Chat conversations are no longer stored in the database.
-- Trainer/player chat is stateless: closing and reopening a chat always
-- starts a fresh conversation. This migration drops the legacy tables.
DROP TABLE IF EXISTS public.trainer_messages CASCADE;
DROP TABLE IF EXISTS public.trainer_conversations CASCADE;
DROP TABLE IF EXISTS public.player_messages CASCADE;
DROP TABLE IF EXISTS public.player_conversations CASCADE;
