#!/usr/bin/env bash
# انتشار میرور گیتهاب (چیدمان تخت: PWA در ریشه + بک‌اند/دیتابیس/مستندات) — بدون تغییر working tree
# توکن فقط از upload/گیت.env (GITHUB_TOKEN)؛ در argv یا خروجی چاپ نمی‌شود.
set -euo pipefail
cd /home/z/my-project

ENVF="upload/گیت.env"
[ -f "$ENVF" ] || { echo "ERROR: $ENVF not found"; exit 1; }

cat > /tmp/gh_askpass.sh <<'EOS'
#!/bin/sh
case "$1" in
  *Username*) echo "x-access-token" ;;
  *Password*) tr -d '\r' < /home/z/my-project/upload/گیت.env | grep -m1 '^GITHUB_TOKEN=' | cut -d= -f2- ;;
  *) echo "" ;;
esac
EOS
chmod 700 /tmp/gh_askpass.sh
trap 'rm -f /tmp/gh_askpass.sh /tmp/ghpush.err /tmp/gh_tmpidx' EXIT

git fetch -q origin
BASE=$(git rev-parse origin/main)
echo "remote tip: $(git log --oneline -1 origin/main)"

export GIT_INDEX_FILE=/tmp/gh_tmpidx
rm -f /tmp/gh_tmpidx
git read-tree "$BASE^{tree}"

add() { # $1=مسیر در درخت تخت  $2=فایل منبع
  local sha; sha=$(git hash-object -w "$2")
  git update-index --add --cacheinfo "100644,$sha,$1"
}

# PWA در ریشه (برای GitHub Pages)
for f in index.html sw.js manifest.webmanifest .nojekyll; do add "$f" "frontend/$f"; done
for icn in frontend/icons/*; do add "icons/$(basename "$icn")" "$icn"; done

# ریشه
for f in README.md CHANGELOG.md LICENSE CONTRIBUTING.md SECURITY.md .gitignore .editorconfig .dockerignore docker-compose.yml; do
  [ -f "$f" ] && add "$f" "$f" || echo "skip missing: $f"
done

# بک‌اند (بدون node_modules و data) + دیتابیس + مستندات + آزمون‌ها + ابزار
while IFS= read -r f; do add "$f" "$f"; done < <(
  find backend database docs tests \
       scripts/check_v2.py scripts/check_structure.js scripts/render_report.py scripts/publish scripts/dev \
       -type f ! -path 'backend/node_modules/*' ! -path 'backend/data/*' | sort
)

# مسیرهای حذف‌شده از چیدمان قدیم
git rm --cached -q scripts/test_v2.js 2>/dev/null || true
git rm --cached -q deploy_github.sh 2>/dev/null || true

NEWTREE=$(git write-tree)
unset GIT_INDEX_FILE

MSG="${1:-به‌روزرسانی میرور گیتهاب}"
COMMIT=$(git commit-tree "$NEWTREE" -p "$BASE" -m "$MSG")
echo "new commit: $COMMIT"

if GIT_ASKPASS=/tmp/gh_askpass.sh GIT_TERMINAL_PROMPT=0 git push -q origin "$COMMIT:refs/heads/main" 2>/tmp/ghpush.err; then
  echo "PUSH OK"
else
  echo "PUSH FAILED:"; cat /tmp/ghpush.err; exit 1
fi

git fetch -q origin
git log --oneline -2 origin/main
echo "---verify---"
sha_local=$(sha256sum frontend/index.html | cut -d' ' -f1)
sha_remote=$(git show origin/main:index.html | sha256sum | cut -d' ' -f1)
echo "sha256 local : $sha_local"
echo "sha256 remote: $sha_remote"
[ "$sha_local" = "$sha_remote" ] && echo "REMOTE IDENTICAL TO local frontend" || echo "MISMATCH!"
sw_local=$(sha256sum frontend/sw.js | cut -d' ' -f1)
sw_remote=$(git show origin/main:sw.js | sha256sum | cut -d' ' -f1)
[ "$sw_local" = "$sw_remote" ] && echo "sw.js IDENTICAL" || echo "sw.js MISMATCH!"
echo "---remote tree---"
git ls-tree --name-only origin/main
