-- 0001_init — شمای نخستین مرکز دادهٔ تنخواه‌گردان (دی ۱۴۰۵)
-- سندها: ستون‌های تخت برای پرس‌وجو و گزارش + raw برای هم‌ارزی کامل با مدل برنامهٔ PWA

CREATE TABLE funds (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'central' CHECK (type IN ('central','temp')),
  holder TEXT NOT NULL DEFAULT '',
  deputy TEXT NOT NULL DEFAULT '',
  hakm_no TEXT NOT NULL DEFAULT '',
  cap INTEGER NOT NULL DEFAULT 0 CHECK (cap >= 0),
  period TEXT NOT NULL DEFAULT '',
  valid_to TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE records (
  id TEXT PRIMARY KEY,
  fund_id TEXT NOT NULL REFERENCES funds(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final')),
  accepted INTEGER NOT NULL DEFAULT 1 CHECK (accepted IN (0,1)),
  doc_date TEXT NOT NULL DEFAULT '',
  doc_desc TEXT NOT NULL DEFAULT '',
  doc_category TEXT NOT NULL DEFAULT '0',
  doc_project TEXT NOT NULL DEFAULT '',
  doc_vendor TEXT NOT NULL DEFAULT '',
  doc_vendor_nat_id TEXT NOT NULL DEFAULT '',
  doc_invoice_no TEXT NOT NULL DEFAULT '',
  amount_base INTEGER NOT NULL DEFAULT 0,
  vat INTEGER NOT NULL DEFAULT 0,
  amount_total INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'rial',
  pay_method TEXT NOT NULL DEFAULT 'bank',
  requester TEXT NOT NULL DEFAULT '',
  approver TEXT NOT NULL DEFAULT '',
  personal_auth TEXT NOT NULL DEFAULT '',
  cash_reason TEXT NOT NULL DEFAULT '',
  emergency INTEGER NOT NULL DEFAULT 0 CHECK (emergency IN (0,1)),
  emergency_note TEXT NOT NULL DEFAULT '',
  alt_note TEXT NOT NULL DEFAULT '',
  alt_confirm INTEGER NOT NULL DEFAULT 0 CHECK (alt_confirm IN (0,1)),
  cond_note TEXT NOT NULL DEFAULT '',
  open_name TEXT NOT NULL DEFAULT '',
  open_amount INTEGER NOT NULL DEFAULT 0,
  open_reason TEXT NOT NULL DEFAULT '',
  open_due TEXT NOT NULL DEFAULT '',
  sign_holder TEXT NOT NULL DEFAULT '',
  sign_activity TEXT NOT NULL DEFAULT '',
  sign_finance TEXT NOT NULL DEFAULT '',
  sign_exceptional TEXT NOT NULL DEFAULT '',
  raw JSON NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_records_fund ON records(fund_id);
CREATE INDEX idx_records_status ON records(status);
CREATE INDEX idx_records_doc_date ON records(doc_date);
CREATE INDEX idx_records_vendor ON records(doc_vendor);

CREATE TABLE record_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('fail','warn','info')),
  ref TEXT NOT NULL DEFAULT '',
  step INTEGER NOT NULL DEFAULT 0,
  msg TEXT NOT NULL DEFAULT '',
  accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0,1)),
  accepted_by TEXT NOT NULL DEFAULT '',
  accepted_at TEXT NOT NULL DEFAULT '',
  UNIQUE (record_id, key)
);
CREATE INDEX idx_checks_record ON record_checks(record_id);
CREATE INDEX idx_checks_accepted ON record_checks(accepted);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_audit_at ON audit_log(at);

CREATE TABLE sync_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  device_id TEXT NOT NULL DEFAULT '',
  funds INTEGER NOT NULL DEFAULT 0,
  records INTEGER NOT NULL DEFAULT 0,
  meta INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT 'ok',
  note TEXT NOT NULL DEFAULT ''
);
