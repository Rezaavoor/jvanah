CREATE TABLE student_letters (
 id TEXT PRIMARY KEY NOT NULL,
 submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 message TEXT NOT NULL,
 anonymous_gallery_consent INTEGER NOT NULL DEFAULT 0,
 file_keys TEXT NOT NULL
);
