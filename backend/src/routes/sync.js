'use strict';
/* همگام‌سازی — دریافت پشتیبان کامل PWA (همه‌یا‌هیچ) و بازگرداندن تغییرات از یک زمان */
const express = require('express');
const store = require('../store');
const { validateFund, validateRecord, validateSyncPayload } = require('../validate');
const { badRequest } = require('../errors');
const { tx, audit } = require('../db');

const actorOf = (req) => String(req.get('x-actor') || 'api').slice(0, 120);

module.exports = function sync(db) {
  const router = express.Router();

  /* POST — بدنهٔ هم‌ارز با خروجی «پشتیبان» برنامه: {v, app, funds[], records[], meta{}, settings{}} */
  router.post('/', (req, res) => {
    const p = req.body || {};
    const v = validateSyncPayload(p);
    if (!v.ok) throw badRequest(v.message);
    const actor = actorOf(req);
    const result = tx(db, () => {
      let checks = 0;
      p.funds.forEach(f => {
        const vf = validateFund(f);
        if (!vf.ok) throw badRequest('صندوق «' + ((f && f.id) || '?') + '» نامعتبر است: ' + vf.message);
        store.upsertFund(db, vf.value, actor, { skipAudit: true });
      });
      p.records.forEach(r => {
        const vr = validateRecord(r);
        if (!vr.ok) throw badRequest('سند «' + ((r && r.id) || '?') + '» نامعتبر است: ' + vr.message);
        if (!store.fundExists(db, vr.value.fundId)) throw badRequest('سند «' + vr.value.id + '» به صندوق ثبت‌نشده اشاره می‌کند.');
        store.upsertRecord(db, vr.value, actor, { skipAudit: true });
        checks += Array.isArray(vr.value.checks) ? vr.value.checks.length : 0;
      });
      const metaKeys = Object.keys(p.meta || {});
      metaKeys.forEach(k => store.setMeta(db, k, p.meta[k], actor));
      let settings = 0;
      if (p.settings && typeof p.settings === 'object') {
        for (const k of Object.keys(p.settings)) {
          if (k === 'aiKey') continue; /* کلید AI هرگز وارد سرور نمی‌شود */
          store.putSetting(db, k, p.settings[k], actor);
          settings++;
        }
      }
      const info = db.prepare('INSERT INTO sync_batches (at, device_id, funds, records, meta, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(Date.now(), String(p.deviceId || '').slice(0, 120), p.funds.length, p.records.length,
          metaKeys.length, 'ok', String(p.exportedAt || '').slice(0, 60));
      audit(db, { actor, action: 'sync', entity: 'backup', entityId: String(info.lastInsertRowid),
        detail: `funds=${p.funds.length} records=${p.records.length} checks=${checks} meta=${metaKeys.length} settings=${settings}` });
      return { funds: p.funds.length, records: p.records.length, checks, meta: metaKeys.length, settings,
        batchId: Number(info.lastInsertRowid) };
    });
    res.status(201).json({ ok: true, received: result, at: Date.now() });
  });

  /* GET — تغییرات از یک زمان (میلی‌ثانیه) برای پول آیندهٔ برنامه */
  router.get('/', (req, res) => {
    const since = Number(req.query.since) || 0;
    const funds = store.listFunds(db).filter(f => (f.updatedAt || 0) >= since);
    const recRows = db.prepare('SELECT id FROM records WHERE updated_at >= ? ORDER BY doc_date DESC').all(since);
    const records = recRows.map(r => store.getRecord(db, r.id));
    res.json({ funds, records, meta: store.allMeta(db), settings: store.getSettings(db), at: Date.now() });
  });

  return router;
};
