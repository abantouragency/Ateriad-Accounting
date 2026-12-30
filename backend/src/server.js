'use strict';
/* نقطهٔ ورود — بازکردن دیتابیس، اعمال مایگریشن‌ها و گوش‌دادن */
const { loadConfig } = require('./config');
const { openDatabase, migrate } = require('./db');
const { createApp } = require('./app');

const config = loadConfig();
const db = openDatabase(config.dbPath);
const applied = migrate(db, config.migrationsDir);
const app = createApp({ db, config });

app.listen(config.port, () => {
  console.log(JSON.stringify({ at: new Date().toISOString(), msg: 'capitalist-api listening',
    port: config.port, db: config.dbPath, migrations: applied.length,
    auth: config.authEnabled ? 'api-key' : 'disabled' }));
  if (!config.authEnabled) console.warn('هشدار: API_KEY تنظیم نشده؛ احراز هویت خاموش است (فقط برای توسعه).');
});
