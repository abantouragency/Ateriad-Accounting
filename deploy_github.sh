#!/usr/bin/env bash
# انتشار این پوشه به‌عنوان ریپازیتوری GitHub «Ateriad-Accounting» + فعال‌سازی Pages
# استفاده:  GH_USER=<نام‌کاربری> GH_TOKEN=<توکن repo> ./deploy_github.sh
set -euo pipefail
REPO="Ateriad-Accounting"
DIR="$(cd "$(dirname "$0")" && pwd)"
: "${GH_USER:?نام کاربری گیت‌هاب را در GH_USER بگذارید}"
: "${GH_TOKEN:?توکن دسترسی (repo + pages) را در GH_TOKEN بگذارید}"
AUTH="Authorization: Bearer $GH_TOKEN"
API="https://api.github.com"

echo "— ساخت ریپازیتوری (اگر موجود نباشد)…"
curl -sS -o /tmp/gh_repo.json -w "%{http_code}\n" -X POST "$API/user/repos" \
  -H "$AUTH" -H "Accept: application/vnd.github+json" \
  -d '{"name":"'"$REPO"'","description":"سامانه تنخواه‌گردان آتریاد — Ateriad Accounting","private":false,"has_issues":false,"has_wiki":false,"has_projects":false}' || true

echo "— پوش فایل‌ها…"
cd "$DIR"
git init -q -b main 2>/dev/null || git init -q
git add -A
git -c user.name="Ateriad Deploy" -c user.email="deploy@ateriad.local" commit -qm "سامانه تنخواه‌گردان آتریاد — نسخهٔ ۲ (PWA)" || echo "بدون تغییر برای کامیت"
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:$GH_TOKEN@github.com/$GH_USER/$REPO.git"
git push -qfu origin main:main

echo "— فعال‌سازی GitHub Pages…"
curl -sS -o /tmp/gh_pages.json -w "%{http_code}\n" -X POST "$API/repos/$GH_USER/$REPO/pages" \
  -H "$AUTH" -H "Accept: application/vnd.github+json" \
  -d '{"source":{"branch":"main","path":"/"}}' || true

echo "تمام شد: https://$GH_USER.github.io/$REPO/ (دقیقه‌ای برای به‌روزرسانی صبر کنید)"
