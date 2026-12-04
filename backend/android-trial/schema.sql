CREATE TABLE IF NOT EXISTS trial_exports (
  device_id TEXT NOT NULL,
  photo_id TEXT NOT NULL,
  PRIMARY KEY (device_id, photo_id)
);

CREATE TABLE IF NOT EXISTS trial_unlocks (
  device_id TEXT PRIMARY KEY,
  redeemed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
