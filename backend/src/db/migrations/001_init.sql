CREATE TABLE IF NOT EXISTS equipment (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) <= 100),
  serial_number TEXT NOT NULL COLLATE NOCASE,
  category TEXT NOT NULL CHECK (category IN ('Electrical', 'Mechanical', 'Other')),
  status TEXT NOT NULL CHECK (status IN ('Active', 'Under Maintenance', 'Inactive')),
  location TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Enforce case-insensitive uniqueness on serial_number across all records.
CREATE UNIQUE INDEX IF NOT EXISTS idx_equipment_serial_number_ci
  ON equipment (LOWER(serial_number));

CREATE TABLE IF NOT EXISTS db_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
