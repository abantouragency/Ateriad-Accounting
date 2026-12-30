/* تست واحد سامانه تنخواه نسخه ۲ — تقویم، پارسر، موتور انطباق (با مرحله)، تسویه و مشتقات ذخیره‌سازی */
const fs = require('fs');
const vm = require('vm');
const DIR = require('node:path').join(__dirname, '..', '..', 'scripts', 'js', 'v2') + require('node:path').sep;
vm.runInThisContext(fs.readFileSync(DIR + 'core-js.js', 'utf8'), {filename: 'core-js.js'});
/* store-js در سطح بالا فقط ثابت و تابع تعریف می‌کند (بدون DOM) */
global.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
vm.runInThisContext(fs.readFileSync(DIR + 'store-js.js', 'utf8'), {filename: 'store-js.js'});

let pass = 0, fail = 0;
function T(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); }
}
function eq(name, got, want) { T(name, JSON.stringify(got) === JSON.stringify(want), {got, want}); }
const has = (C, level, ref) => C.some(c => c.level === level && (!ref || c.ref === ref));

/* ================= تقویم شمسی ================= */
eq('gToJ 2026-11-04 -> 1405/08/13', gToJ(2026, 11, 4), {jy: 1405, jm: 8, jd: 13});
eq('jToG 1405/08/13 -> 2026-11-04', jToG(1405, 8, 13), {gy: 2026, gm: 11, gd: 4});
eq('gToJ 2026-03-21 -> 1405/01/01', gToJ(2026, 3, 21), {jy: 1405, jm: 1, jd: 1});
eq('gToJ 2025-03-20 -> 1403/12/30 (کبیسه)', gToJ(2025, 3, 20), {jy: 1403, jm: 12, jd: 30});
eq('gToJ 2026-03-20 -> 1404/12/29', gToJ(2026, 3, 20), {jy: 1404, jm: 12, jd: 29});
let rt = true;
for (let gy = 2020; gy <= 2035; gy++) for (let gm = 1; gm <= 12; gm++) {
  const j = gToJ(gy, gm, 15), g = jToG(j.jy, j.jm, j.jd);
  if (g.gy !== gy || g.gm !== gm || g.gd !== 15) rt = false;
}
T('roundtrip 2020..2035 همهٔ ماه‌ها', rt);
T('parseJ valid', !!parseJ('1405/08/13'));
T('parseJ ارقام فارسی', !!parseJ('۱۴۰۵/۰۸/۱۳'));
T('parseJ ماه نامعتبر', parseJ('1405/13/01') === null);
T('parseJ روز نامعتبر', parseJ('1405/08/40') === null);
T('parseJ ۱۴۰۵/۱۲/۳۰ در سال غیرکبیسه رد می‌شود', parseJ('1405/12/30') === null);
T('parseJ ۱۴۰۳/۱۲/۳۰ در سال کبیسه پذیرفته می‌شود', !!parseJ('1403/12/30'));
const today = todayJ();
T('todayJ منطقی', today && today.jy >= 1404 && today.jy <= 1407, today);
eq('fmtJ', fmtJ({jy: 1405, jm: 8, jd: 3}), '1405/08/03');
eq('fmtJfa', fmtJfa({jy: 1405, jm: 8, jd: 3}), '۱۴۰۵/۰۸/۰۳');
eq('addDaysJ', addDaysJ({jy: 1405, jm: 8, jd: 28}, 5), {jy: 1405, jm: 9, jd: 3});
eq('addDaysJ سال', addDaysJ({jy: 1405, jm: 12, jd: 28}, 5), {jy: 1406, jm: 1, jd: 4});
eq('fmtMonthJ', fmtMonthJ({jy: 1405, jm: 8}), 'آبان ۱۴۰۵');
eq('prevMonthJ', prevMonthJ({jy: 1405, jm: 1}), {jy: 1404, jm: 12});
eq('nextMonthJ', nextMonthJ({jy: 1405, jm: 12}), {jy: 1406, jm: 1});
const wd = parseJ('1405/09/02'); /* ۲ آبان ۱۴۰۵ = شنبه */
T('isWeekendJ پنجشنبه', isWeekendJ(parseJ('1405/08/15')) === true || isWeekendJ(parseJ('1405/08/16')) === true);
T('isWeekendJ شنبه false', isWeekendJ(wd) === false || isWeekendJ(addDaysJ(wd, 1)) === false);
const nw = nthWorkdayOfMonth(1405, 9, 3);
T('سومین روز کاری آبان >= ۳ آبان', daysBetweenJ({jy: 1405, jm: 9, jd: 1}, nw) >= 2, nw);
T('سومین روز کاری آبان <= ۵ آبان', daysBetweenJ({jy: 1405, jm: 9, jd: 1}, nw) <= 4, nw);
const w3 = addWorkdaysJ(parseJ('1405/08/13'), 3);
T('addWorkdaysJ سه روز کاری', daysBetweenJ(parseJ('1405/08/13'), w3) >= 3 && daysBetweenJ(parseJ('1405/08/13'), w3) <= 5, w3);

/* ================= نرمال‌سازی ================= */
eq('faNorm digits', faNorm('۱۲۳۴۵'), '12345');
eq('faNorm arabic', faNorm('٤٥٦'), '456');
eq('toInt گروه‌بندی', toInt('۲۷,۵۰۰,۰۰۰'), 27500000);
eq('faGroup', faGroup(40000000), '۴۰,۰۰۰,۰۰۰');
eq('normName ی/ک و نیم‌فاصله', normName('علی ياري كرمانی'), 'علی یاری کرمانی');

/* ================= پارسر فاکتور ================= */
const sample = [
  'شرکت پخش الکترونیک تهران', 'شناسه ملی: 10101234567', 'کد اقتصادی: 411234567890', 'شماره فاکتور: 14051234',
  'تاریخ: 1405/08/20', 'فروشنده: شرکت پخش الکترونیک تهران', 'شرح کالا: کابل شبکه و بست کابل',
  'جمع کالا: 25,000,000', 'مالیات بر ارزش افزوده: 2,500,000', 'جمع کل: 27,500,000 ریال'
].join('\n');
const F = parseInvoiceText(sample).fields;
eq('parser date', F.date, '1405/08/20');
eq('parser natId', F.natId, '10101234567');
eq('parser invoiceNo', F.invoiceNo, '14051234');
eq('parser vendor', F.vendor, 'شرکت پخش الکترونیک تهران');
eq('parser amountTotal', F.amountTotal, 27500000);
eq('parser vat', F.vat, 2500000);
eq('parser amountBase', F.amountBase, 25000000);
eq('parser currency', F.currency, 'rial');
eq('parser catHint', F.catHint, '3');
const p2 = parseInvoiceText(['فروشگاه ابزار آریا', 'تاریخ 1405/08/22', 'پیچ و مهره', 'قابل پرداخت: 4,500,000 تومان'].join('\n'));
eq('toman currency', p2.fields.currency, 'toman');
eq('toman total', p2.fields.amountTotal, 4500000);
const p3 = parseInvoiceText(['ghst 10101876543', 'ale 14051122', 'Lai: 1405/09/05', '25,000,000', '2,500,000', '27,500,000'].join('\n'));
eq('vat inferred', p3.fields.vat, 2500000);
eq('total not the ID', p3.fields.amountTotal, 27500000);
const p4 = parseInvoiceText('فروشگاه ابزار آریا — فاکتور شماره ۴۵۱۲ — تاریخ ۱۴۰۵/۰۹/۲۸ — خرید بست کابل — جمع کل ۳٬۰۰۰٬۰۰۰ ریال — مالیات بر ارزش افزوده ۳۰۰٬۰۰۰ ریال');
eq('single-line vendor', p4.fields.vendor, 'فروشگاه ابزار آریا');
eq('single-line total = pre-tax sum + VAT', p4.fields.amountTotal, 3300000);
eq('single-line base', p4.fields.amountBase, 3000000);
eq('single-line vat', p4.fields.vat, 300000);
eq('single-line invoiceNo', p4.fields.invoiceNo, '4512');
eq('single-line date', p4.fields.date, '1405/09/28');
eq('single-line currency', p4.fields.currency, 'rial');
eq('single-line desc', p4.fields.desc, 'بست کابل');
eq('official invoice desc from شرح', parseInvoiceText(['شرح کالا: کابل شبکه و بست کابل', 'جمع: ۲۵۰٬۰۰۰'].join('\n')).fields.desc, 'کابل شبکه و بست کابل');
const p5 = parseInvoiceText(['شخص / شرکت فروشنده', 'شرکت آزمایش پارس', 'شناسه ملی فروشنده: 1234567890', 'جمع کل فروش', '۱٬۰۰۰٬۰۰۰', 'مالیات بر ارزش افزوده (۹٪)', '۹۰٬۰۰۰', 'جمع نهایی', '۱٬۰۹۰٬۰۰۰'].join('\n'));
eq('official invoice vendor on next line', p5.fields.vendor, 'شرکت آزمایش پارس');
eq('official invoice total', p5.fields.amountTotal, 1090000);
eq('official invoice base', p5.fields.amountBase, 1000000);
eq('official invoice vat', p5.fields.vat, 90000);
const p6 = parseInvoiceText(['پرداخت به سوپرمارکت رفاه', 'جمع: ۲۰۰٬۰۰۰ تومان', 'مالیات: ۲۰٬۰۰۰ تومان'].join('\n'));
eq('verb stripped from vendor', p6.fields.vendor, 'سوپرمارکت رفاه');
eq('excl VAT 10% total', p6.fields.amountTotal, 220000);
eq('excl VAT 10% base', p6.fields.amountBase, 200000);
eq('excl currency', p6.fields.currency, 'toman');
const p7 = parseInvoiceText(['جمع کل: ۱٬۰۹۰٬۰۰۰', 'مالیات بر ارزش افزوده: ۹۰٬۰۰۰'].join('\n'));
eq('incl VAT 9% base', p7.fields.amountBase, 1000000);
eq('incl VAT 9% total', p7.fields.amountTotal, 1090000);
const p8 = parseInvoiceText(['جمع کل: ۴٬۵۵۰٬۰۰۰', 'مالیات: ۴۵۰٬۰۰۰', 'قابل پرداخت: ۵٬۰۰۰٬۰۰۰ ریال'].join('\n'));
eq('payable wins over sum', p8.fields.amountTotal, 5000000);
eq('payable base', p8.fields.amountBase, 4550000);
const p9 = parseInvoiceText(['کابل شبکه ۲۰۰٬۰۰۰', 'بست کابل ۵۰٬۰۰۰', 'جمع ۲۵۰٬۰۰۰'].join('\n'));
eq('no VAT total', p9.fields.amountTotal, 250000);
eq('no VAT vat null', p9.fields.vat, null);
eq('no vendor for description only', parseInvoiceText('خرید بست کابل — ۵۰٬۰۰۰ ریال').fields.vendor, null);
eq('cat taxi', guessCategory('اسنپ رفت و آمد تیم فنی به محل پروژه'), '1');
eq('cat server', guessCategory('خرید سرور و رایانه'), '8');
eq('cat salary', guessCategory('پرداخت مساعده به کارمند'), '10');
eq('cat unknown', guessCategory('قلم'), '0');
const merged = mergeParsed([{conf: .7, fields: {date: '1405/08/20', amountTotal: 100}}, {conf: .97, fields: {date: '1405/08/21', vendor: 'X'}}]);
eq('merge: اعتماد بالاتر برنده', merged.fields.date, '1405/08/21');
eq('merge: سایر فیلدها می‌مانند', merged.fields.amountTotal, 100);

/* ================= موتور انطباق ================= */
const FUND = newFund({id: 'f1', title: 'تنخواه مرکزی', type: 'central', holder: 'نازنین راد', cap: CAPS.CENTRAL_FUND, hakmNo: '۱۴۰۵/۰۸/۱۳–۱', period: 'دائمی'});
const TEMP = newFund({id: 'f2', title: 'تنخواه پروژهٔ پایش', type: 'temp', holder: 'سامان کیا', cap: CAPS.TEMP_FUND, hakmNo: '۱۴۰۵/۰۸/۲۰–۲', period: 'مهر تا آذر ۱۴۰۵', validTo: fmtJ(addDaysJ(today, 60))});
const FUNDS = [FUND, TEMP];
function mkRec(o) {
  o = o || {};
  const base = {
    id: 'r_' + uid(), status: 'final', accepted: true, fundId: 'f1',
    doc: {date: fmtJ(today), desc: 'بست کابل برای نصب دوربین', category: '3', vendor: 'فروشگاه ابزار آریا', invoiceNo: 'INV-1', amountBase: 900000, vat: 90000, amountTotal: 990000, currency: 'rial', project: 'پروژهٔ پایش'},
    pay: {method: 'bank', requester: 'رضا محمدی', approver: 'نازنین راد'},
    docs: {altNote: '', altConfirm: false, condNote: ''}, open: {name: '', amount: 0, reason: '', due: ''},
    sign: {holder: '', activity: '', finance: '', exceptional: ''},
    atts: [{id: 'a1', kind: 'invoice', name: 'f.jpg', status: 'done'}]
  };
  for (const g of ['doc', 'pay', 'docs', 'open', 'sign']) if (o[g]) Object.assign(base[g], o[g]);
  for (const k of ['id', 'status', 'accepted', 'fundId']) if (o[k] != null) base[k] = o[k];
  if (o.atts) base.atts = o.atts;
  return upgradeRec(base);
}
const settleEmpty = () => ({fund: FUND, opening: FUND.cap, charges: 0, returned: 0, gross: FUND.cap, spent: 0, book: FUND.cap, real: 0, diff: -FUND.cap, renew: 0, cap: FUND.cap, toCap: 0, ratio: 1});
const ctx = (records) => ({records: records || [], funds: FUNDS, settle: settleEmpty});
const fails = (r, records) => computeChecks(r, ctx(records)).filter(c => c.level === 'fail');

let r = mkRec();
eq('سند سالم: بدون مانع', fails(r).length, 0, computeChecks(r, ctx()));
T('سند سالم: تأییدهای ok و info', countLevels(computeChecks(r, ctx())).ok >= 4);

r = mkRec({fundId: ''});
T('بدون تنخواه → مانع مرحله ۱', has(computeChecks(r, ctx()), 'fail', 'ماده ۲') && computeChecks(r, ctx()).find(c => c.level === 'fail').step === 1);

r = mkRec({atts: []});
T('بدون پیوست → مانع مرحله ۱', has(computeChecks(r, ctx()), 'fail', 'ماده ۶') && computeChecks(r, ctx()).find(c => c.level === 'fail').step === 1);
r = mkRec({atts: [], docs: {altConfirm: true, altNote: ''}});
let C = computeChecks(r, ctx());
T('مدرک جایگزین بدون علت → مانع مرحله ۳', has(C, 'fail', 'ماده ۶') && C.find(c => c.level === 'fail').step === 3);
r = mkRec({atts: [], docs: {altConfirm: true, altNote: 'فروشندهٔ خردفروش فاکتور رسمی ندارد'}});
eq('مدرک جایگزین با علت → بدون مانع', fails(r).length, 0);
r = mkRec({atts: [{id: 'a', kind: 'receipt', name: 'r.jpg', status: 'done'}]});
T('فقط رسید → یادآوری (بدون مانع)', fails(r).length === 0 && has(computeChecks(r, ctx()), 'info', 'ماده ۶'));

r = mkRec({doc: {amountBase: 41000000, vat: 4100000, amountTotal: 45100000}});
T('بیش از سقف هر پرداخت → مانع مرحله ۲', has(computeChecks(r, ctx()), 'fail', 'پیوست ۵') && computeChecks(r, ctx()).find(c => c.level === 'fail').step === 2);
r = mkRec({doc: {amountTotal: 5000000, currency: 'toman', amountBase: 5000000, vat: 0}});
T('تومان ۵ میلیون = ۵۰ میلیون ریال → مانع سقف', has(computeChecks(r, ctx()), 'fail', 'پیوست ۵'));
r = mkRec({doc: {amountTotal: 0}});
T('مبلغ صفر → مانع', has(computeChecks(r, ctx()), 'fail', 'ماده ۴'));

r = mkRec({doc: {category: '8'}});
T('دسته غیرمجاز → مانع', has(computeChecks(r, ctx()), 'fail', 'پیوست ۱'));
r = mkRec({doc: {category: '4', desc: 'خرید قطعه فوری'}, docs: {condNote: ''}});
T('دسته مشروط بدون شرط → هشدار', has(computeChecks(r, ctx()), 'warn', 'پیوست ۱') && fails(r).length === 0);
r = mkRec({doc: {category: '4', desc: 'خرید قطعه فوری'}, docs: {condNote: 'تأیید فنی: سامان کیا — نصب شد'}});
T('دسته مشروط با شرط → بدون هشدار دسته', !has(computeChecks(r, ctx()), 'warn', 'پیوست ۱'));
r = mkRec({doc: {category: '0'}});
T('بدون دسته → مانع', has(computeChecks(r, ctx()), 'fail', 'پیوست ۱'));
r = mkRec({doc: {category: '7', desc: 'تجهیزات فروش'}});
T('مسیر عادی → هشدار', has(computeChecks(r, ctx()), 'warn', 'پیوست ۱'));

r = mkRec({doc: {date: fmtJ(addDaysJ(today, 3))}});
T('تاریخ آینده → مانع', has(computeChecks(r, ctx()), 'fail', 'ماده ۶'));
r = mkRec({doc: {date: fmtJ(addDaysJ(today, -30))}});
T('سند ۳۰ روزه → هشدار مهلت', has(computeChecks(r, ctx()), 'warn', 'پیوست ۵'));
r = mkRec({doc: {date: '1405/08/40'}});
T('تاریخ نامعتبر → مانع', has(computeChecks(r, ctx()), 'fail', 'ماده ۶'));

r = mkRec({pay: {requester: 'نازنین راد', approver: 'نازنین راد'}});
T('درخواست‌کننده = تأییدکننده → مانع ماده ۳ مرحله ۳', has(computeChecks(r, ctx()), 'fail', 'ماده ۳') && computeChecks(r, ctx()).find(c => c.level === 'fail').step === 3);
r = mkRec({pay: {approver: ''}});
T('بدون تأییدکننده → مانع', has(computeChecks(r, ctx()), 'fail', 'ماده ۴'));
r = mkRec({pay: {method: 'personal', personalAuth: ''}});
T('حساب شخصی بدون مجوز → مانع', has(computeChecks(r, ctx()), 'fail', 'ماده ۵'));
r = mkRec({pay: {method: 'personal', personalAuth: 'مجوز ۱۴۰۵/۰۸/۲۰ هیئت‌مدیره'}});
eq('حساب شخصی با مجوز → بدون مانع', fails(r).length, 0);
r = mkRec({pay: {method: 'cash', cashReason: ''}});
T('نقد بدون علت → هشدار', has(computeChecks(r, ctx()), 'warn', 'ماده ۵'));
r = mkRec({doc: {amountTotal: 45000000, amountBase: 45000000, vat: 0}, pay: {method: 'cash', cashReason: 'فروشگاه دستگاه کارت‌خوان ندارد'}});
T('نقد بیش از ۵۰ میلیون → مانع', has(computeChecks(r, ctx()), 'fail', 'پیوست ۵'));
r = mkRec({pay: {emergency: true, emergencyNote: ''}});
T('اضطراری بدون شرح → هشدار', has(computeChecks(r, ctx()), 'warn', 'ماده ۸'));
r = mkRec({open: {amount: 100000, due: ''}});
T('قلم باز بدون موعد → هشدار مرحله ۳', has(computeChecks(r, ctx()), 'warn', 'ماده ۷') && computeChecks(r, ctx()).find(c => c.level === 'warn' && c.ref === 'ماده ۷').step === 3);
r = mkRec({open: {amount: 100000, due: fmtJ(addDaysJ(today, -2))}});
T('قلم باز با موعد گذشته → هشدار', has(computeChecks(r, ctx()), 'warn', 'ماده ۷'));

/* تجمیع ۳۰ روزه فروشنده */
const v1 = mkRec({id: 'v1', doc: {vendor: 'فروشگاه ابزار آریا', invoiceNo: 'A-1', date: fmtJ(addDaysJ(today, -5))}});
const v2 = mkRec({id: 'v2', doc: {vendor: 'فروشگاه ابزار آریا', invoiceNo: 'A-2', date: fmtJ(addDaysJ(today, -2))}});
const v3 = mkRec({id: 'v3', doc: {vendor: 'فروشگاه ابزار آریا', invoiceNo: 'A-3', amountTotal: 20000000}});
C = computeChecks(mkRec({doc: {vendor: 'فروشگاه ابزار آریا', amountTotal: 15000000}}), ctx([v1, v2]));
T('فروشنده زیر سقف ۳۰ روزه → info', has(C, 'info', 'ماده ۳') && !has(C, 'warn', 'ماده ۳'));
C = computeChecks(v3, ctx([v1, v2, mkRec({id: 'v4', doc: {vendor: 'فروشگاه ابزار آریا', amountTotal: 30000000}})]));
T('فروشنده بیش از ۵۰ میلیون در ۳۰ روز → هشدار', has(C, 'warn', 'ماده ۳'));
C = computeChecks(mkRec({doc: {vendor: 'فروشگاه ابزار آریا', invoiceNo: 'A-1'}}), ctx([v1]));
T('شماره سند تکراری → هشدار', has(C, 'warn', 'پیوست ۳'));
/* فروشندهٔ دیگر در ۳۰ روزه حساب نمی‌شود */
C = computeChecks(mkRec({doc: {vendor: 'فروشگاه دیگر', invoiceNo: 'B-1'}}), ctx([v1, v2]));
T('فروشندهٔ متفاوت تجمیع نمی‌شود', !has(C, 'warn', 'ماده ۳') && !has(C, 'info', 'ماده ۳'));
/* موضوع مرتبط: همان دسته و پروژه */
C = computeChecks(mkRec({doc: {amountTotal: 30000000, category: '3', project: 'پروژهٔ پایش'}}),
  ctx([mkRec({doc: {amountTotal: 39000000, category: '3', project: 'پروژهٔ پایش', invoiceNo: 'P-1'}}), mkRec({doc: {amountTotal: 39000000, category: '3', project: 'پروژهٔ پایش', invoiceNo: 'P-2'}})]));
T('خرید مرتبط بیش از ۱۰۰ میلیون → هشدار', has(C, 'warn', 'پیوست ۵'));
/* مانده تنخواه */
const lowCtx = () => ({records: [], funds: FUNDS, settle: () => ({fund: FUND, book: 500000, cap: FUND.cap, gross: 0, spent: 0, real: 0, diff: 0, renew: 0, toCap: 0, ratio: 0})});
C = computeChecks(mkRec({doc: {amountTotal: 990000}}), lowCtx());
T('هزینه بیش از مانده تنخواه → هشدار ماده ۷ مرحله ۱', has(C, 'warn', 'ماده ۷') && C.find(c => c.level === 'warn').step === 1);
/* تنخواه موقت منقضی برای تاریخ سند */
const oldTemp = newFund(Object.assign({}, TEMP, {validTo: fmtJ(addDaysJ(today, -10))}));
C = computeChecks(mkRec({fundId: 'f2'}), {records: [], funds: [FUND, oldTemp], settle: () => null});
T('سند پس از پایان اعتبار تنخواه موقت → هشدار', has(C, 'warn', 'ماده ۲'));
/* سقف تنخواه بیش از نصاب */
const bigFund = newFund(Object.assign({}, FUND, {cap: CAPS.CENTRAL_FUND * 2}));
C = computeChecks(mkRec(), {records: [], funds: [bigFund], settle: () => null});
T('سقف تنخواه بیش از نصاب → مانع', has(C, 'fail', 'پیوست ۵'));

/* ================= ذخیره‌سازی و مشتقات ================= */
S.funds = [newFund(Object.assign({}, FUND)), newFund(Object.assign({}, TEMP))];
S.records = [];
S.meta = {};
S.settings = defaultSettings();
let st = settlementOf('f1');
eq('مانده اولیه = سقف', st.book, FUND.cap);
eq('نسبت اولیه', st.ratio, 1);
eq('سلامت اولیه', fundHealth('f1'), 'ok');
S.records.push(mkRec({id: 'x1', doc: {amountTotal: 1800000000, amountBase: 1800000000, vat: 0}}));
st = settlementOf('f1');
eq('پرداخت‌ها جمع می‌شوند', st.spent, 1800000000);
eq('مانده دفتری', st.book, FUND.cap - 1800000000);
eq('حد تجدید ۳۰٪', fundHealth('f1'), 'renew');
eq('وجه تجدید = هزینه‌های دوره', st.renew, 1800000000);
S.meta['settle_f1'] = {opening: FUND.cap, charges: 0, returned: 0, real: FUND.cap - 1700000000};
st = settlementOf('f1');
eq('مغایرت', st.diff, 100000000);
S.meta['settle_f1'] = {opening: FUND.cap, charges: 500000000, returned: 0, real: 0};
eq('بیش از سقف → over', fundHealth('f1'), 'over');
S.meta['settle_f1'] = {opening: FUND.cap, charges: 0, returned: 0, real: 0};
/* تومان در تسویه ×۱۰ */
S.records.push(mkRec({id: 'x2', doc: {amountTotal: 2000000, amountBase: 2000000, vat: 0, currency: 'toman'}}));
eq('تومان در مجموع تسویه', settlementOf('f1').spent, 1800000000 + 20000000);
/* پیش‌نویس و ردشده در تسویه نیستند */
S.records.push(mkRec({id: 'x3', status: 'draft', doc: {amountTotal: 500000}}));
S.records.push(mkRec({id: 'x4', accepted: false, doc: {amountTotal: 500000}}));
eq('پیش‌نویس و مردود لحاظ نمی‌شوند', settlementOf('f1').spent, 1820000000);
eq('recState پیش‌نویس', recState(S.records.find(r => r.id === 'x3')).key, 'draft');
eq('recState مردود', recState(S.records.find(r => r.id === 'x4')).key, 'rejected');
eq('recState نیازمند اقدام (سقف پرداخت)', recState(S.records.find(r => r.id === 'x1')).key, 'fail');
eq('recState ثبت‌شده با هشدار باز (بدون انسداد، نسخهٔ ۲٫۳)', recState(S.records.find(r => r.id === 'x2')).key, 'warn');
eq('actionCount پیش از پذیرش (fail + warn + draft)', actionCount(), 3);
/* پذیرش موارد باز با نام مجوزدهنده → سند «ثبت‌شده» می‌شود و در تسویه/گزارش عادی شمرده می‌شود */
const x2r = S.records.find(r => r.id === 'x2');
x2r.checks = recOpenItems(x2r).map(i => ({key: i.level + '|' + i.ref + '|' + i.step, level: i.level, ref: i.ref, step: i.step, accepted: true, by: 'نازنین راد', at: Date.now()}));
eq('recState پس از پذیرش با نام مجوزدهنده', recState(x2r).key, 'ok');
eq('actionCount پس از پذیرش', actionCount(), 2);
eq('پذیرش نام مجوزدهنده ذخیره شده', x2r.checks.every(c => c.accepted && c.by === 'نازنین راد' && !!c.at), true);
/* گزارش هشدار/عدم انطباق — دامنهٔ پذیرفته‌شده و در انتظار، مستقل از صورت‌وضعیت/تسویه */
const exA = exceptionRows({scope: 'accepted'});
T('گزارش پذیرش‌ها: فقط سند x2', exA.length > 0 && exA.every(r => r.rec.id === 'x2'), exA.map(r => r.rec.id));
T('گزارش پذیرش‌ها: همه با نام مجوزدهنده و تاریخ', exA.every(r => r.by === 'نازنین راد' && r.at && r.level === 'warn' && !r.isFail), exA.map(r => [r.level, r.by]));
T('گزارش پذیرش‌ها: تاریخ عددی → شمسی', /^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/.test(exA[0].at), exA[0].at);
eq('normExcAt رشته فارسی', normExcAt('۱۴۰۵/۰۹/۰۸'), '۱۴۰۵/۰۹/۰۸');
eq('normExcAt خالی', normExcAt(''), '');
eq('گزارش پذیرش‌ها: سطح warn', exceptionRows({scope: 'accepted', level: 'warn'}).length, exA.length);
eq('گزارش پذیرش‌ها: سطح fail خالی', exceptionRows({scope: 'accepted', level: 'fail'}).length, 0);
const sA = exceptionSummary(exA);
eq('جمع‌بندی: سند درگیر یک‌بار', sA.records, 1);
eq('جمع‌بندی: مبلغ سند درگیر یک‌بار', sA.amount, 20000000);
eq('جمع‌بندی: fail/warn', sA.fail + '/' + sA.warn, '0/' + exA.length);
eq('جمع‌بندی: شمارش بر اساس پذیرنده', sA.byPerson['نازنین راد'], exA.length);
T('جمع‌بندی: شمارش بر اساس مرجع', Object.keys(sA.byRef).length >= 2 && Object.values(sA.byRef).reduce((a, b) => a + b, 0) === exA.length, sA.byRef);
eq('ranked: نزولی', ranked({a: 1, b: 3, c: 2})[0][0], 'b');
eq('ranked: برش topN', ranked({a: 1, b: 3, c: 2}, 1).length, 1);
const exP = exceptionRows({scope: 'pending'});
T('گزارش در انتظار: شامل x1 و نه x2', exP.some(r => r.rec.id === 'x1') && !exP.some(r => r.rec.id === 'x2'), exP.map(r => r.rec.id));
T('گزارش در انتظار: بدون نام پذیرنده و live', exP.length > 0 && exP.every(r => !r.by && r.live));
T('گزارش: پیش‌نویس و مردود نمی‌آیند', !exP.concat(exA).some(r => r.rec.id === 'x3' || r.rec.id === 'x4'));
T('گزارش: فیلتر تنخواه', exceptionRows({scope: 'pending', fundId: 'f2'}).length === 0 && exceptionRows({scope: 'pending', fundId: 'f1'}).length === exP.length);
T('گزارش: مرتب‌شده نزولی تاریخ', exA.length < 2 || excDateKey(exA[0]) >= excDateKey(exA[1]));
/* گروه‌بندی گزارش: هر فروشنده یک گروه؛ شرح مورد مشترک و بدون تکرار؛ سندها تفکیک */
const gA = groupExceptionRows(exA);
eq('گروه‌بندی: یک فروشنده → یک گروه', gA.length, 1);
eq('گروه‌بندی: شمار سند/مورد', gA[0].docCount + '/' + gA[0].itemCount, '1/' + exA.length);
eq('گروه‌بندی: شرح مورد یکتا به تعداد پیام‌های متمایز', gA[0].msgs.length, new Set(exA.map(r => r.level + '|' + r.ref + '|' + r.msg)).size);
T('گروه‌بندی: نام فروشنده', gA[0].vendor === 'فروشگاه ابزار آریا');
const gP = groupExceptionRows(exP);
eq('گروه‌بندی در انتظار: یک گروه با یک سند', gP.length + '/' + gP[0].docCount, '1/1');
const gAll = groupExceptionRows(exA.concat(exP));
eq('گروه‌بندی: دو سند یک فروشنده در یک گروه', gAll.length + '/' + gAll[0].docCount + '/' + gAll[0].itemCount, '1/2/' + (exA.length + exP.length));
eq('گروه‌بندی: مبلغ هر سند یک‌بار', gAll[0].amount, 20000000 + 1800000000);
T('گروه‌بندی: پیام‌های گروه بی‌تکرار', new Set(gAll[0].msgs.map(m => m.level + '|' + m.ref + '|' + m.msg)).size === gAll[0].msgs.length, gAll[0].msgs.map(m => m.msg));
T('گروه‌بندی: هر پیام با سطح و مرجع خودش', gAll[0].msgs.every(m => (m.isFail ? 'fail' : 'warn') === m.level && m.ref));
const fakeRows = [
  {vendor: 'فروشگاه الف', rec: {id: 'f1'}, amount: 10, isFail: true, level: 'fail', ref: 'ماده ۶', msg: 'بدون تصویر'},
  {vendor: 'فروشگاه ب', rec: {id: 'f2'}, amount: 20, isFail: false, level: 'warn', ref: 'ماده ۵', msg: 'نقدی'},
  {vendor: 'فروشگاه الف', rec: {id: 'f3'}, amount: 30, isFail: false, level: 'warn', ref: 'ماده ۵', msg: 'نقدی'},
  {vendor: 'فروشگاه الف', rec: {id: 'f3'}, amount: 30, isFail: true, level: 'fail', ref: 'ماده ۶', msg: 'بدون تصویر'}
];
const gF = groupExceptionRows(fakeRows);
eq('گروه‌بندی: دو فروشنده → دو گروه', gF.length, 2);
eq('گروه‌بندی: ترتیب گروه‌ها = اولین ردیف', gF.map(g => g.vendor).join(','), 'فروشگاه الف,فروشگاه ب');
eq('گروه‌بندی: سند تکراری در گروه، یک‌بار شمرده می‌شود', gF[0].docCount + '/' + gF[0].itemCount + '/' + gF[0].msgs.length + '/' + gF[0].amount, '2/3/2/40');
/* تنخواه موقت منقضی */
S.funds[1].validTo = fmtJ(addDaysJ(today, -1));
eq('تنخواه موقت منقضی', fundHealth('f2'), 'expired');
/* گزارش ماهانه */
let rep = reportInfo();
T('گزارش: ماه قبل pend است', rep.pending.jy === prevMonthJ(today).jy && rep.pending.jm === prevMonthJ(today).jm);
T('گزارش: سررسید در ماه جاری', rep.due.jy === today.jy && rep.due.jm === today.jm);
T('گزارش: وضعیت due یا late', rep.state === 'due' || rep.state === 'late');
S.meta['report_month'] = {jy: rep.pending.jy, jm: rep.pending.jm};
eq('گزارش: پس از ثبت ماه → done', reportInfo().state, 'done');
S.records = []; S.meta = {};
eq('گزارش: بدون سند نهایی → none', reportInfo().state, 'none');
/* کارهای نیازمند اقدام */
S.records = [mkRec({id: 't1', status: 'draft', doc: {amountTotal: 500000, desc: 'پیش‌نویس تست'}}), mkRec({id: 't2', doc: {amountTotal: 45000000, amountBase: 45000000, vat: 0}})];
S.meta['report_month'] = {jy: reportInfo().pending.jy, jm: reportInfo().pending.jm};
const todos = buildTodos();
T('todo: پیش‌نویس', todos.some(t => t.go && t.go.status === 'draft'));
T('todo: سند دارای مانع', todos.some(t => t.go && t.go.status === 'issues'));
T('todo: نام واحد مالی', todos.some(t => t.title.indexOf('واحد مالی') >= 0));
T('todo: مرتب fail → warn → info', todos.every((t, i) => i === 0 || ({fail: 0, warn: 1, info: 2})[todos[i - 1].level] <= ({fail: 0, warn: 1, info: 2})[t.level]));
/* فهرست‌های پیشنهادی و پشتیبان */
const names = nameList();
T('nameList شامل تنخواه‌دار و درخواست‌کننده', names.indexOf('نازنین راد') >= 0 && names.indexOf('رضا محمدی') >= 0);
eq('vendorList', vendorList().length, 1);
const bk = backupObj();
T('backup شامل نسخه و داده', bk.v === 2 && Array.isArray(bk.records) && bk.records.length === 2 && bk.settings.aiKey === '');
S.settings.financeName = 'مینا صادقی';
T('backup کلید AI را نمی‌برد', backupObj().settings.aiKey === '' && backupObj().settings.financeName === 'مینا صادقی');
/* مهاجرت مدل نسخه ۱ */
const oldRec = {id: 'o1', status: 'final', fund: {id: 'CENTRAL', type: 'central', holder: 'هومن', cap: 2000000000, hakmNo: 'H1'}, doc: {date: '1405/08/01', desc: 'قدیمی', amountTotal: 1000, category: '1'}, pay: {method: 'cash'}, docs: {}, ats: []};
const up = upgradeRec(oldRec);
T('upgradeRec مقادیر پیش‌فرض را اضافه می‌کند', up.open && up.sign && Array.isArray(up.atts) && up.docs.condNote === '');
T('upgradeRec شناسه را نگه می‌دارد', up.id === 'o1');
T('upgradeRec خالی', upgradeRec(null).doc.currency === 'rial');

console.log('---');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
