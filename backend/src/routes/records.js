'use strict';
/* اسناد هزینه — CRUD + پذیرش مورد انطباق با نام مجوزدهنده */
const express = require('express');
const store = require('../store');
const { validateRecord } = require('../validate');
const { badRequest, notFound } = require('../errors');

const actorOf = (req) => String(req.get('x-actor') || 'api').slice(0, 120);

module.exports = function records(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const items = store.listRecords(db, {
      fundId: String(req.query.fundId || ''),
      status: String(req.query.status || ''),
      q: String(req.query.q || '').slice(0, 100),
      limit: req.query.limit
    });
    res.json({ items, count: items.length });
  });

  router.get('/:id', (req, res) => {
    const r = store.getRecord(db, req.params.id);
    if (!r) throw notFound('سند یافت نشد.');
    res.json(r);
  });

  const upsert = (req, res) => {
    const body = req.body || {};
    if (req.params.id) {
      if (body.id && body.id !== req.params.id) throw badRequest('شناسهٔ سند با مسیر نمی‌خواند.');
      body.id = req.params.id;
    }
    const v = validateRecord(body);
    if (!v.ok) throw badRequest(v.message);
    if (!store.fundExists(db, v.value.fundId)) throw badRequest('صندوق اشاره‌شده ثبت نشده است.');
    const rec = store.upsertRecord(db, v.value, actorOf(req));
    res.status(201).json({ ok: true, record: rec });
  };
  router.post('/', upsert);
  router.put('/:id', upsert);

  router.delete('/:id', (req, res) => {
    if (!store.getRecord(db, req.params.id)) throw notFound('سند یافت نشد.');
    store.deleteRecord(db, req.params.id, actorOf(req));
    res.status(204).end();
  });

  router.post('/:id/accept', (req, res) => {
    const { key, by, note } = req.body || {};
    if (!key) throw badRequest('کلید مورد انطباق (key) الزامی است.');
    if (!String(by || '').trim()) throw badRequest('نام پذیرنده (by) الزامی است — بدون نام مجوزدهنده، پذیرش ثبت نمی‌شود.');
    if (!store.getRecord(db, req.params.id)) throw notFound('سند یافت نشد.');
    const check = store.acceptCheck(db, req.params.id, String(key), String(by), String(note || ''), actorOf(req));
    if (!check) throw notFound('مورد انطباق با این کلید روی سند نیست.');
    res.json({ ok: true, check });
  });

  return router;
};
