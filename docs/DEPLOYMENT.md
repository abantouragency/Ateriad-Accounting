# استقرار

## ۱) برنامهٔ اصلی (PWA)

### میزبانی استاتیک (GitHub Pages — وضعیت کنونی)

ریپوی `abantouragency/Ateriad-Accounting` پوشهٔ ریشه را سرو می‌کند؛ فایل‌های PWA در `frontend/` منبع‌اند و با
`scripts/publish/github.sh` به‌صورت تخت در ریشهٔ میرور منتشر می‌شوند:

```bash
scripts/publish/github.sh "به‌روزرسانی PWA"
```

نشانی عمومی: `https://abantouragency.github.io/Ateriad-Accounting/` — کاربران PWA نصب‌شده با `sw.js`
نسخهٔ جدید را در اولین بارگذاری بعدی می‌گیرند (بعد از هر تغییر PWA، `VERSION` در `frontend/sw.js` را یکی افزایش دهید).

### میزبانی داخلی (پیشنهاد برای بهره‌برداری سازمانی)

همین سه فایل (`index.html`, `sw.js`, `manifest.webmanifest`) + `icons/` را روی هر وب‌سرور استاتیک داخلی بگذارید
(مسیر نسبی، بدون تنظیم خاص). HTTPS برای نصب PWA و Service Worker الزامی است.

## ۲) مرکز داده (API)

### اجرای محلی/دفتر

```bash
cd backend
npm install
# پیکربندی: cp .env.example .env و مقداردهی (حداقل API_KEY)
npm start            # روی 8080؛ مایگریشن‌ها خودکار اعمال می‌شوند
```

### Docker Compose

```bash
API_KEY=$(openssl rand -hex 32) docker compose up -d --build
# دیتابیس در backend/data/capitalist.db ماندگار می‌ماند
```

`Dockerfile` از `backend/` با زمینهٔ ریشهٔ پروژه ساخته می‌شود؛ مایگریشن‌ها داخل image و دیتابیس روی volume است.

### پشت پروکسی معکوس (nginx — نمونه)

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

TLS روی پروکسی (مثلاً certbot)؛ کلید API در سمت کلاینت نگه داشته می‌شود، نه در URL.

### systemd (نمونه)

```ini
[Unit]
Description=Capitalist API (Ateriad petty-cash)
After=network.target

[Service]
WorkingDirectory=/opt/capitalist/backend
Environment=NODE_ENV=production PORT=8080 DB_PATH=/var/lib/capitalist/capitalist.db
Environment=API_KEY=<کلید> LOG_LEVEL=info
ExecStart=/usr/bin/node src/server.js
Restart=always
User=capitalist

[Install]
WantedBy=multi-user.target
```

### به‌روزرسانی سرویس

```bash
sudo -u capitalist git pull            # پس از merge در main (MR)
sudo systemctl restart capitalist-api # مایگریشن‌های جدید خودکار اعمال می‌شوند
```

## ۳) پشتیبان‌گیری

```bash
sqlite3 backend/data/capitalist.db ".backup /backup/capitalist-$(date +%F).db"
```

- دورهٔ پیشنهادی: روزانه، نگهداری ۳۰ روز؛ فایل `.db` تک‌فایلی و قابل کپی سرد است.
- بازیابی: توقف سرویس → جایگزینی فایل → حذف `-wal/-shm` → راه‌اندازی.

## ۴) فرایند انتشار (از این پس)

1. شاخه از `main` (`feature/…` یا `fix/…`)، کامیت، پوش روی هر دو ریموت.
2. MR روی گیت‌لب (اسکریپت خودش می‌سازد) + PR روی گیتهاب؛ CI سبز.
3. Merge در `main` → deploy طبق بخش ۲ → تگ `vX.Y.Z` برای هر انتشار.

جزئیات و قواعد: [CONTRIBUTING.md](../CONTRIBUTING.md)

## ۵) محیط‌ها

| محیط | برنامه | مرکز داده |
|---|---|---|
| توسعه | `frontend/index.html` مستقیم در مرورگر / Pages | `npm start` بدون کلید (هشدار فعال) |
| آزمون (CI) | دروازهٔ ساختار + آزمون واحد | `npm test` روی دیتابیس موقت |
| عملیاتی | HTTPS داخلی یا Pages | Docker/systemd + TLS + کلید API |
