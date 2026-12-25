CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  ip_address VARCHAR(64) NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS auth_login_attempts_lookup_idx
  ON auth_login_attempts(email, ip_address, attempted_at DESC);

-- Periodically prune old rows:
-- DELETE FROM auth_login_attempts WHERE attempted_at < NOW() - INTERVAL '2 days';
