'use strict';
/* گزارش‌ها — جمع‌بندی، تسویه صندوق، موارد هشدار/عدم انطباق (پذیرفته‌شده / در انتظار) */
const express = require('express');
const store = require('../store');
const { notFound } = require('../errors');

module.exports = function reports(db) {
  const router = express.Router();

  router.get('/summary', (req, res) => {
    const fundsTotal = db.prepare('SELECT COUNT(*) c FROM funds').get().c;
    const fundsActive = db.prepare('SELECT COUNT(*) c FROM funds WHERE archived = 0').get().c;
    const byStatus = {};
    db.prepare('SELECT status, COUNT(*) c FROM records GROUP BY status').all().forEach(r => { byStatus[r.status] = r.c; });
    const checksAccepted = db.prepare("SELECT COUNT(*) c FROM record_checks WHERE accepted = 1 AND level IN ('fail','warn')").get().c;
    const checksPending = db.prepare("SELECT COUNT(*) c FROM record_checks WHERE accepted = 0 AND level IN ('fail','warn')").get().c;
    const spent = db.prepare("SELECT COALESCE(SUM(amount_total), 0) s FROM records WHERE status = 'final' AND accepted = 1").get().s;
    const lastSync = db.prepare('SELECT id, at, device_id AS deviceId, funds, records, meta, result, note FROM sync_batches ORDER BY id DESC LIMIT 1').get() || null;
    res.json({ funds: { total: fundsTotal, active: fundsActive }, records: byStatus,
      checks: { accepted: checksAccepted, pending: checksPending }, spent, lastSync, generatedAt: new Date().toISOString() });
  });

  /* صورت‌وضعیت صندوق — هم‌ارز settlementOf برنامه */
  router.get('/settlement/:fundId', (req, res) => {
    const fund = store.getFund(db, req.params.fundId);
    if (!fund) throw notFound('صندوق یافت نشد.');
    const cap = Number(fund.cap) || 0;
    const settle = Object.assign({ opening: cap, charges: 0, returned: 0, real: 0 }, store.getMeta(db, 'settle_' + fund.id) || {});
    const spent = db.prepare("SELECT COALESCE(SUM(amount_total), 0) s FROM records WHERE fund_id = ? AND status = 'final' AND accepted = 1").get(fund.id).s;
    const gross = (Number(settle.opening) || 0) + (Number(settle.charges) || 0) - (Number(settle.returned) || 0);
    const book = gross - spent;
    const real = Number(settle.real) || 0;
    const health = gross > cap ? 'over' : (cap > 0 && book <= cap * 0.30 ? 'renew' : 'ok');
    res.json({ fund, opening: Number(settle.opening) || 0, charges: Number(settle.charges) || 0,
      returned: Number(settle.returned) || 0, real, gross, spent, book, diff: real - book,
      renew: spent, cap, toCap: cap - (book + spent), ratio: cap > 0 ? book / cap : 0, health });
  });

  /* گزارش هشدار/عدم انطباق — دامنهٔ accepted (پذیرش با نام مجوزدهنده) یا pending (باز) */
  router.get('/exceptions', (req, res) => {
    const scope = req.query.scope === 'pending' ? 'pending' : 'accepted';
    const level = ['fail', 'warn'].includes(req.query.level) ? req.query.level : 'all';
    const fundId = String(req.query.fundId || '');
    const where = ["c.level IN ('fail','warn')", 'c.accepted = ?', "r.status = 'final'", 'r.accepted = 1'];
    const params = [scope === 'accepted' ? 1 : 0];
    if (fundId) { where.push('r.fund_id = ?'); params.push(fundId); }
    if (level !== 'all') { where.push('c.level = ?'); params.push(level); }
    const rows = db.prepare(`SELECT c.key, c.level, c.ref, c.step, c.msg, c.accepted_by AS acceptedBy, c.accepted_at AS acceptedAt,
        r.id AS recId, r.fund_id AS fundId, r.doc_date AS docDate, r.doc_invoice_no AS invoiceNo,
        r.doc_vendor AS vendor, r.doc_desc AS docDesc, r.doc_project AS project, r.amount_total AS amount
      FROM record_checks c JOIN records r ON r.id = c.record_id
      WHERE ${where.join(' AND ')}
      ORDER BY r.doc_date DESC, r.updated_at DESC`).all(...params)
      .map(x => ({ key: x.key, level: x.level, isFail: x.level === 'fail', ref: x.ref, step: x.step, msg: x.msg,
        by: x.acceptedBy, at: x.acceptedAt,
        record: { id: x.recId, fundId: x.fundId, docDate: x.docDate, invoiceNo: x.invoiceNo,
          vendor: x.vendor, desc: x.docDesc, project: x.project, amount: x.amount } }));
    const seen = new Map();
    rows.forEach(x => { if (!seen.has(x.record.id)) seen.set(x.record.id, x.record.amount); });
    const summary = { rows: rows.length, fail: rows.filter(r => r.isFail).length, warn: rows.filter(r => !r.isFail).length,
      records: seen.size, amount: [...seen.values()].reduce((s, v) => s + v, 0) };
    let groups = null;
    if (req.query.group === '1') {
      const gIdx = new Map();
      rows.forEach(x => {
        const gk = store.normName(x.record.vendor) || '—';
        let g = gIdx.get(gk);
        if (!g) { g = { vendor: x.record.vendor || '—', docCount: 0, itemCount: 0, fail: 0, warn: 0, amount: 0, msgs: [], docs: [], _mset: {} };
          gIdx.set(gk, g); }
        let d = g.docs.find(z => z.record.id === x.record.id);
        if (!d) { d = { record: x.record, items: [] }; g.docs.push(d); g.amount += x.record.amount; }
        d.items.push({ key: x.key, level: x.level, ref: x.ref, msg: x.msg, by: x.by, at: x.at });
        g.itemCount++;
        if (x.isFail) g.fail++; else g.warn++;
        const mk = x.level + '|' + x.ref + '|' + x.msg;
        if (!g._mset[mk]) { g._mset[mk] = 1; g.msgs.push({ level: x.level, ref: x.ref, msg: x.msg, isFail: x.isFail }); }
      });
      groups = [...gIdx.values()].map(g => { delete g._mset; g.docCount = g.docs.length; return g; });
    }
    res.json({ scope, level, summary, rows, ...(groups ? { groups } : {}) });
  });

  return router;
};
