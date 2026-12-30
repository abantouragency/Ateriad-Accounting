# تنخواه‌گردان آتریاد — Capitalist

سامانهٔ یکپارچهٔ ثبت، رسیدگی، تسویه و گزارش هزینه‌های تنخواه‌گردان
شرکت کسب‌وکارهای تصویری آتریاد — **PWA آفلاین‌محور + مرکز دادهٔ سازمانی**.

> از ایده تا بهره‌برداری عملیاتی: پاییز ۱۴۰۵ — تدوین آیین‌نامه (مصوبه ۱۴۰۵/۰۸/۱۳)، نخستین فرم هوشمند،
> سامانهٔ نسخهٔ ۲ و زیرساخت سازمانی. روایت کامل: [`docs/reports/گزارش-مسیر-پروژه.html`](docs/reports/گزارش-مسیر-پروژه.html)

## یک نگاه

- **برنامهٔ اصلی (`frontend/`)** — تک‌فایل، آفلاین کامل (IndexedDB + Service Worker)، نصب روی گوشی،
  موتور انطباق آیین‌نامه (۱۰ ماده + ۵ پیوست)، دو گزارش مستقل با خروجی Word/Excel/PDF/CSV و چاپ A4.
- **مرکز داده (`backend/` + `database/`)** — Express + SQLite؛ ثبت متمرکز صندوق/سند، پذیرش موارد انطباق
  با نام مجوزدهنده، گزارش‌های متمرکز، و تلفیق پشتیبان PWA با `POST /api/sync` (همه‌یا‌هیچ).
- **کیفیت (`tests/`, `scripts/`, CI)** — ۱۷۵ آزمون واحد برنامه، ۱۰ آزمون API، دروازهٔ ساختار،
  smoke مرورگری، و CI گیت‌لب روی هر MR.

## ساختار پروژه

```
.
├── frontend/            # برنامهٔ PWA — index.html, sw.js, manifest, icons
├── backend/              # API مرکزی — Express 5 + SQLite + آزمون‌ها
│   ├── src/              #   config, db (مایگریشن), store, validate, auth, routes
│   ├── tests/            #   آزمون‌های API
│   └── Dockerfile
├── database/             # migrations/ + مستندات اسکیما و ERD
├── docs/                 # معماری، API، استقرار، گزارش‌ها
├── tests/
│   ├── unit/             # آزمون واحد منطق برنامه (۱۷۵)
│   └── e2e/              # دود مرورگری و صفحه‌بندی PDF (Playwright)
├── scripts/
│   ├── check_structure.js   # دروازهٔ ساختار فرانت‌اند (CI)
│   └── publish/             # انتشار گیتهاب / گیت‌لب
├── .gitlab-ci.yml        # خط تولید: backend-tests + frontend-gate
└── docker-compose.yml
```

## شروع سریع

### برنامه (PWA)

- میزبانی‌شده: `https://abantouragency.github.io/Ateriad-Accounting/` → «نصب برنامه».
- محلی: `frontend/index.html` را در مرورگر باز کنید (بدون سرور).

### مرکز داده

```bash
cd backend
npm install
npm run seed        # اختیاری — دادهٔ نمونه
npm start           # http://localhost:8080  (API_KEY=... npm start برای احراز)
npm test            # ۱۰ آزمون API
```

پیکربندی از `backend/.env.example`؛ نمونه Docker: `docker compose up -d --build`.

## مستندات

| سند | محتوا |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | معماری، جریان داده، تصمیم‌های طراحی و بازنگری ساختار |
| [docs/API.md](docs/API.md) | مرجع کامل API و قرارداد همگام‌سازی |
| [database/SCHEMA.md](database/SCHEMA.md) · [ERD.md](database/ERD.md) | شِما و روابط جداول |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | اجرا، Docker، پروکسی، systemd، پشتیبان‌گیری |
| [docs/HANDOFF.md](docs/HANDOFF.md) | برگهٔ تحویل به کارشناس استقرار (چک‌لیست عملیاتی) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | فرایند شاخه + Merge Request |
| [SECURITY.md](SECURITY.md) | سیاست امنیت و حریم خصوصی |
| [CHANGELOG.md](CHANGELOG.md) | تاریخچهٔ نسخه‌ها |

## توسعه و آزمون

```bash
# فرانت‌اند (دروازهٔ ساختار + ۱۷۵ آزمون واحد)
node scripts/check_structure.js
node tests/unit/frontend.test.js

# بک‌اند
cd backend && npm test

# دود مرورگری (اختیاری — playwright)
python3 tests/e2e/smoke_v24.py
```

## انتشار

- **گیتهاب (میرور شخصی + میزبانی PWA):** `scripts/publish/github.sh "پیام"` — چیدمان تخت (PWA در ریشه + بک‌اند/مستندات)؛ همان قابلیت‌ها با ساختار تخت برای GitHub Pages.
- **گیت‌لب سازمان (مرجع اصلی):** `scripts/publish/gitlab.sh <شاخه> "پیام"` — پوش + ساخت MR خودکار؛
  قاعده: هر تغییر در شاخه و با Merge Request ([CONTRIBUTING.md](CONTRIBUTING.md)).

## وضعیت

- برنامه: **v2.6** — بهره‌برداری عملیاتی، بدون تغییر رفتار در این بازنگری.
- پلتفرم: **v3.0.0** — بک‌اند مرکزی، دیتابیس، CI و مستندات سازمانی.
- محدودیت‌های آگاهانه: بدون نقش‌ها/احراز کاربران (نقشهٔ راه)، مرکز داده بدون TLS داخلی در این مرحله.

## مجوز

Use-restricted — «شرکت کسب‌وکارهای تصویری آتریاد»؛ جزئیات در [LICENSE](LICENSE).

---

### Overview (EN)

Ateriad petty-cash suite: an offline-first single-file PWA (`frontend/`) with policy-compliance
engine and formal exports, plus a central Express + SQLite API (`backend/`, `database/`) that
consolidates PWA backups (`POST /api/sync`) and serves organization-wide reports. Quality gates:
175 unit tests, 10 API tests, structure gate and GitLab CI (branch + Merge Request workflow).
