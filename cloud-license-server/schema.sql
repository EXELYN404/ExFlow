-- ExFlow central license database (Cloudflare D1)
CREATE TABLE IF NOT EXISTS licenses (
  code TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'UNUSED',
  device_id TEXT,
  student_name TEXT,
  activated_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses (status);
CREATE INDEX IF NOT EXISTS idx_licenses_device ON licenses (device_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  session_token TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_token, day)
);

CREATE TABLE IF NOT EXISTS sites (
  slug TEXT PRIMARY KEY,
  owner_code TEXT NOT NULL,
  files TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sites_owner ON sites (owner_code);
