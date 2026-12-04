-- Desktop Local AI: one anonymous, unlinkable row per one-time report batch. `id` is not an installation identity;
-- it exists only to make a network retry idempotent and is never repeated by a later report. No IP, user agent,
-- headers, machine id, model, agent, folder, hardware or token data is accepted. Rows expire after 35 days.
-- Both statements say IF NOT EXISTS: the worker runs this same file when the table is missing (src/index.js, schema),
-- so whichever of the two runs first, the other changes nothing.
CREATE TABLE IF NOT EXISTS app_reports (
  id TEXT PRIMARY KEY CHECK (length(id) = 32),
  day TEXT NOT NULL CHECK (length(day) = 10),
  version TEXT NOT NULL,
  os TEXT NOT NULL CHECK (os IN ('darwin', 'linux', 'win32')),
  running INTEGER NOT NULL DEFAULT 0 CHECK (running >= 0 AND running <= 64),
  launched INTEGER NOT NULL DEFAULT 0 CHECK (launched IN (0, 1)),
  started INTEGER NOT NULL DEFAULT 0 CHECK (started >= 0),
  failed INTEGER NOT NULL DEFAULT 0 CHECK (failed >= 0),
  opened INTEGER NOT NULL DEFAULT 0 CHECK (opened >= 0),
  downloaded INTEGER NOT NULL DEFAULT 0 CHECK (downloaded >= 0)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS app_reports_day ON app_reports (day);
