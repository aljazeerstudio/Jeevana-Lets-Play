-- Contact Us form submissions. Each row is also emailed to the support
-- inbox (SUPPORT_EMAIL, falling back to SELECTION_TEST_RECIPIENT / SMTP_FROM)
-- via the SMTP mailer in server/src/lib/mailer.ts.
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  email TEXT NOT NULL CHECK (length(trim(email)) BETWEEN 3 AND 254),
  subject TEXT NOT NULL CHECK (subject IN ('GENERAL_ENQUIRY', 'SUPPORT', 'FEEDBACK', 'COMPLAINT')),
  message TEXT NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 4000),
  submitted_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx
  ON public.contact_messages (created_at DESC);
