'use strict';
/* صندوق‌های تنخواه — CRUD با حفاظت حذف (صندوق دارای سند حذف نمی‌شود) */
const express = require('express');
const store = require('../store');
const { validateFund } = require('../validate');
const { badRequest, notFound, conflict } = require('../errors');

const actorOf = (req) => String(req.get('x-actor') || 'api').slice(0, 120);

module.exports = function funds(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const items = store.listFunds(db, { activeOnly: req.query.active === '1' });
    res.json({ items, count: items.length });
  });

  router.get('/:id', (req, res) => {
    const f = store.getFund(db, req.params.id);
    if (!f) throw notFound('صندوق یافت نشد.');
    res.json(f);
  });

  const upsert = (req, res) => {
    const body = req.body || {};
    if (req.params.id) {
      if (body.id && body.id !== req.params.id) throw badRequest('شناسهٔ صندوق با مسیر نمی‌خواند.');
      body.id = req.params.id;
    }
    const v = validateFund(body);
    if (!v.ok) throw badRequest(v.message);
    const fund = store.upsertFund(db, v.value, actorOf(req));
    res.status(201).json({ ok: true, fund });
  };
  router.post('/', upsert);
  router.put('/:id', upsert);

  router.delete('/:id', (req, res) => {
    if (!store.getFund(db, req.params.id)) throw notFound('صندوق یافت نشد.');
    const r = store.deleteFund(db, req.params.id, actorOf(req));
    if (!r.ok) throw conflict(`این صندوق ${r.records} سند دارد؛ اسناد را منتقل یا حذف کنید، یا صندوق را با PUT و archived:true آرشیو کنید.`);
    res.status(204).end();
  });

  return router;
};
