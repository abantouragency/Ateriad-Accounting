'use strict';
/* دیتابیس — SQLite (node:sqlite) + مایگریشن‌های نسخه‌ای + رد پا */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDatabase(dbPath) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  return db;
}

/* مایگریشن‌ها: فایل‌های database/migrations/NNNN_name.sql به ترتیب نام، یک‌بار برای هر id */
function migrate(db, migrationsDir) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const applied = new Set(db.prepare('SELECT id FROM schema_migrations').all().map(r => r.id));
  let files;
  try { files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort(); }
  catch (e) { throw new Error('پوشهٔ مایگریشن در دسترس نیست: ' + migrationsDir); }
  for (const f of files) {
    const id = f.replace(/\.sql$/, '');
    if (applied.has(id)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, f), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(id, Date.now());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error('اجرای مایگریشن ' + id + ' ناموفق بود: ' + e.message);
    }
  }
  return files.map(f => f.replace(/\.sql$/, ''));
}

/* رد پای تغییرات — هر نوشتن مهم یک ردیف */
function audit(db, { actor = 'system', action, entity = '', entityId = '', detail = '' }) {
  db.prepare('INSERT INTO audit_log (at, actor, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?, ?)')
    .run(Date.now(), actor, String(action), String(entity), String(entityId), String(detail));
}

function tx(db, fn) {
  db.exec('BEGIN');
  try { const out = fn(); db.exec('COMMIT'); return out; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

module.exports = { openDatabase, migrate, audit, tx };
