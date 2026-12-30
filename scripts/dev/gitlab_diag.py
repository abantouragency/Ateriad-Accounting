#!/usr/bin/env python3
"""تشخیص علت رد پوش: قواعد push، شاخه‌های محافظت‌شده و سطح دسترسی توکن."""
import json, os, sys, time, urllib.request, urllib.error

TOKEN = ''
for p in ('/home/z/my-project/upload/گیت.env', '/home/z/my-project/scripts/attic/gitlab.env'):
    if not TOKEN and os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            if line.startswith('GITLAB_TOKEN='):
                TOKEN = line.split('=', 1)[1].strip(); break
BASE = 'https://git.ateriad.ir'

def api(path):
    last = None
    for attempt in range(4):
        req = urllib.request.Request(BASE + '/api/v4' + path, headers={'PRIVATE-TOKEN': TOKEN})
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                return r.status, json.loads(r.read() or b'{}')
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read() or b'{}')
            except Exception:
                return e.code, {}
        except Exception as e:
            last = e; time.sleep(2 + attempt * 2)
    print('NET-FAIL', path, '→', type(last).__name__)
    return 0, {}

st, u = api('/user')
print('user:', st, u.get('username'), '| state:', u.get('state'), '| email-set:', bool(u.get('email')))
st, pr = api('/projects/47')
perm = (pr.get('permissions') or {})
print('project access: project=', (perm.get('project_access') or {}).get('access_level'),
      'group=', (perm.get('group_access') or {}).get('access_level'),
      '| visibility:', pr.get('visibility'), '| merge_method:', pr.get('merge_method'))
st, pb = api('/projects/47/protected_branches')
print('protected_branches:', st, [(b.get('name'), b.get('push_access_levels'), b.get('merge_access_levels')) for b in pb] if st == 200 else pb)
st, rule = api('/projects/47/push_rule')
print('push_rule:', st, json.dumps(rule, ensure_ascii=False)[:400] if st == 200 else rule.get('message', ''))
st, mem = api('/projects/47/members/all')
print('members:', st, [(m.get('username'), m.get('access_level')) for m in mem] if st == 200 else mem)
