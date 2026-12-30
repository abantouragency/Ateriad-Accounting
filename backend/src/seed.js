'use strict';
/* دادهٔ نمونهٔ توسعه/دمو — فقط با دیتابیس خالی؛ --force برای بازسازی کامل */
const { loadConfig } = require('./config');
const { openDatabase, migrate } = require('./db');
const store = require('./store');

const config = loadConfig();
const db = openDatabase(config.dbPath);
migrate(db, config.migrationsDir);

const n = db.prepare('SELECT COUNT(*) c FROM records').get().c;
if (n > 0 && !process.argv.includes('--force')) {
  console.log(`دیتابیس خالی نیست (${n} سند)؛ برای بازسازی پرچم --force را بدهید.`);
  process.exit(0);
}
if (n > 0) {
  db.exec('DELETE FROM record_checks; DELETE FROM records; DELETE FROM funds; DELETE FROM meta; DELETE FROM settings; DELETE FROM sync_batches; DELETE FROM audit_log;');
}

const now = Date.now();
store.upsertFund(db, { id: 'fund_central', code: 'TX-01', title: 'تنخواه مرکزی', type: 'central', holder: 'نازنین راد', cap: 2000000000, period: 'دائمی', place: 'دفتر مرکزی', createdAt: now }, 'seed');
store.upsertFund(db, { id: 'fund_pwash', code: 'TX-02', title: 'تنخواه پروژهٔ پایش', type: 'temp', holder: 'سامان کیا', hakmNo: '۱۴۰۵/۰۹/۰۱–۲', cap: 500000000, period: 'مهر تا اسفند ۱۴۰۵', place: 'دفتر پروژه', createdAt: now }, 'seed');
store.setMeta(db, 'settle_fund_central', { opening: 2000000000, charges: 0, returned: 0, real: 1980000000 }, 'seed');
store.setMeta(db, 'report_month', { jy: 1405, jm: 9 }, 'seed');

const base = {
  status: 'final', accepted: true, fundId: 'fund_central', createdAt: now, updatedAt: now,
  doc: { date: '1405/10/03', desc: 'خرید باتری و وایرشیک', category: '3', project: '', vendor: 'فروشگاه ابزار آریا',
    vendorNatId: '10101234567', invoiceNo: 'INV-14051009', amountBase: 1200000, vat: 108000, amountTotal: 1308000,
    currency: 'rial', autoCalc: true },
  pay: { method: 'bank', requester: 'رضا محمدی', approver: 'نازنین راد', personalAuth: '', cashReason: '', emergency: false, emergencyNote: '' },
  docs: { altNote: '', altConfirm: false, condNote: '' },
  open: { name: '', amount: 0, reason: '', due: '' },
  sign: { holder: 'نازنین راد', activity: 'نازنین راد', finance: 'مینا صادقی', exceptional: '' },
  atts: [], checks: []
};
store.upsertRecord(db, Object.assign({}, base, { id: 'rec-1001', checks: [
  { key: 'warn|پیوست ۵|1', level: 'warn', ref: 'پیوست ۵', msg: 'تحویل سند باید حداکثر ۳ روز کاری پس از خرید باشد.', step: 1, accepted: true, by: 'نازنین راد', at: '1405/10/06' }
] }), 'seed', { skipAudit: true });
store.upsertRecord(db, Object.assign({}, base, { id: 'rec-1002',
  doc: Object.assign({}, base.doc, { date: '1405/10/07', desc: 'رفت‌وآمد تیم فنی به محل پروژه', vendor: 'تاکسی آنلاین اسنپ', invoiceNo: '', amountBase: 1180000, vat: 70000, amountTotal: 1250000 }),
  pay: Object.assign({}, base.pay, { method: 'cash' }),
  checks: [{ key: 'warn|ماده ۵|1', level: 'warn', ref: 'ماده ۵', msg: 'وجه نقد فقط برای مواردی است که پرداخت قابل ردیابی ممکن نیست؛ علت را ثبت کنید.', step: 1, accepted: false, by: '', at: '' }]
}), 'seed', { skipAudit: true });
store.upsertRecord(db, Object.assign({}, base, { id: 'rec-1003', status: 'draft',
  doc: Object.assign({}, base.doc, { date: '1405/10/09', desc: 'پیش‌نویس: خرید باتری', vendor: 'فروشگاه قطعات', invoiceNo: '', amountBase: 350000, vat: 0, amountTotal: 350000 }),
  checks: [] }), 'seed', { skipAudit: true });
store.putSetting(db, 'financeName', 'مینا صادقی', 'seed');
store.putSetting(db, 'exceptionApprover', 'نازنین راد', 'seed');
console.log('دادهٔ نمونه ثبت شد: ۲ صندوق، ۳ سند (۱ پذیرش ثبت‌شده، ۱ مورد در انتظار، ۱ پیش‌نویس).');
