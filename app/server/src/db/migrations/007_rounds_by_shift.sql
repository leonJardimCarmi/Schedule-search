-- Availability by shift, not by day (A25, step 7.2b, the user's choice): a
-- round keeps the shifts of its period as they were when it opened, with the
-- names of the weekly template, and an employee answers for each shift, with
-- a note and "a double is fine" for each day. The problem's lines are made
-- from the answers when the manager puts them in (7.3, answersToLines).
--
-- Rounds of 7.1 have no shifts and nothing to answer: they were only tried
-- out, a day before this step, and are deleted with what was sent to them.
DELETE FROM availability_rounds;
ALTER TABLE availability_rounds ADD COLUMN shifts TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(shifts));

DROP TABLE availability_submissions;
CREATE TABLE availability_submissions (
  round_id INTEGER NOT NULL REFERENCES availability_rounds (id) ON DELETE CASCADE,
  -- The employee of the problem (memberships.employee_id), as the problem knows them
  employee_id INTEGER NOT NULL,
  person_id INTEGER REFERENCES people (id) ON DELETE SET NULL,
  -- [{ "shift": "0103-M", "type": "available" }]
  answers TEXT NOT NULL CHECK (json_valid(answers)),
  -- [{ "date": "2027-01-03", "note": "...", "double": true }]
  days TEXT NOT NULL CHECK (json_valid(days)),
  note TEXT,
  submitted_at TEXT NOT NULL,
  PRIMARY KEY (round_id, employee_id)
) STRICT;
