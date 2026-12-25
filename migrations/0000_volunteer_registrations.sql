CREATE TABLE volunteer_registrations (
  id TEXT PRIMARY KEY NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  preferred_contact TEXT NOT NULL,
  phone_code TEXT,
  phone TEXT,
  country TEXT,
  city TEXT,
  first_language TEXT NOT NULL,
  area TEXT NOT NULL,
  availability TEXT,
  teaching_experience TEXT NOT NULL
);
