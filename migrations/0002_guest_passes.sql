-- Guest passes (relay/guests.js). D1 papt-mastery (binding MDB). The relay also makes this table on first use.
-- grade and lang are extra columns: the pass's grade level and app language, kept on the server, never in the link.
CREATE TABLE IF NOT EXISTS guest_passes (
  code TEXT PRIMARY KEY,
  label TEXT,
  duration_seconds INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'active' | 'expired' | 'revoked'
  created_at INTEGER NOT NULL,
  invite_valid_until INTEGER NOT NULL,
  activated_at INTEGER,
  expires_at INTEGER,
  session_token_hash TEXT,
  api_calls_used INTEGER NOT NULL DEFAULT 0,
  max_api_calls INTEGER NOT NULL DEFAULT 150,
  grade INTEGER,
  lang TEXT
);
CREATE INDEX IF NOT EXISTS gp_status ON guest_passes(status);
