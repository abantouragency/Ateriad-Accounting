# مرجع شِما — جداول و ستون‌ها

مرجع: `migrations/0001_init.sql`. مبالغ به «ریال» و integer؛ زمان‌ها epoch میلی‌ثانیه؛ تاریخ‌های سند رشتهٔ شمسی `YYYY/MM/DD` (از برنامه).

## funds — صندوق‌های تنخواه

| ستون | نوع | شرح |
|---|---|---|
| `id` | TEXT PK | شناسهٔ صندوق (هم‌ارز برنامه: `fund_central`، `f_…`) |
| `code` | TEXT | کد تنخواه (TX-01) |
| `title` | TEXT | عنوان |
| `type` | TEXT | `central` یا `temp` (موقت با حکم) |
| `holder` / `deputy` | TEXT | دارنده / قائم‌مقام |
| `hakm_no` | TEXT | شماره حکم (الزامی برای تنخواه موقت — ماده ۲) |
| `cap` | INTEGER | سقف مصوب (ریال) |
| `period` / `valid_to` | TEXT | دوره / اعتبار (موقت) |
| `place` | TEXT | محل نگهداری وجه |
| `archived` | INTEGER 0/1 | آرشیو |
| `created_at` / `updated_at` | INTEGER | epoch ms |

## records — اسناد هزینه

ستون‌های تخت‌شده برای پرس‌وجو/گزارش + `raw` (JSON لحظهٔ کامل سند به‌جز `checks` که جدول مستقل دارد).

| ستون | نوع | شرح |
|---|---|---|
| `id` | TEXT PK | شناسهٔ سند |
| `fund_id` | TEXT FK→funds | صندوق (حذف صندوق با سند ممکن نیست) |
| `status` | TEXT | `draft` یا `final` |
| `accepted` | INTEGER 0/1 | پذیرش در رسیدگی (مردود تسویه = 0) |
| `doc_date` | TEXT | تاریخ سند (شمسی) |
| `doc_desc` | TEXT | شرح هزینه |
| `doc_category` | TEXT | ردهٔ هزینه |
| `doc_project` | TEXT | پروژه |
| `doc_vendor` / `doc_vendor_nat_id` / `doc_invoice_no` | TEXT | فروشنده / شناسهٔ ملی / شمارهٔ صورتحساب |
| `amount_base` / `vat` / `amount_total` | INTEGER | مبالغ (ریال) |
| `currency` | TEXT | واحد پول |
| `pay_method` / `requester` / `approver` / `personal_auth` / `cash_reason` | TEXT | پرداخت و مسئولان |
| `emergency` / `emergency_note` | INTEGER/TEXT | فوری و توضیح |
| `alt_note` / `alt_confirm` / `cond_note` | TEXT/INTEGER | مدرک جایگزین / تأیید مشروط |
| `open_name` / `open_amount` / `open_reason` / `open_due` | TEXT/INTEGER | قلم باز (ماده ۷) |
| `sign_holder` / `sign_activity` / `sign_finance` / `sign_exceptional` | TEXT | امضاها |
| `raw` | JSON | لحظهٔ کامل سند (هم‌ارز با مدل برنامه، بدون checks) |
| `created_at` / `updated_at` | INTEGER | epoch ms |

## record_checks — موارد انطباق

هر مورد `fail`/`warn`/`info` که موتور انطباق برنامه روی سند می‌سازد؛ «پذیرش» همان تیک قبول + نام مجوزدهنده در برنامه است.

| ستون | نوع | شرح |
|---|---|---|
| `id` | INTEGER PK | ردیف |
| `record_id` | TEXT FK→records | سند (حذف سند → حذف موارد) |
| `key` | TEXT UNIQUE(record_id) | `level|ref|step` |
| `level` | TEXT | `fail` / `warn` / `info` |
| `ref` | TEXT | مرجع آیین‌نامه (ماده ۶، پیوست ۵…) |
| `step` | INTEGER | مرحلهٔ فرم |
| `msg` | TEXT | متن مورد |
| `accepted` | INTEGER 0/1 | پذیرفته‌شده |
| `accepted_by` | TEXT | نام مجوزدهنده |
| `accepted_at` | TEXT | زمان پذیرش (epoch یا رشتهٔ شمسی از برنامه) |

## settings — تنظیمات (key/value JSON)
`key` PK، `value` JSON، `updated_at`. کلید `aiKey` هرگز ذخیره نمی‌شود (سیاست حریم خصوصی).

## meta — متادیتا (key/value JSON)
هم‌ارز `S.meta` برنامه: `settle_<fundId>` = {opening, charges, returned, real}، `report_month` = {jy, jm}.

## audit_log — رد پا
`at`، `actor`، `action`، `entity`، `entity_id`، `detail` — هر نوشتن مهم یک ردیف.

## sync_batches — بسته‌های همگام‌سازی
`at`، `device_id`، شمار funds/records/meta، `result`، `note` (زمان خروجی پشتیبان).

## schema_migrations
`id` PK، `applied_at` — کنترل اعمال یک‌بار مایگریشن‌ها.
