'use strict';
/* سیم‌کشی Express — لاگ، CORS، احراز هویت، روت‌ها و مدیریت خطا */
const express = require('express');
const { requireApiKey } = require('./auth');
const { HttpError } = require('./errors');
const { version } = require('../package.json');

const routes = {
  records: require('./routes/records'),
  funds: require('./routes/funds'),
  settings: require('./routes/settings'),
  reports: require('./routes/reports'),
  sync: require('./routes/sync'),
  audit: require('./routes/audit')
};

function createApp({ db, config }) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });

  if (config.corsOrigin) {
    app.use((req, res, next) => {
      res.set('Access-Control-Allow-Origin', config.corsOrigin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Headers', 'Content-Type, X-Api-Key, X-Actor');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') return res.status(204).end();
      next();
    });
  }

  app.use(express.json({ limit: '4mb' }));

  app.use((req, res, next) => {
    const t0 = Date.now();
    res.on('finish', () => {
      if (config.logLevel !== 'silent') {
        console.log(JSON.stringify({ at: new Date().toISOString(), method: req.method,
          path: req.originalUrl, status: res.statusCode, ms: Date.now() - t0 }));
      }
    });
    next();
  });

  /* سلامت — بدون احراز هویت (برای پروب‌های زیرساخت) */
  app.get('/api/health', (req, res) => res.json({ ok: true, service: 'capitalist-api', version, time: new Date().toISOString() }));

  app.use('/api', requireApiKey(config));
  app.use('/api/records', routes.records(db));
  app.use('/api/funds', routes.funds(db));
  app.use('/api/settings', routes.settings(db));
  app.use('/api/reports', routes.reports(db));
  app.use('/api/sync', routes.sync(db));
  app.use('/api/audit', routes.audit(db));

  app.use((req, res) => res.status(404).json({ error: 'not_found', message: 'مسیر مورد نظر وجود ندارد.' }));

  app.use((err, req, res, next) => {
    const status = err instanceof HttpError ? err.status
      : (err.type === 'entity.parse.failed' ? 400 : (err.status || 500));
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: err.code || 'error',
      message: status >= 500 && !(err instanceof HttpError) ? 'خطای داخلی سرور' : (err.message || 'خطا')
    });
  });

  return app;
}

module.exports = { createApp };
