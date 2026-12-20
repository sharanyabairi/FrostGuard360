CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY NOT NULL,
  pickup TEXT NOT NULL,
  destination TEXT NOT NULL,
  travel_date TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('one-way', 'round-trip')),
  vehicle_type TEXT NOT NULL,
  vehicle_type_label TEXT NOT NULL,
  fuel_type TEXT NOT NULL,
  vehicle_brand TEXT NOT NULL DEFAULT '',
  vehicle_model TEXT NOT NULL DEFAULT '',
  total_travellers INTEGER NOT NULL CHECK (total_travellers > 0),
  adults INTEGER NOT NULL CHECK (adults >= 0),
  children INTEGER NOT NULL CHECK (children >= 0),
  senior_citizens INTEGER NOT NULL CHECK (senior_citizens >= 0),
  special_assistance TEXT NOT NULL DEFAULT '',
  trip_preference TEXT NOT NULL,
  additional_requirements TEXT NOT NULL DEFAULT '',
  analysis_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (adults + children + senior_citizens = total_travellers)
);

CREATE INDEX IF NOT EXISTS trips_updated_at_idx ON trips(updated_at DESC);

CREATE TABLE IF NOT EXISTS notification_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK (reminders_enabled IN (0, 1)),
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO notification_settings (id, reminders_enabled, updated_at)
VALUES (1, 0, '1970-01-01T00:00:00.000Z');

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY NOT NULL,
  trip_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('weather', 'human', 'vehicle', 'journey')),
  source TEXT NOT NULL CHECK (source IN ('risk', 'reminder')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'moderate', 'high', 'critical')),
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  read_at TEXT,
  cleared_at TEXT,
  resolved_at TEXT,
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS notifications_active_idx
  ON notifications(cleared_at, resolved_at, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_trip_source_idx
  ON notifications(trip_id, source, category);
