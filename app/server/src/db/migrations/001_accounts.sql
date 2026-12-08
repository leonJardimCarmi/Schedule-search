-- Accounts (A22): a business, the people in it, and their logins.
-- Every table is STRICT: a value of the wrong type is an error, as in
-- other databases, and not quietly stored as text.

-- A business is a thing in the system, not an account to sign in to.
-- Its code is what an employee types when signing in (A22).
CREATE TABLE businesses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  code TEXT NOT NULL UNIQUE
    CHECK (length(code) BETWEEN 3 AND 32 AND code NOT GLOB '*[^a-z0-9-]*'),
  created_at TEXT NOT NULL
) STRICT;

-- Every person has an account of their own. Owners and managers sign in
-- with an email, which is the same whatever its letter case.
-- password_hash is never a password: only scrypt's one-way hash (A22).
CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) > 0),
  password_hash TEXT,
  created_at TEXT NOT NULL
) STRICT;

-- Who belongs to which business, and as what. One person can be in
-- several businesses, with a role in each.
CREATE TABLE memberships (
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'employee')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (business_id, person_id)
) STRICT;
CREATE INDEX memberships_by_person ON memberships (person_id);

-- A sign-in. The cookie holds a random token, and only its hash is kept
-- here, so a copy of the database does not let anyone sign in. A session
-- is for one business; deleting the person or the business ends it.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  person_id INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX sessions_by_person ON sessions (person_id);
