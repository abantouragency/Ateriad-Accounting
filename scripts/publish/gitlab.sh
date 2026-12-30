#!/usr/bin/env bash
# پوش روی گیت‌لب سازمان + درخواست ادغام (MR) برای شاخه‌های غیر main
# حالت‌ها:
#   1) HTTPS + توکن (پیش‌فرض): GITLAB_TOKEN در env یا upload/گیت.env — اسکوپ api + write_repository
#   2) SSH:  GITLAB_SSH=1 — با کلید scripts/attic/ssh/id_ed25519_gitlab (پس از ثبت Deploy Key)؛ MR نمی‌سازد (API توکن می‌خواهد)
#   3) GITLAB_BOOTSTRAP=1 — کامیت آغازین بدون والد از درخت HEAD (تاریخچهٔ تمیز برای راه‌اندازی نخستین main)
# استفاده:  scripts/publish/gitlab.sh [شاخه] "پیام"
set -euo pipefail
cd /home/z/my-project

ENVF="upload/گیت.env"
TOKEN="${GITLAB_TOKEN:-}"
for ENVF in "upload/گیت.env" "scripts/attic/gitlab.env"; do
  [ -z "$TOKEN" ] && [ -f "$ENVF" ] && TOKEN=$(tr -d '\r' < "$ENVF" | grep -m1 '^GITLAB_TOKEN=' | cut -d= -f2- || true)
done

GITLAB_URL="${GITLAB_URL:-https://git.ateriad.ir}"
PROJECT="${GITLAB_PROJECT:-accounting/capitalist}"
BRANCH="${1:-main}"
MSG="${2:-به‌روزرسانی سامانهٔ تنخواه‌گردان}"
SSH_KEY="scripts/attic/ssh/id_ed25519_gitlab"
SSH_PORT="${GITLAB_SSH_PORT:-2222}"

git remote get-url gitlab >/dev/null 2>&1 || git remote add gitlab "$GITLAB_URL/$PROJECT.git"
echo "target: $GITLAB_URL/$PROJECT -> $BRANCH"

REF="HEAD"
if [ "${GITLAB_BOOTSTRAP:-0}" = "1" ]; then
  REF=$(git commit-tree "HEAD^{tree}" -m "$MSG")
  echo "bootstrap commit (بدون والد): $REF"
fi

if [ "${GITLAB_SSH:-0}" = "1" ]; then
  [ -f "$SSH_KEY" ] || { echo "ERROR: کلید SSH نیست: $SSH_KEY (ابتدا: python3 scripts/dev/gen_ssh_key.py)"; exit 1; }
  GIT_SSH_COMMAND="python3 /home/z/my-project/scripts/dev/git-ssh.py" \
    git push "ssh://git@git.ateriad.ir:${SSH_PORT}/${PROJECT}.git" "$REF:refs/heads/$BRANCH"
  echo "PUSH DONE (ssh) ($BRANCH)"
  [ "$BRANCH" != "main" ] && echo "برای ساخت MR: توکن API بدهید (GITLAB_SSH=0 و GITLAB_TOKEN=...)"
  exit 0
fi

[ -n "$TOKEN" ] || { echo "ERROR: GITLAB_TOKEN پیدا نشد (env یا upload/گیت.env) — یا GITLAB_SSH=1 با کلید ثبت‌شده"; exit 1; }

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

GIT_ASKPASS=/tmp/gl_askpass.sh GIT_TERMINAL_PROMPT=0 git push "$GITLAB_URL/$PROJECT.git" "$REF:refs/heads/$BRANCH"

if [ "$BRANCH" != "main" ]; then
  ENC=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$PROJECT")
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
