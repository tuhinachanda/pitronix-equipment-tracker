const { getConfig } = require('./config');
const { openDatabase } = require('./db/connection');
const { runMigrations } = require('./db/migrate');
const { seedOnceIfNeeded } = require('./db/seed');
const { createApp } = require('./app');

function startServer() {
  const config = getConfig();
  const db = openDatabase(config.dbPath);

  runMigrations(db);
  if (config.autoSeed) {
    seedOnceIfNeeded(db);
  }

  const app = createApp({ db, corsOrigin: config.corsOrigin });
  const server = app.listen(config.port, () => {
    console.log(
      `Equipment Tracker API listening on http://localhost:${config.port}`
    );
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { app, server, db };
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
