-- Employees (A22, step 6.6). An employee signs in with the business's code
-- and a username the business chose, not with an email. Their account is
-- tied to the employee in the business's problem by its number (the user's
-- choice), so they see their own shifts in every schedule.
ALTER TABLE memberships ADD COLUMN username TEXT;
ALTER TABLE memberships ADD COLUMN employee_id INTEGER;
-- A username is unique in its business, whatever its letter case; an
-- employee of the problem has one account at most
CREATE UNIQUE INDEX memberships_username ON memberships (business_id, username COLLATE NOCASE)
  WHERE username IS NOT NULL;
CREATE UNIQUE INDEX memberships_employee ON memberships (business_id, employee_id)
  WHERE employee_id IS NOT NULL;

-- The one-time code an employee activates their account with, and gets
-- again when the manager resets it: 6 digits for 72 hours. Only its hash is
-- kept. While there is one, the employee has no password (people.password_hash
-- is null), so nobody but the employee ever chooses it.
CREATE TABLE activation_codes (
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY (business_id, person_id)
) STRICT;
