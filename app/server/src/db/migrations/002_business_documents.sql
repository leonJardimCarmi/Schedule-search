-- A business's work (A22, step 6.4): what was kept in the browser until now.
-- Each kind is one JSON document per business, replaced whole when saved.
--   draft     the problem being built (A18)
--   template  the manager's week template (A18)
--   handMade  the hand-made schedule (A21)
--   inUse     the result in use, and the schedule chosen in it (A10, A11)
-- version grows by one with every save: a save names the version it was
-- made from, and is refused if someone else saved in between (optimistic
-- concurrency), so two managers never overwrite each other unknowingly.
CREATE TABLE business_documents (
  business_id INTEGER NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('draft', 'template', 'handMade', 'inUse')),
  content TEXT NOT NULL CHECK (json_valid(content)),
  version INTEGER NOT NULL CHECK (version >= 1),
  updated_at TEXT NOT NULL,
  -- Who saved last; kept as null if that person is removed
  updated_by INTEGER REFERENCES people (id) ON DELETE SET NULL,
  PRIMARY KEY (business_id, kind)
) STRICT;
