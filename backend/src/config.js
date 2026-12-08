const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function getConfig() {
  const port = Number(process.env.PORT) || 3001;
  const dbPathRaw = process.env.DB_PATH || './data/equipment.db';
  const dbPath =
    dbPathRaw === ':memory:'
      ? ':memory:'
      : path.resolve(__dirname, '..', dbPathRaw);

  return {
    port,
    dbPath,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    autoSeed: process.env.AUTO_SEED !== 'false',
  };
}

module.exports = { getConfig };
