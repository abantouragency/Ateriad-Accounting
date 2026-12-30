'use strict';
/* اعتبارسنجی ورودی‌ها — مرز اعتماد؛ هر بدنهٔ بیرونی قبل از لایهٔ ذخیره‌سازی */
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const LEVELS = ['fail', 'warn', 'info'];

function str(v, max = 500) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'string' ? v : String(v);
  return s.length > max ? s.slice(0, max) : s;
}
function toInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

/* ---------- صندوق ---------- */
function validateFund(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return { ok: false, message: 'بدنهٔ صندوق نامعتبر است.' };
  const errors = [];
  const id = String(f.id || '');
  if (!ID_RE.test(id)) errors.push('شناسهٔ صندوق نامعتبر است (تا ۶۴ نویسه: حروف لاتین، عدد، - و _).');
  const title = str(f.title, 200);
  if (!title.trim()) errors.push('عنوان صندوق الزامی است.');
  if (f.type && !['central', 'temp'].includes(f.type)) errors.push('نوع صندوق فقط central یا temp است.');
  const cap = toInt(f.cap);
  if (cap < 0) errors.push('سقف صندوق منفی نیست.');
  if (errors.length) return { ok: false, message: errors.join(' ') };
  return { ok: true, value: {
    id, code: str(f.code, 40), title, type: f.type || 'central', holder: str(f.holder, 120),
    deputy: str(f.deputy, 120), hakmNo: str(f.hakmNo, 60), cap, period: str(f.period, 120),
    validTo: str(f.validTo, 20), place: str(f.place, 120), archived: f.archived ? 1 : 0,
    createdAt: Number(f.createdAt) || Date.now()
  } };
}

/* ---------- سند ---------- */
function validateRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, message: 'بدنهٔ سند نامعتبر است.' };
  const errors = [];
  const id = String(r.id || '');
  if (!ID_RE.test(id)) errors.push('شناسهٔ سند نامعتبر است (تا ۶۴ نویسه: حروف لاتین، عدد، - و _).');
  const fundId = String(r.fundId || '');
  if (!ID_RE.test(fundId)) errors.push('شناسهٔ صندوق (fundId) الزامی است.');
  const doc = (r.doc && typeof r.doc === 'object') ? r.doc : {};
  if (toInt(doc.amountBase) < 0) errors.push('مبلغ پایه منفی نیست.');
  if (toInt(doc.amountTotal) < 0) errors.push('مبلغ کل منفی نیست.');
  const checks = Array.isArray(r.checks) ? r.checks : [];
  for (const c of checks) {
    if (!c || typeof c !== 'object') { errors.push('مورد انطباق نامعتبر است.'); break; }
    if (c.level && !LEVELS.includes(c.level)) { errors.push('سطح مورد انطباق فقط fail، warn یا info است.'); break; }
  }
  if (errors.length) return { ok: false, message: errors.join(' ') };
  return { ok: true, value: Object.assign({}, r, {
    id, fundId, status: r.status === 'final' ? 'final' : 'draft', accepted: r.accepted !== false
  }) };
}

/* ---------- بدنهٔ همگام‌سازی (پشتیبان PWA نسخهٔ ۲) ---------- */
function validateSyncPayload(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, message: 'بدنهٔ همگام‌سازی نامعتبر است.' };
  if (!Array.isArray(p.funds) || !Array.isArray(p.records)) return { ok: false, message: 'فیلدهای funds و records باید آرایه باشند.' };
  if (p.app && p.app !== 'atryad-tanx') return { ok: false, message: 'بدنهٔ پشتیبان از سامانهٔ دیگری است؛ فقط خروجی پشتیبان تنخواه‌گردان پذیرفته می‌شود.' };
  if (p.v !== undefined && p.v !== null && Number(p.v) < 2) return { ok: false, message: 'نسخهٔ پشتیبان قدیمی است؛ از برنامهٔ نسخهٔ ۲ خروجی بگیرید.' };
  if (p.funds.length > 2000 || p.records.length > 20000) return { ok: false, message: 'حجم پشتیبان بیش از حد مجاز است.' };
  return { ok: true };
}

module.exports = { ID_RE, str, toInt, validateFund, validateRecord, validateSyncPayload };
