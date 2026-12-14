-- "Forgot my password" for owners and managers (step 6.8, OWASP's Forgot
-- Password Cheat Sheet): a one-time link by email, for one hour (the user's
-- choice). As with sessions and invitations, only the token's hash is kept.
-- One at a time per person: a new request replaces the earlier link.
CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  person_id INTEGER NOT NULL UNIQUE REFERENCES people (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) STRICT;
