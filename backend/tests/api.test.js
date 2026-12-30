'use strict';
/* آزمون‌های API — هر تست با دیتابیس و سرور مستقل روی پورت تصادفی */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { openDatabase, migrate } = require('../src/db');
const { loadConfig } = require('../src/config');
const { createApp } = require('../src/app');

const MIGRATIONS = path.join(__dirname, '..', '..', 'database', 'migrations');

async function start({ apiKey = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capitalist-test-'));
  const dbPath = path.join(dir, 't.db');
  const db = openDatabase(dbPath);
  migrate(db, MIGRATIONS);
  const config = loadConfig({ PORT: '0', DB_PATH: dbPath, API_KEY: apiKey, LOG_LEVEL: 'silent' });
  const app = createApp({ db, config });
  const server = await new Promise(res => { const s = app.listen(0, '127.0.0.1', () => res(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, headers = {}) => {
    const r = await fetch(base + url, {
      method, headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    let data = null;
    try { data = await r.json(); } catch (e) { /* 204 */ }
    return { status: r.status, data };
  };
  return { server, db, call, close: () => new Promise(r => server.close(r)) };
}

const FUND = { id: 'fund_test', code: 'TX-90', title: 'تنخواه آزمایشی', type: 'central', holder: 'نازنین راد', cap: 1000000 };
const DOC = { date: '1405/10/01', desc: 'خرید آزمایشی', category: '3', vendor: 'فروشگاه-sample', invoiceNo: 'INV-1', amountBase: 100000, vat: 10000, amountTotal: 110000, currency: 'rial' };
function record(id, extra = {}) {
  return Object.assign({ id, status: 'final', accepted: true, fundId: 'fund_test',
    doc: { ...DOC }, pay: { method: 'bank', requester: 'رضا محمدی', approver: 'نازنین راد' },
    docs: {}, open: {}, sign: {}, atts: [], checks: [] }, extra);
}

test('سلامت سرویس و اعمال مایگریشن‌ها', async t => {
  const s = await start(); t.after(() => s.close());
  const h = await s.call('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.data.ok, true);
  assert.equal(h.data.service, 'capitalist-api');
  const ids = s.db.prepare('SELECT id FROM schema_migrations').all().map(r => r.id);
  assert.ok(ids.includes('0001_init'));
});

test('CRUD صندوق‌ها', async t => {
  const s = await start(); t.after(() => s.close());
  let r = await s.call('POST', '/api/funds', FUND);
  assert.equal(r.status, 201);
  assert.equal(r.data.fund.id, 'fund_test');
  r = await s.call('GET', '/api/funds');
  assert.equal(r.data.count, 1);
  r = await s.call('POST', '/api/funds', { id: 'bad', title: '', type: 'weird', cap: -1 });
  assert.equal(r.status, 400);
});

test('ثبت، خواندن، جست‌وجو و حذف سند', async t => {
  const s = await start(); t.after(() => s.close());
  await s.call('POST', '/api/funds', FUND);
  let r = await s.call('POST', '/api/records', record('rec-a', { doc: { ...DOC, desc: 'خرید بست کابل' } }));
  assert.equal(r.status, 201);
  assert.equal(r.data.record.id, 'rec-a');
  r = await s.call('GET', '/api/records/rec-a');
  assert.equal(r.data.doc.desc, 'خرید بست کابل');
  r = await s.call('GET', '/api/records?q=' + encodeURIComponent('کابل'));
  assert.equal(r.data.count, 1);
  r = await s.call('GET', '/api/records?q=' + encodeURIComponent('چیز دیگری'));
  assert.equal(r.data.count, 0);
  r = await s.call('DELETE', '/api/records/rec-a');
  assert.equal(r.status, 204);
  r = await s.call('GET', '/api/records/rec-a');
  assert.equal(r.status, 404);
  r = await s.call('POST', '/api/records', record('rec-b', { fundId: 'nope' }));
  assert.equal(r.status, 400);
});

test('پذیرش مورد انطباق با نام مجوزدهنده', async t => {
  const s = await start(); t.after(() => s.close());
  await s.call('POST', '/api/funds', FUND);
  await s.call('POST', '/api/records', record('rec-c', { checks: [
    { key: 'warn|ماده ۵|1', level: 'warn', ref: 'ماده ۵', msg: 'پرداخت نقدی بدون دلیل', step: 1, accepted: false, by: '', at: '' }] }));
  let r = await s.call('POST', '/api/records/rec-c/accept', { key: 'warn|ماده ۵|1', by: 'نازنین راد' });
  assert.equal(r.status, 200);
  assert.equal(r.data.check.accepted, true);
  assert.equal(r.data.check.by, 'نازنین راد');
  r = await s.call('GET', '/api/audit');
  assert.ok(r.data.items.some(a => a.action === 'record.accept'));
  r = await s.call('POST', '/api/records/rec-c/accept', { key: 'nope', by: 'نازنین راد' });
  assert.equal(r.status, 404);
});

test('گزارش هشدار/عدم انطباق — پذیرفته‌شده و در انتظار', async t => {
  const s = await start(); t.after(() => s.close());
  await s.call('POST', '/api/funds', FUND);
  const check = (ref, accepted) => ({ key: (accepted ? 'warn' : 'fail') + '|' + ref + '|1', level: accepted ? 'warn' : 'fail',
    ref, msg: 'پیام ' + ref, step: 1, accepted, by: accepted ? 'نازنین راد' : '', at: accepted ? '1405/10/05' : '' });
  await s.call('POST', '/api/records', record('rec-d', {
    doc: { ...DOC, vendor: 'فروشگاه ابزار آریا', amountBase: 100000, vat: 0, amountTotal: 100000 },
    checks: [check('ماده ۶', true), check('پیوست ۵', false)] }));
  let r = await s.call('GET', '/api/reports/exceptions?scope=accepted');
  assert.equal(r.data.rows.length, 1);
  assert.equal(r.data.rows[0].ref, 'ماده ۶');
  assert.equal(r.data.summary.warn, 1);
  assert.equal(r.data.summary.records, 1);
  assert.equal(r.data.summary.amount, 100000);
  r = await s.call('GET', '/api/reports/exceptions?scope=pending');
  assert.equal(r.data.rows.length, 1);
  assert.equal(r.data.rows[0].ref, 'پیوست ۵');
  r = await s.call('GET', '/api/reports/exceptions?scope=accepted&group=1');
  assert.equal(r.data.groups.length, 1);
  assert.equal(r.data.groups[0].vendor, 'فروشگاه ابزار آریا');
  assert.equal(r.data.groups[0].docCount, 1);
});

test('گزارش تسویه صندوق', async t => {
  const s = await start(); t.after(() => s.close());
  await s.call('POST', '/api/funds', FUND);
  await s.call('POST', '/api/sync', { v: 2, app: 'atryad-tanx', funds: [], records: [],
    meta: { settle_fund_test: { opening: 500000, charges: 100000, returned: 50000, real: 400000 } }, settings: {} });
  await s.call('POST', '/api/records', record('rec-s', { doc: { ...DOC, amountBase: 120000, vat: 0, amountTotal: 120000 } }));
  const r = await s.call('GET', '/api/reports/settlement/fund_test');
  assert.equal(r.status, 200);
  assert.equal(r.data.spent, 120000);
  assert.equal(r.data.gross, 550000);
  assert.equal(r.data.book, 430000);
  assert.equal(r.data.diff, -30000);
  assert.equal(r.data.health, 'ok');
  assert.equal(r.data.toCap, 1000000 - (430000 + 120000));
});

test('همگام‌سازی پشتیبان PWA — همه‌یا‌هیچ و idempotent', async t => {
  const s = await start(); t.after(() => s.close());
  const payload = { v: 2, app: 'atryad-tanx', exportedAt: new Date().toISOString(), date: '1405/10/09', deviceId: 'device-1',
    funds: [FUND], records: [record('sync-1'), record('sync-2')],
    meta: { report_month: { jy: 1405, jm: 9 } },
    settings: { financeName: 'مینا صادقی', aiKey: 'SHOULD-NOT-STORE' } };
  let r = await s.call('POST', '/api/sync', payload);
  assert.equal(r.status, 201);
  assert.equal(r.data.received.records, 2);
  assert.equal(r.data.received.funds, 1);
  r = await s.call('POST', '/api/sync', payload); /* idempotent */
  assert.equal(r.status, 201);
  assert.equal(s.db.prepare('SELECT COUNT(*) c FROM records').get().c, 2);
  assert.equal(s.db.prepare('SELECT COUNT(*) c FROM sync_batches').get().c, 2);
  r = await s.call('GET', '/api/sync?since=0');
  assert.equal(r.data.records.length, 2);
  assert.equal(r.data.meta.report_month.jy, 1405);
  r = await s.call('GET', '/api/settings');
  assert.equal(r.data.settings.financeName, 'مینا صادقی');
  assert.equal(r.data.settings.aiKey, undefined);
  r = await s.call('GET', '/api/reports/summary');
  assert.equal(r.data.records.final, 2);
  r = await s.call('POST', '/api/sync', { v: 2, app: 'atryad-tanx', funds: [], records: 'oops' });
  assert.equal(r.status, 400);
});

test('تنظیمات و ممنوعیت ذخیرهٔ کلید AI', async t => {
  const s = await start(); t.after(() => s.close());
  let r = await s.call('PUT', '/api/settings', { financeName: 'مینا صادقی', defaultFundId: 'fund_x' });
  assert.equal(r.status, 200);
  assert.equal(r.data.saved, 2);
  r = await s.call('PUT', '/api/settings', { aiKey: 'secret' });
  assert.equal(r.status, 400);
  r = await s.call('GET', '/api/settings');
  assert.equal(r.data.settings.financeName, 'مینا صادقی');
});

test('کنترل دسترسی با کلید API', async t => {
  const s = await start({ apiKey: 'secret-key' }); t.after(() => s.close());
  let r = await s.call('GET', '/api/health');
  assert.equal(r.status, 200); /* سلامت همیشه باز */
  r = await s.call('GET', '/api/funds');
  assert.equal(r.status, 401);
  r = await s.call('GET', '/api/funds', undefined, { 'x-api-key': 'wrong' });
  assert.equal(r.status, 401);
  r = await s.call('GET', '/api/funds', undefined, { 'x-api-key': 'secret-key' });
  assert.equal(r.status, 200);
});

test('اعتبارسنجی و خطاهای ورودی', async t => {
  const s = await start(); t.after(() => s.close());
  let r = await s.call('POST', '/api/funds', { id: 'ok-id', title: 'x', cap: -5 });
  assert.equal(r.status, 400);
  r = await s.call('POST', '/api/records', { id: 'bad' });
  assert.equal(r.status, 400);
  r = await s.call('GET', '/api/nothing-here');
  assert.equal(r.status, 404);
});
