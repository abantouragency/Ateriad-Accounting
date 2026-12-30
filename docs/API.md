# مرجع API — capitalist-api

- پایه: `http(s)://<سرور>:8080/api`
- بدنه‌ها JSON؛ پاسخ‌های خطا: `{ "error": "<code>", "message": "<فارسی>" }`
- احراز هویت: هدر `X-Api-Key` (وقتی `API_KEY` تنظیم شده باشد؛ `/api/health` همیشه باز است)
- شناسهٔ بازیگر اختیاری: هدر `X-Actor` (در رد پا ثبت می‌شود)

## سلامت

```http
GET /api/health
→ 200 { "ok": true, "service": "capitalist-api", "version": "1.0.0", "time": "..." }
```

## صندوق‌ها — `/api/funds`

| روش | مسیر | شرح |
|---|---|---|
| GET | `/api/funds?active=1` | فهرست (بدون آرشیوها با active=1) |
| GET | `/api/funds/:id` | یک صندوق |
| POST / PUT | `/api/funds` و `/api/funds/:id` | ثبت/به‌روزرسانی (upsert) — 201 |
| DELETE | `/api/funds/:id` | حذف؛ 409 اگر سند داشته باشد (به‌جای حذف، آرشیو کنید: PUT با archived:true) |

## اسناد — `/api/records`

| روش | مسیر | شرح |
|---|---|---|
| GET | `/api/records?fundId=&status=&q=&limit=` | فهرست با فیلتر و جست‌وجو (شرح/فروشنده/شماره) |
| GET | `/api/records/:id` | یک سند با checks |
| POST / PUT | `/api/records` و `/api/records/:id` | upsert سند (بدنهٔ کامل هم‌ارز مدل برنامه) — 201 |
| DELETE | `/api/records/:id` | حذف — 204 |
| POST | `/api/records/:id/accept` | پذیرش مورد انطباق: `{ "key": "...", "by": "نام", "note": "" }` |

### نمونه: ثبت سند با مورد انطباق

```bash
curl -X POST $API/api/records \
  -H 'Content-Type: application/json' -H "X-Api-Key: $KEY" \
  -d '{
    "id": "rec-2001", "fundId": "fund_central", "status": "final", "accepted": true,
    "doc": { "date": "1405/10/09", "desc": "خرید باتری", "category": "3",
             "vendor": "فروشگاه ابزار آریا", "amountTotal": 1308000 },
    "pay": { "method": "bank", "requester": "رضا محمدی", "approver": "نازنین راد" },
    "checks": [ { "key": "warn|پیوست ۵|1", "level": "warn", "ref": "پیوست ۵",
                  "msg": "تحویل سند باید حداکثر ۳ روز کاری باشد", "step": 1,
                  "accepted": true, "by": "نازنین راد", "at": "1405/10/11" } ]
  }'
```

### پذیرش مورد باز

```bash
curl -X POST $API/api/records/rec-2001/accept \
  -H 'Content-Type: application/json' -H "X-Api-Key: $KEY" \
  -d '{ "key": "warn|پیوست ۵|1", "by": "نازنین راد" }'
```

`key` همان ترکیب `level|ref|step` در برنامه است؛ پذیرش بدون نام (`by`) پذیرفته نمی‌شود (400).

## تنظیمات — `/api/settings`

- `GET /api/settings` → `{ "settings": { ... } }`
- `PUT /api/settings` با `{ "key": value, ... }` → upsert همه در یک تراکنش.
- کلید `aiKey` هرگز ذخیره نمی‌شود (400) — سیاست حریم خصوصی.

## گزارش‌ها — `/api/reports`

### جمع‌بندی
`GET /api/reports/summary` → شمار صندوق‌ها، وضعیت اسناد، موارد پذیرفته/در انتظار، مجموع هزینه، آخرین بستهٔ همگام‌سازی.

### تسویهٔ صندوق
`GET /api/reports/settlement/:fundId` — هم‌ارز `settlementOf` برنامه:

```json
{ "fund": { "id": "fund_central", "cap": 2000000000, "title": "..." },
  "opening": 2000000000, "charges": 0, "returned": 0, "real": 1980000000,
  "gross": 2000000000, "spent": 12545000, "book": 1987455000,
  "diff": -7455000, "renew": 12545000, "cap": 2000000000,
  "toCap": -12545000, "ratio": 0.99, "health": "ok" }
```

`health`: `over` (عبور از سقف)، `renew` (مانده ≤ ۳۰٪ سقف) یا `ok`؛ انقضای تنخواه موقت در برنامه محاسبه می‌شود (تقویم شمسی).

### هشدار/عدم انطباق
`GET /api/reports/exceptions?scope=accepted|pending&level=all|fail|warn&fundId=&group=0|1`

- `scope=accepted`: مواردی که با نام مجوزدهنده پذیرفته شده‌اند؛ `scope=pending`: موارد باز.
- `group=1`: خروجی گروه‌بندی‌شده بر اساس فروشنده (هم‌ارز گزارش چاپی برنامه): هر فروشنده یک گروه با فهرست یکتای شرح‌ها و ردیف تفکیک‌شدهٔ هر سند.

```json
{ "scope": "accepted", "level": "all",
  "summary": { "rows": 3, "fail": 1, "warn": 2, "records": 2, "amount": 2400000 },
  "rows": [ { "key": "fail|ماده ۶|2", "level": "fail", "ref": "ماده ۶", "by": "نازنین راد",
              "msg": "...", "record": { "id": "rec-1", "docDate": "1405/10/03",
              "vendor": "فروشگاه ابزار آریا", "desc": "...", "amount": 1200000 } } ] }
```

## همگام‌سازی — `/api/sync`

### POST — دریافت پشتیبان کامل (همه‌یا‌هیچ)

بدنه، همان خروجی «پشتیبان» برنامه است (بدون تغییر):

```json
{ "v": 2, "app": "atryad-tanx", "exportedAt": "2026-12-30T...", "date": "1405/10/09",
  "deviceId": "galaxy-s23-شرکت",
  "funds": [ { "id": "fund_central", "title": "تنخواه مرکزی", "type": "central", "cap": 2000000000 } ],
  "records": [ { "id": "rec-1", "fundId": "fund_central", "status": "final", "accepted": true,
                 "doc": {}, "pay": {}, "docs": {}, "open": {}, "sign": {}, "atts": [], "checks": [] } ],
  "meta": { "settle_fund_central": { "opening": 2000000000 } },
  "settings": { "financeName": "مینا صادقی" } }
```

- یک تراکنش: هر خطا → بازگردانی کامل (400)؛ تکرار همان بدنه نتیجه را تغییر نمی‌دهد (idempotent).
- `checks` هر سند جایگزین موارد قبلی همان سند می‌شود؛ کلید `aiKey` در settings نادیده گرفته می‌شود.
- پاسخ 201: `{ "ok": true, "received": { "funds": 1, "records": 1, "checks": 2, "meta": 1, "settings": 1, "batchId": 3 }, "at": ... }`

```bash
curl -X POST $API/api/sync -H 'Content-Type: application/json' -H "X-Api-Key: $KEY" \
     -H "X-Actor: device-7" --data-binary @backup-1405-10-09.json
```

### GET — تغییرات از یک زمان (پول آینده)

`GET /api/sync?since=<epoch-ms>` → `{ funds, records, meta, settings, at }` — رکوردهای تغییریافته از آن زمان (برای همگام‌سازی خودکار برنامه در فاز بعدی).

## رد پا — `/api/audit`

- `GET /api/audit?entity=&entityId=&limit=` → رخدادهای ثبت‌شده (upsert/حذف/پذیرش/همگام‌سازی) نزولی.
- `POST /api/audit` با `{ "action", "entity", "entityId", "detail" }` — ثبت رویداد بیرونی (مثلاً از سامانه‌های دیگر).

## کدهای وضعیت

| کد | معنا |
|---|---|
| 200 | موفق |
| 201 | ایجاد/به‌روزرسانی (upsert) و همگام‌سازی |
| 204 | حذف موفق |
| 400 | بدنهٔ نامعتبر (پیام فارسی مشخص) |
| 401 | کلید API نمیssing/نادرست |
| 404 | منبع موجود نیست |
| 409 | تعارض (حذف صندوق دارای سند) |
| 500 | خطای داخلی (جزئیات در لاگ سرور) |

## نکات یکپارچگی

- همهٔ upsertها idempotent هستند؛ کلیدهای طبیعی: `funds.id`، `records.id`، `(record_id, key)` برای checks.
- حذف صندوق دارای سند ممکن نیست؛ مسیر پیشنهادی آرشیو است.
- `records.raw` لحظهٔ کامل سند را نگه می‌دارد؛ ستون‌های تخت فقط برای پرس‌وجو هستند و از بدنه ساخته می‌شوند.
