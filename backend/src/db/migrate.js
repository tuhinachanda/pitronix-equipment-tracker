const fs = require('fs');
const path = require('path');
const { getConfig } = require('../config');
const { openDatabase } = require('./connection');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Apply all pending SQL migrations in lexical order.
 * @param {import('better-sqlite3').Database} db
 */
function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const isAppliedStmt = db.prepare(
    'SELECT 1 FROM schema_migrations WHERE id = ?'
  );
  const recordAppliedStmt = db.prepare(
    'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)'
  );

  for (const file of files) {
    if (isAppliedStmt.get(file)) {
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const apply = db.transaction(() => {
      db.exec(sql);
      recordAppliedStmt.run(file, new Date().toISOString());
    });
    apply();
  }
}

if (require.main === module) {
  const config = getConfig();
  const db = openDatabase(config.dbPath);
  try {
    runMigrations(db);
    console.log(`Migrations applied successfully (${config.dbPath}).`);
  } finally {
    db.close();
  }
}

module.exports = { runMigrations };
