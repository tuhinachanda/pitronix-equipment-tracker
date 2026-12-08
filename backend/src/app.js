const express = require('express');
const cors = require('cors');
const { createEquipmentRouter } = require('./routes/equipment');

/**
 * Create configured Express application.
 * @param {{ db: import('better-sqlite3').Database, corsOrigin?: string }} options
 */
function createApp({ db, corsOrigin = '*' }) {
  const app = express();
  app.disable('x-powered-by');

  const allowedOrigin =
    typeof corsOrigin === 'string' && corsOrigin.includes(',')
      ? corsOrigin
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean)
      : corsOrigin;

  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/equipment', createEquipmentRouter(db));

  // Catch unknown routes with consistent JSON 404.
  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  // Centralized error handler: handle malformed JSON safely and never leak stack traces.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (
      err &&
      (err.type === 'entity.parse.failed' ||
        (err instanceof SyntaxError && err.status === 400))
    ) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }

    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
