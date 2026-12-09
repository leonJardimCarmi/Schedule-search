-- Invitations to join a business (A22, step 6.5): the owner invites a
-- manager by email, and gets a link to send. The link holds a random token,
-- and only its hash is kept here, as with sessions. An invitation is used
-- once (its row is deleted when it is accepted) and lasts 7 days (the
-- user's choice).
CREATE TABLE invites (
  id INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL CHECK (role IN ('manager')),
  invited_by INTEGER REFERENCES people (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX invites_by_business ON invites (business_id);
