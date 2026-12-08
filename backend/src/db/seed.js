const crypto = require('crypto');
const { getConfig } = require('../config');
const { openDatabase } = require('./connection');
const { runMigrations } = require('./migrate');

const SAMPLE_EQUIPMENT = [
  {
    id: 'eq-sample-001',
    name: 'Rigol DS1054Z Oscilloscope',
    serial_number: 'SN-EL-1001',
    category: 'Electrical',
    status: 'Active',
    location: 'Lab A - Bench 2',
    created_at: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'eq-sample-002',
    name: 'Atlas Copco Air Compressor',
    serial_number: 'SN-MC-2001',
    category: 'Mechanical',
    status: 'Active',
    location: 'Bay 1 - North Wall',
    created_at: '2026-01-12T10:30:00.000Z',
  },
  {
    id: 'eq-sample-003',
    name: 'Fluke 87V Digital Multimeter',
    serial_number: 'SN-EL-1002',
    category: 'Electrical',
    status: 'Under Maintenance',
    location: 'Calibration Room',
    created_at: '2026-01-15T14:15:00.000Z',
  },
  {
    id: 'eq-sample-004',
    name: 'Haas CNC Milling Spindle',
    serial_number: 'SN-MC-2002',
    category: 'Mechanical',
    status: 'Inactive',
    location: 'Storage Rack C',
    created_at: '2026-01-18T11:45:00.000Z',
  },
  {
    id: 'eq-sample-005',
    name: 'FLIR E8 Thermal Camera',
    serial_number: 'SN-OT-3001',
    category: 'Other',
    status: 'Active',
    location: 'Field Kit 4',
    created_at: '2026-01-20T08:20:00.000Z',
  },
  {
    id: 'eq-sample-006',
    name: 'Snap-on Digital Torque Wrench',
    serial_number: 'SN-MC-2003',
    category: 'Mechanical',
    status: 'Under Maintenance',
    location: 'Workshop B',
    created_at: '2026-01-22T16:00:00.000Z',
  },
];

/**
 * Idempotently insert sample records without duplicating existing serial numbers.
 * @param {import('better-sqlite3').Database} db
 * @returns {number} Number of newly inserted rows
 */
function seedDatabase(db) {
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO equipment (
      id, name, serial_number, category, status, location, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;
  const runSeed = db.transaction(() => {
    for (const item of SAMPLE_EQUIPMENT) {
      const result = insertStmt.run(
        item.id || crypto.randomUUID(),
        item.name,
        item.serial_number,
        item.category,
        item.status,
        item.location,
        item.created_at
      );
      inserted += result.changes;
    }
  });

  runSeed();
  return inserted;
}

/**
 * Seed sample records once on fresh database initialization so user deletions persist across restarts.
 * @param {import('better-sqlite3').Database} db
 */
function seedOnceIfNeeded(db) {
  const checkStmt = db.prepare(
    "SELECT value FROM db_meta WHERE key = 'initial_seed_done'"
  );
  if (checkStmt.get()) {
    return 0;
  }

  const markStmt = db.prepare(
    "INSERT OR REPLACE INTO db_meta (key, value) VALUES ('initial_seed_done', 'true')"
  );

  const tx = db.transaction(() => {
    const inserted = seedDatabase(db);
    markStmt.run();
    return inserted;
  });

  return tx();
}

if (require.main === module) {
  const config = getConfig();
  const db = openDatabase(config.dbPath);
  try {
    runMigrations(db);
    const inserted = seedDatabase(db);
    db.prepare(
      "INSERT OR REPLACE INTO db_meta (key, value) VALUES ('initial_seed_done', 'true')"
    ).run();
    console.log(`Seed complete. Inserted ${inserted} new sample record(s).`);
  } finally {
    db.close();
  }
}

module.exports = { SAMPLE_EQUIPMENT, seedDatabase, seedOnceIfNeeded };
