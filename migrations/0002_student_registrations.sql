CREATE TABLE student_registrations (
 id TEXT PRIMARY KEY NOT NULL,
 submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 course TEXT NOT NULL,
 first_name TEXT NOT NULL,
 last_name TEXT NOT NULL,
 phone TEXT NOT NULL,
 email TEXT NOT NULL,
 about TEXT NOT NULL,
 file_keys TEXT NOT NULL
);
