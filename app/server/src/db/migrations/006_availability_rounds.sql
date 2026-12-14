-- Availability, sent by the employees from their phones (A25, step 7.1). The
-- manager opens a round for a period, with a last day to send; each employee
-- sends the availability lines of the contract (date, time, type, double:
-- D5), and may change them until that day. A round never changes the problem
-- by itself: the manager puts what was sent into it (step 7.3).
CREATE TABLE availability_rounds (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  -- The last day to send, itself included (YYYY-MM-DD)
  deadline TEXT NOT NULL,
  -- null while it is open
  closed_at TEXT,
  created_by INTEGER REFERENCES people (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  CHECK (period_start <= period_end)
) STRICT;
-- One open round at a time in a business
CREATE UNIQUE INDEX availability_rounds_one_open ON availability_rounds (business_id) WHERE closed_at IS NULL;

CREATE TABLE availability_submissions (
  round_id INTEGER NOT NULL REFERENCES availability_rounds (id) ON DELETE CASCADE,
  -- The employee of the problem (memberships.employee_id), as the problem knows them
  employee_id INTEGER NOT NULL,
  person_id INTEGER REFERENCES people (id) ON DELETE SET NULL,
  lines TEXT NOT NULL CHECK (json_valid(lines)),
  note TEXT,
  submitted_at TEXT NOT NULL,
  PRIMARY KEY (round_id, employee_id)
) STRICT;
