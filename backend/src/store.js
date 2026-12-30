'use strict';
/* لایهٔ دسترسی به داده — تنها نقطهٔ نوشتن SQL؛ خروجی هم‌ارز با مدل برنامهٔ PWA */
const { audit } = require('./db');
const { badRequest } = require('./errors');
const { str, toInt } = require('./validate');

const FUND_COLS = 'id, code, title, type, holder, deputy, hakm_no AS hakmNo, cap, period, valid_to AS validTo, place, archived, created_at AS createdAt, updated_at AS updatedAt';
const REC_COLS = 'id, fund_id, status, accepted, raw, created_at, updated_at';

/* ---------- تبدیل سطر به شیء ---------- */
function fundFromRow(row) {
  if (!row) return null;
  return { id: row.id, code: row.code, title: row.title, type: row.type, holder: row.holder,
    deputy: row.deputy, hakmNo: row.hakmNo, cap: row.cap, period: row.period, validTo: row.validTo,
    place: row.place, archived: !!row.archived, createdAt: row.createdAt, updatedAt: row.updatedAt };
}
function checksOf(db, id) {
  return db.prepare('SELECT key, level, ref, step, accepted, accepted_by AS by, accepted_at AS at, msg FROM record_checks WHERE record_id = ? ORDER BY id')
    .all(id)
    .map(c => ({ key: c.key, level: c.level, ref: c.ref, step: c.step, accepted: !!c.accepted, by: c.by, at: c.at, msg: c.msg }));
}
function recordFromRow(db, row) {
  if (!row) return null;
  let rec = {};
  try { rec = JSON.parse(row.raw) || {}; } catch (e) { rec = {}; }
  rec.id = row.id; rec.fundId = row.fund_id; rec.status = row.status; rec.accepted = !!row.accepted;
  rec.createdAt = row.created_at; rec.updatedAt = row.updated_at;
  rec.checks = checksOf(db, row.id);
  return rec;
}

/* ---------- صندوق‌ها ---------- */
function upsertFund(db, fund, actor = 'api', opts = {}) {
  const now = Date.now();
  const createdAt = Number(fund.createdAt) || now;
  db.prepare(`INSERT INTO funds (id, code, title, type, holder, deputy, hakm_no, cap, period, valid_to, place, archived, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET code = excluded.code, title = excluded.title, type = excluded.type,
        holder = excluded.holder, deputy = excluded.deputy, hakm_no = excluded.hakm_no, cap = excluded.cap,
        period = excluded.period, valid_to = excluded.valid_to, place = excluded.place,
        archived = excluded.archived, updated_at = excluded.updated_at`)
    .run(fund.id, fund.code || '', fund.title, fund.type || 'central', fund.holder || '', fund.deputy || '',
      fund.hakmNo || '', Number(fund.cap) || 0, fund.period || '', fund.validTo || '', fund.place || '',
      fund.archived ? 1 : 0, createdAt, now);
  if (!opts.skipAudit) audit(db, { actor, action: 'fund.upsert', entity: 'fund', entityId: fund.id, detail: fund.title });
  return getFund(db, fund.id);
}
function getFund(db, id) { return fundFromRow(db.prepare('SELECT ' + FUND_COLS + ' FROM funds WHERE id = ?').get(id)); }
function listFunds(db, { activeOnly = false } = {}) {
  return db.prepare('SELECT ' + FUND_COLS + ' FROM funds' + (activeOnly ? ' WHERE archived = 0' : '') + ' ORDER BY archived, created_at')
    .all().map(fundFromRow);
}
function fundExists(db, id) { return !!db.prepare('SELECT 1 FROM funds WHERE id = ?').get(id); }
function deleteFund(db, id, actor = 'api') {
  const n = db.prepare('SELECT COUNT(*) c FROM records WHERE fund_id = ?').get(id).c;
  if (n > 0) return { ok: false, records: n };
  db.prepare('DELETE FROM funds WHERE id = ?').run(id);
  audit(db, { actor, action: 'fund.delete', entity: 'fund', entityId: id, detail: '' });
  return { ok: true, records: 0 };
}

/* ---------- سند هزینه ---------- */
function upsertRecord(db, rec, actor = 'api', opts = {}) {
  const now = Date.now();
  const createdAt = Number(rec.createdAt) || now;
  const doc = rec.doc || {}, pay = rec.pay || {}, docs = rec.docs || {}, open = rec.open || {}, sign = rec.sign || {};
  /* raw = لحظهٔ کامل سند به‌جز checks (که در جدول خودش نرمال ذخیره می‌شود) */
  const raw = JSON.stringify(Object.assign({}, rec, {
    checks: undefined, id: undefined, fundId: undefined, status: undefined,
    accepted: undefined, createdAt: undefined, updatedAt: undefined
  }));
  db.prepare(`INSERT INTO records (id, fund_id, status, accepted, doc_date, doc_desc, doc_category, doc_project,
      doc_vendor, doc_vendor_nat_id, doc_invoice_no, amount_base, vat, amount_total, currency, pay_method, requester,
      approver, personal_auth, cash_reason, emergency, emergency_note, alt_note, alt_confirm, cond_note, open_name,
      open_amount, open_reason, open_due, sign_holder, sign_activity, sign_finance, sign_exceptional, raw, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET fund_id = excluded.fund_id, status = excluded.status, accepted = excluded.accepted,
      doc_date = excluded.doc_date, doc_desc = excluded.doc_desc, doc_category = excluded.doc_category, doc_project = excluded.doc_project,
      doc_vendor = excluded.doc_vendor, doc_vendor_nat_id = excluded.doc_vendor_nat_id, doc_invoice_no = excluded.doc_invoice_no,
      amount_base = excluded.amount_base, vat = excluded.vat, amount_total = excluded.amount_total, currency = excluded.currency,
      pay_method = excluded.pay_method, requester = excluded.requester, approver = excluded.approver,
      personal_auth = excluded.personal_auth, cash_reason = excluded.cash_reason, emergency = excluded.emergency,
      emergency_note = excluded.emergency_note, alt_note = excluded.alt_note, alt_confirm = excluded.alt_confirm,
      cond_note = excluded.cond_note, open_name = excluded.open_name, open_amount = excluded.open_amount,
      open_reason = excluded.open_reason, open_due = excluded.open_due, sign_holder = excluded.sign_holder,
      sign_activity = excluded.sign_activity, sign_finance = excluded.sign_finance, sign_exceptional = excluded.sign_exceptional,
      raw = excluded.raw, updated_at = excluded.updated_at`)
    .run(rec.id, rec.fundId, rec.status || 'draft', rec.accepted === false ? 0 : 1,
      str(doc.date, 20), str(doc.desc, 2000), str(doc.category, 8), str(doc.project, 200),
      str(doc.vendor, 200), str(doc.vendorNatId, 20), str(doc.invoiceNo, 60),
      toInt(doc.amountBase), toInt(doc.vat), toInt(doc.amountTotal), str(doc.currency, 12) || 'rial',
      str(pay.method, 20) || 'bank', str(pay.requester, 120), str(pay.approver, 120),
      str(pay.personalAuth, 120), str(pay.cashReason, 500), pay.emergency ? 1 : 0, str(pay.emergencyNote, 500),
      str(docs.altNote, 500), docs.altConfirm ? 1 : 0, str(docs.condNote, 500),
      str(open.name, 200), toInt(open.amount), str(open.reason, 500), str(open.due, 20),
      str(sign.holder, 120), str(sign.activity, 120), str(sign.finance, 120), str(sign.exceptional, 120),
      raw, createdAt, now);
  db.prepare('DELETE FROM record_checks WHERE record_id = ?').run(rec.id);
  const checks = Array.isArray(rec.checks) ? rec.checks : [];
  for (const c of checks) {
    db.prepare(`INSERT INTO record_checks (record_id, key, level, ref, step, msg, accepted, accepted_by, accepted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(record_id, key) DO UPDATE SET level = excluded.level, ref = excluded.ref, step = excluded.step,
          msg = excluded.msg, accepted = excluded.accepted, accepted_by = excluded.accepted_by, accepted_at = excluded.accepted_at`)
      .run(rec.id, str(c.key, 200), c.level || 'info', str(c.ref, 60), toInt(c.step), str(c.msg, 2000),
        c.accepted ? 1 : 0, str(c.by || c.acceptedBy, 120), str(c.at, 20));
  }
  if (!opts.skipAudit) audit(db, { actor, action: 'record.upsert', entity: 'record', entityId: rec.id, detail: str(doc.desc, 120) });
  return getRecord(db, rec.id);
}
function getRecord(db, id) { return recordFromRow(db, db.prepare('SELECT ' + REC_COLS + ' FROM records WHERE id = ?').get(id)); }
function listRecords(db, { fundId = '', status = '', q = '', limit } = {}) {
  const where = []; const params = [];
  if (fundId) { where.push('fund_id = ?'); params.push(fundId); }
  if (status && status !== 'all') { where.push('status = ?'); params.push(status); }
  if (q) { const like = '%' + q + '%'; where.push('(doc_desc LIKE ? OR doc_vendor LIKE ? OR doc_invoice_no LIKE ?)'); params.push(like, like, like); }
  params.push(Math.min(Math.max(parseInt(limit, 10) || 200, 1), 1000));
  return db.prepare('SELECT ' + REC_COLS + ' FROM records' + (where.length ? ' WHERE ' + where.join(' AND ') : '') +
    ' ORDER BY doc_date DESC, updated_at DESC LIMIT ?').all(...params).map(r => recordFromRow(db, r));
}
function deleteRecord(db, id, actor = 'api') {
  db.prepare('DELETE FROM records WHERE id = ?').run(id);
  audit(db, { actor, action: 'record.delete', entity: 'record', entityId: id, detail: '' });
}
/* پذیرش مورد انطباق با نام مجوزدهنده — هم‌ارز با مسیر «تیک قبول + نام» در برنامه */
function acceptCheck(db, recordId, key, by, note, actor = 'api') {
  const res = db.prepare('UPDATE record_checks SET accepted = 1, accepted_by = ?, accepted_at = ? WHERE record_id = ? AND key = ?')
    .run(String(by), String(Date.now()), recordId, String(key));
  if (!res.changes) return null;
  db.prepare('UPDATE records SET updated_at = ? WHERE id = ?').run(Date.now(), recordId);
  audit(db, { actor, action: 'record.accept', entity: 'record', entityId: recordId,
    detail: 'key=' + String(key) + (note ? ' — ' + String(note).slice(0, 200) : '') });
  return checksOf(db, recordId).find(c => c.key === String(key)) || null;
}

/* ---------- متادیتا (تسویه، گزارش ماهانه و…) ---------- */
function setMeta(db, key, value, actor = 'api') {
  db.prepare(`INSERT INTO meta (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(String(key), JSON.stringify(value === undefined ? null : value), Date.now());
}
function getMeta(db, key) {
  const r = db.prepare('SELECT value FROM meta WHERE key = ?').get(String(key));
  if (!r) return null;
  try { return JSON.parse(r.value); } catch (e) { return null; }
}
function allMeta(db) {
  const o = {};
  db.prepare('SELECT key, value FROM meta').all().forEach(r => { try { o[r.key] = JSON.parse(r.value); } catch (e) { o[r.key] = null; } });
  return o;
}

/* ---------- تنظیمات ---------- */
const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;
function getSettings(db) {
  const o = {};
  db.prepare('SELECT key, value FROM settings').all().forEach(r => { try { o[r.key] = JSON.parse(r.value); } catch (e) { o[r.key] = null; } });
  return o;
}
function putSetting(db, key, value, actor = 'api') {
  if (!KEY_RE.test(String(key))) throw badRequest('نام تنظیم نامعتبر است: ' + String(key).slice(0, 64));
  if (key === 'aiKey') throw badRequest('ذخیرهٔ کلید سرویس AI روی سرور مجاز نیست (سیاست حریم خصوصی سامانه).');
  db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(String(key), JSON.stringify(value === undefined ? null : value), Date.now());
}

/* ---------- نرمال‌سازی نام (هم‌ارز normName برنامه) ---------- */
function normName(s) {
  return String(s || '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

module.exports = {
  upsertFund, getFund, listFunds, fundExists, deleteFund,
  upsertRecord, getRecord, listRecords, deleteRecord, acceptCheck,
  setMeta, getMeta, allMeta, getSettings, putSetting, normName
};
