'use strict';
/* پیکربندی — همه‌چیز از متغیرهای محیط؛ بدون مقادیر پنهان در کد */
const path = require('node:path');

function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT || '8080', 10);
  const dbPath = env.DB_PATH || path.join(__dirname, '..', 'data', 'capitalist.db');
  const migrationsDir = env.MIGRATIONS_DIR || path.join(__dirname, '..', '..', 'database', 'migrations');
  const apiKey = env.API_KEY || '';
  const corsOrigin = env.CORS_ORIGIN || '';
  const logLevel = env.LOG_LEVEL || 'info';
  return {
    port: Number.isFinite(port) && port > 0 ? port : 8080,
    dbPath,
    migrationsDir,
    apiKey,
    corsOrigin,
    logLevel,
    authEnabled: apiKey.length > 0
  };
}

module.exports = { loadConfig };
