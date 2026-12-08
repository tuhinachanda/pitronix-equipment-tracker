const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

/**
 * Open a SQLite connection and configure safe defaults.
 * @param {string} dbPath
 * @returns {import('better-sqlite3').Database}
 */
function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  db.pragma('foreign_keys = ON');
  return db;
}

module.exports = { openDatabase };
