#!/usr/bin/env bash
# پوش روی گیت‌لب سازمان (HTTPS + توکن) و ایجاد درخواست ادغام (MR) برای شاخه‌های غیر main
# توکن: متغیر محیط GITLAB_TOKEN یا خط GITLAB_TOKEN= در upload/گیت.env (هرگز چاپ نمی‌شود)
#   اسکوپ لازم: api + write_repository
# استفاده:  scripts/publish/gitlab.sh [شاخه] "پیام"
set -euo pipefail
cd /home/z/my-project

ENVF="upload/گیت.env"
TOKEN="${GITLAB_TOKEN:-}"
[ -z "$TOKEN" ] && [ -f "$ENVF" ] && TOKEN=$(tr -d '\r' < "$ENVF" | grep -m1 '^GITLAB_TOKEN=' | cut -d= -f2- || true)
[ -n "$TOKEN" ] || { echo "ERROR: GITLAB_TOKEN پیدا نشد (env یا upload/گیت.env)"; exit 1; }

GITLAB_URL="${GITLAB_URL:-https://git.ateriad.ir}"
PROJECT="${GITLAB_PROJECT:-accounting/capitalist}"
BRANCH="${1:-main}"
MSG="${2:-به‌روزرسانی سامانهٔ تنخواه‌گردان}"

git remote get-url gitlab >/dev/null 2>&1 || git remote add gitlab "$GITLAB_URL/$PROJECT.git"
ENC=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$PROJECT")
echo "target: $GITLAB_URL/$PROJECT -> $BRANCH"

export GL_TOKEN="$TOKEN"
cat > /tmp/gl_askpass.sh <<'EOS'
#!/bin/sh
case "$1" in
  *Username*) echo "oauth2" ;;
  *Password*) echo "$GL_TOKEN" ;;
  *) echo "" ;;
esac
EOS
chmod 700 /tmp/gl_askpass.sh
trap 'rm -f /tmp/gl_askpass.sh /tmp/gl_mr.json' EXIT

GIT_ASKPASS=/tmp/gl_askpass.sh GIT_TERMINAL_PROMPT=0 git push "$GITLAB_URL/$PROJECT.git" "HEAD:refs/heads/$BRANCH"

if [ "$BRANCH" != "main" ]; then
  BODY=$(python3 - "$MSG" "$BRANCH" <<'PY'
import json, sys
print(json.dumps({"source_branch": sys.argv[2], "target_branch": "main",
                  "title": sys.argv[1][:250], "description": sys.argv[1],
                  "remove_source_branch": True}))
PY
)
  HTTP=$(curl -s -o /tmp/gl_mr.json -w '%{http_code}' -X POST \
    "$GITLAB_URL/api/v4/projects/$ENC/merge_requests" \
    -H "PRIVATE-TOKEN: $TOKEN" -H 'Content-Type: application/json' -d "$BODY")
  if [ "$HTTP" = "201" ]; then
    echo "MR: $(python3 -c "import json; print(json.load(open('/tmp/gl_mr.json'))['web_url'])")"
  else
    echo "MR FAILED ($HTTP):"; head -c 400 /tmp/gl_mr.json; echo
  fi
fi
echo "PUSH DONE ($BRANCH)"
