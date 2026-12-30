#!/usr/bin/env python3
"""تأیید انتقال نهایی به ریپوی رسمی گیت‌لب (بدون fetch سنگین):
- مقایسهٔ blob_id چند فایل کلیدی بین main رسمی و HEAD محلی
- اطلاعات کامیت main، تگ‌ها و وضعیت pipeline
توکن فقط از فایل‌های ignored خوانده می‌شود و هرگز چاپ نمی‌شود."""
import json, os, subprocess, sys, time, urllib.request, urllib.parse, urllib.error

TOKEN = os.environ.get('GITLAB_TOKEN', '').strip()
for p in ('/home/z/my-project/upload/گیت.env', '/home/z/my-project/scripts/attic/gitlab.env'):
    if not TOKEN and os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            if line.startswith('GITLAB_TOKEN='):
                TOKEN = line.split('=', 1)[1].strip()
                break
if not TOKEN:
    print('ERROR: token not found'); sys.exit(1)

BASE = os.environ.get('GITLAB_URL', 'https://git.ateriad.ir')
PID = int(os.environ.get('GITLAB_PID', '47'))
REF = os.environ.get('GITLAB_REF', 'main')

FILES = [
    'CHANGELOG.md',
    '.gitlab-ci.yml',
    'backend/package.json',
    'backend/src/app.js',
    'database/migrations/0001_init.sql',
    'docs/HANDOFF.md',
    'docs/DEPLOYMENT.md',
    'scripts/publish/gitlab.sh',
    'scripts/publish/github.sh',
    'frontend/sw.js',
    'frontend/manifest.webmanifest',
]

def api(method, path, body=None):
    last = None
    for attempt in range(4):
        req = urllib.request.Request(BASE + '/api/v4' + path, method=method,
            headers={'PRIVATE-TOKEN': TOKEN, 'Content-Type': 'application/json'},
            data=json.dumps(body).encode() if body is not None else None)
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                return r.status, json.loads(r.read() or b'{}')
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read() or b'{}')
            except Exception:
                return e.code, {}
        except Exception as e:
            last = e; time.sleep(1 + attempt * 2)
    print('NET-FAIL', method, path.split('?')[0], '→', type(last).__name__)
    return 0, {}

def local_blob(path):
    return subprocess.run(['git', 'rev-parse', 'HEAD:' + path],
                          capture_output=True, text=True).stdout.strip()

ok = bad = 0
print('== blob compare (official main vs local HEAD) ==')
for f in FILES:
    enc = urllib.parse.quote(f, safe='')
    st, d = api('GET', '/projects/%d/repository/files/%s?ref=%s' % (PID, enc, REF))
    rb = d.get('blob_id', '')
    lb = local_blob(f)
    if st == 200 and rb == lb:
        ok += 1
    else:
        bad += 1
        print('  MISMATCH %s: remote=%s local=%s (http %s)' % (f, rb[:12], lb[:12], st))
print('  identical: %d / %d' % (ok, ok + bad))

st, c = api('GET', '/projects/%d/repository/commits/%s' % (PID, REF))
if st == 200:
    print('== main commit ==')
    print('  id:', c.get('short_id'), '| parents:', len(c.get('parent_ids') or []))
    print('  message:', (c.get('message') or '').splitlines()[0][:100])
    print('  date:', c.get('committed_date'))

st, tgs = api('GET', '/projects/%d/repository/tags' % PID)
print('== tags ==')
if st == 200:
    for t in tgs:
        print('  %s → %s' % (t.get('name'), (t.get('commit') or {}).get('short_id')))
else:
    print('  ERR', st)

st, pls = api('GET', '/projects/%d/pipelines?per_page=5' % PID)
print('== pipelines ==')
if st == 200:
    for p in pls:
        print('  #%s %s (%s)' % (p.get('id'), p.get('status'), p.get('ref')))
else:
    print('  ERR', st)
