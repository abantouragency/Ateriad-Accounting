# همکاری و فرایند انتشار

از این پس **هر تغییر** در شاخه‌ای جدا از `main` انجام و با **Merge Request** ادغام می‌شود.
پوش مستقیم روی `main` فقط برای راه‌اندازی نخستین مجاز بود.

## ۱) شاخه

```bash
git switch main && git pull
git switch -c feature/شرح-کوتاه      # یا fix/… ، chore/… ، docs/…
```

نام‌گذاری: `feature/` قابلیت جدید، `fix/` اصلاح خطا، `chore/` زیرساخت و ابزار، `docs/` مستندات.

## ۲) توسعه و بررسی محلی

```bash
# بک‌اند
cd backend && npm install && npm test

# فرانت‌اند (دروازهٔ ساختار + آزمون‌های واحد)
node scripts/check_structure.js
node tests/unit/frontend.test.js

# دود مرورگری (اختیاری، محلی — نیاز به playwright)
python3 tests/e2e/smoke_v24.py
```

قواعد:

- هیچ کلید/توکن/دادهٔ واقعی در کد کامیت نشود (`.env` در `.gitignore` است؛ نمونه: `backend/.env.example`).
- پیام کامیت فارسی، فعل امری، با «چرا» در بدنه؛ هر کامیت یک کار.
- UI و رفتار برنامهٔ PWA بدون تغییر ناخواسته — تغییرات PWA باید در همان MR با تست و (در صورت نیاز) افزایش `VERSION` سرویس‌ورکر همراه باشد.

## ۳) پوش و MR

```bash
git push origin HEAD                    # میرور گیتهاب (شخصی)
scripts/publish/gitlab.sh <شاخه> "عنوان MR — شرح کوتاه"   # پوش گیت‌لب + ساخت MR خودکار
```

اسکریپت `gitlab.sh` شاخهٔ فعلی را به گیت‌لب پوش و برای شاخه‌های غیر `main` درخواست ادغام می‌سازد
(توکن در `upload/گیت.env` یا متغیر `GITLAB_TOKEN`).

## ۴) چک‌لیست MR (الگو در `.gitlab/merge_request_templates/Default.md`)

- [ ] شاخه از `main` و به‌روز
- [ ] `cd backend && npm test` سبز
- [ ] `node scripts/check_structure.js` و `node tests/unit/frontend.test.js` سبز
- [ ] مستندات مرتبط (API/ARCHITECTURE/CHANGELOG) به‌روز
- [ ] بدون راز/توکن در diff
- [ ] رفتار/UI برنامهٔ PWA بدون تغییر ناخواسته

## ۵) CI و ادغام

- خط تولید گیت‌لب (`.gitlab-ci.yml`) روی هر MR و هر تغییر `main` اجرا می‌شود: `backend-tests` و `frontend-gate`.
- ادغام فقط با خط سبز؛ پیش‌فرض: Squash + حذف شاخهٔ منبع.
- برای انتشار: تگ `vX.Y.Z` روی `main` و ثبت در `CHANGELOG.md`.

## ۶) ساختار ریپو

```
frontend/   PWA (index.html, sw.js, manifest, icons)
backend/    API (Express + SQLite) و آزمون‌هایش
database/   مایگریشن‌ها + مستندات شِما و ERD
docs/       معماری، API، استقرار، گزارش‌ها
tests/      unit (فرانت‌اند) و e2e (Playwright)
scripts/    دروازهٔ ساختار و اسکریپت‌های انتشار
```
