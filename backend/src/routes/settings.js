'use strict';
/* تنظیمات — خواندن/نوشتن key/value؛ کلید AI هرگز روی سرور ذخیره نمی‌شود */
const express = require('express');
const store = require('../store');
const { badRequest } = require('../errors');
const { tx } = require('../db');

const actorOf = (req) => String(req.get('x-actor') || 'api').slice(0, 120);

module.exports = function settings(db) {
  const router = express.Router();

  router.get('/', (req, res) => res.json({ settings: store.getSettings(db) }));

  router.put('/', (req, res) => {
    const body = req.body || {};
    if (typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
      throw badRequest('بدنه باید یک شیء غیرخالی {key: value} باشد.');
    }
    const saved = tx(db, () => {
      let n = 0;
      for (const k of Object.keys(body)) { store.putSetting(db, k, body[k], actorOf(req)); n++; }
      return n;
    });
    res.json({ ok: true, saved, settings: store.getSettings(db) });
  });

  return router;
};
