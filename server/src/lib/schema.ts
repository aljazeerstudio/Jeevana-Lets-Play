import { pool } from "./db.js";

let schemaPromise: Promise<void> | null = null;
let facilitiesSchemaPromise: Promise<void> | null = null;
let trainerPlayerSchemaPromise: Promise<void> | null = null;
let contactMessagesSchemaPromise: Promise<void> | null = null;

async function createTrainerPlayerTables(): Promise<void> {
  // Chat is stateless: trainer/player conversations are never stored, so drop
  // the legacy conversation tables if they exist from an earlier version.
  await pool.query(`DROP TABLE IF EXISTS public.trainer_messages CASCADE`);
  await pool.query(`DROP TABLE IF EXISTS public.trainer_conversations CASCADE`);
  await pool.query(`DROP TABLE IF EXISTS public.player_messages CASCADE`);
  await pool.query(`DROP TABLE IF EXISTS public.player_conversations CASCADE`);
  await pool.query(`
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
    )
  `);
  await pool.query(`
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
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.trainer_selections (
      id BIGSERIAL PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
      trainer_id TEXT NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
      selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      status TEXT NOT NULL DEFAULT 'SELECTED',
      email_sent_at TIMESTAMPTZ,
      UNIQUE (user_id, trainer_id)
    )
  `);
  await pool.query(`ALTER TABLE public.trainer_selections ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ`);
  await pool.query(`ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS email TEXT`);
  await pool.query(`ALTER TABLE public.players ADD COLUMN IF NOT EXISTS email TEXT`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.player_selections (
      id BIGSERIAL PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
      player_id TEXT NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
      selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      status TEXT NOT NULL DEFAULT 'SELECTED',
      email_sent_at TIMESTAMPTZ,
      UNIQUE (user_id, player_id)
    )
  `);
  await pool.query(`ALTER TABLE public.player_selections ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ`);
  await pool.query(`CREATE INDEX IF NOT EXISTS trainers_name_idx ON public.trainers (name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS players_name_idx ON public.players (name)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS trainer_selections_user_idx ON public.trainer_selections (user_id, selected_at DESC)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS player_selections_user_idx ON public.player_selections (user_id, selected_at DESC)`);
  // (No conversation/message indexes: chat conversations are not stored.)
}

export function ensureTrainerPlayerTables(): Promise<void> {
  if (!trainerPlayerSchemaPromise) {
    trainerPlayerSchemaPromise = createTrainerPlayerTables().catch((error) => {
      trainerPlayerSchemaPromise = null;
      throw error;
    });
  }
  return trainerPlayerSchemaPromise;
}

async function createFacilitiesTable(): Promise<void> {
  await pool.query(`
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
      reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
      map_embed_url TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE public.facilities
    ADD COLUMN IF NOT EXISTS map_embed_url TEXT
  `);
  await pool.query(`
    ALTER TABLE public.facilities
    DROP CONSTRAINT IF EXISTS facilities_reviews_check
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS facilities_category_active_idx
    ON public.facilities (category, is_active)
  `);
}

export function ensureFacilitiesTable(): Promise<void> {
  if (!facilitiesSchemaPromise) {
    facilitiesSchemaPromise = createFacilitiesTable().catch((error) => {
      facilitiesSchemaPromise = null;
      throw error;
    });
  }
  return facilitiesSchemaPromise;
}

async function createBookingsTable(): Promise<void> {
  // One-time rename of the legacy table (rows are preserved).
  await pool.query(`
    DO $$
    BEGIN
      IF to_regclass('public.demo_bookings') IS NOT NULL
         AND to_regclass('public.bookings') IS NULL THEN
        ALTER TABLE public.demo_bookings RENAME TO bookings;
      END IF;
    END $$;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.bookings (
      id BIGSERIAL PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES public.users(firebase_uid) ON DELETE CASCADE,
      facility_id TEXT NOT NULL,
      facility_name TEXT NOT NULL,
      facility_category VARCHAR(10) NOT NULL CHECK (facility_category IN ('GYM', 'COURT')),
      status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`ALTER TABLE public.bookings DROP COLUMN IF EXISTS is_demo`);
  await pool.query(`ALTER INDEX IF EXISTS public.demo_bookings_user_created_at_idx RENAME TO bookings_user_created_at_idx`);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS bookings_user_created_at_idx
    ON public.bookings (user_id, created_at DESC)
  `);
}

export function ensureBookingsTable(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = createBookingsTable().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }

  return schemaPromise;
}

// ----------------------------------
// Contact Us form messages (stored + emailed to the support inbox)
// ----------------------------------

async function createContactMessagesTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.contact_messages (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
      email TEXT NOT NULL CHECK (length(trim(email)) BETWEEN 3 AND 254),
      subject TEXT NOT NULL CHECK (subject IN ('GENERAL_ENQUIRY', 'SUPPORT', 'FEEDBACK', 'COMPLAINT')),
      message TEXT NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 4000),
      submitted_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx
    ON public.contact_messages (created_at DESC)
  `);
}

export function ensureContactMessagesTable(): Promise<void> {
  if (!contactMessagesSchemaPromise) {
    contactMessagesSchemaPromise = createContactMessagesTable().catch((error) => {
      contactMessagesSchemaPromise = null;
      throw error;
    });
  }

  return contactMessagesSchemaPromise;
}
