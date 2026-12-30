'use strict';
/* گزارش رخدادها — خواندن رد پا و ثبت رویداد بیرونی */
const express = require('express');
const { audit } = require('../db');
const { badRequest } = require('../errors');

const actorOf = (req) => String(req.get('x-actor') || 'api').slice(0, 120);

module.exports = function auditRoutes(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const where = []; const params = [];
    if (req.query.entity) { where.push('entity = ?'); params.push(String(req.query.entity).slice(0, 60)); }
    if (req.query.entityId) { where.push('entity_id = ?'); params.push(String(req.query.entityId).slice(0, 64)); }
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 1000);
    const items = db.prepare('SELECT id, at, actor, action, entity, entity_id AS entityId, detail FROM audit_log' +
      (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY id DESC LIMIT ?').all(...params, limit);
    res.json({ items, count: items.length });
  });

  router.post('/', (req, res) => {
    const { action, entity, entityId, detail } = req.body || {};
    if (!action) throw badRequest('action الزامی است.');
    audit(db, { actor: actorOf(req), action: String(action).slice(0, 120), entity: String(entity || '').slice(0, 60),
      entityId: String(entityId || '').slice(0, 64), detail: String(detail || '').slice(0, 500) });
    res.status(201).json({ ok: true });
  });

  return router;
};
