#!/usr/bin/env python3
"""بررسی/راه‌اندازی پروژهٔ گیت‌لب از طریق API.
توکن از env یا فایل‌های ignored خوانده می‌شود و هرگز چاپ نمی‌شود.
گزینه‌ها: --create (ساخت پروژه در صورت نبود)، --tag v3.0.0 (ساخت تگ روی main)، --pipeline (وضعیت خط تولید)"""
import json, os, sys, time, urllib.request, urllib.parse, urllib.error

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
PROJECT = os.environ.get('GITLAB_PROJECT', 'accounting/capitalist')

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
            last = e; time.sleep(2 + attempt * 2)
    print('NET-FAIL', method, path, '→', type(last).__name__)
    return 0, {}

st, user = api('GET', '/user')
print('auth:', 'OK' if st == 200 else 'FAILED (%d)' % st)
if st != 200:
    sys.exit(1)

enc = urllib.parse.quote(PROJECT, safe='')
st, pr = api('GET', '/projects/' + enc)
if st == 404:
    if '--create' not in sys.argv:
        print('project: MISSING (برای ساخت --create بدهید)')
        sys.exit(2)
    namespace = PROJECT.split('/')[0]
    stg, grp = api('GET', '/groups/' + urllib.parse.quote(namespace, safe=''))
    body = {'name': PROJECT.split('/')[1], 'path': PROJECT.split('/')[1]}
    if stg == 200:
        body['namespace_id'] = grp['id']
    stc, pr = api('POST', '/projects', body)
    if stc not in (200, 201):
        print('create: FAILED (%d) %s' % (stc, pr.get('message', '')))
        sys.exit(1)
    print('create: OK')
else:
    print('project: OK (id %s)' % pr.get('id'))

print('web_url:', pr.get('web_url'))
print('default_branch:', pr.get('default_branch') or '(none)')
print('empty_repo:', pr.get('empty_repo', '?'))
pid = pr.get('id')
if pid:
    st, brs = api('GET', '/projects/%d/repository/branches' % pid)
    if st == 200:
        print('branches:', [(b['name'], (b.get('commit') or {}).get('short_id')) for b in brs])
    else:
        print('branches: ERR %s' % st)

if '--create-main' in sys.argv:
    src = 'initial-import'
    i = sys.argv.index('--create-main')
    if len(sys.argv) > i + 1 and not sys.argv[i + 1].startswith('--'):
        src = sys.argv[i + 1]
    st, br = api('POST', '/projects/%d/repository/branches' % pid, {'branch': 'main', 'ref': src})
    print('create main from', src + ':', 'OK' if st in (200, 201) else 'FAILED (%d) %s' % (st, br.get('message', br)))

if '--mr' in sys.argv:
    src = 'initial-import'
    i = sys.argv.index('--mr')
    if len(sys.argv) > i + 1 and not sys.argv[i + 1].startswith('--'):
        src = sys.argv[i + 1]
    st, mr = api('POST', '/projects/%d/merge_requests' % pid,
                 {'source_branch': src, 'target_branch': 'main', 'title': 'راه‌اندازی اولیه — پلتفرم ۳٫۰٫۰',
                  'remove_source_branch': True})
    print('MR:', 'OK ' + (mr.get('web_url') or '') if st in (200, 201) else 'FAILED (%d) %s' % (st, mr.get('message', mr)))

if '--del-branch' in sys.argv:
    i = sys.argv.index('--del-branch')
    name = sys.argv[i + 1] if len(sys.argv) > i + 1 else 'initial-import'
    st, _ = api('DELETE', '/projects/%d/repository/branches/%s' % (pid, urllib.parse.quote(name, safe='')))
    print('delete branch %s:' % name, 'OK' if st == 204 else 'FAILED (%s)' % st)

if '--del-project' in sys.argv:
    st, dl = api('/projects/%d' % pid, 'DELETE')
    print('delete project %s:' % pid, 'OK (marked for deletion)' if st in (200, 202) else 'FAILED (%s) %s' % (st, dl.get('message', dl)))

if '--tag' in sys.argv:
    tag = 'v3.0.0'
    st, tg = api('POST', '/projects/%d/repository/tags' % pid, {'tag_name': tag, 'ref': 'main'})
    print('tag %s:' % tag, 'OK' if st in (200, 201) else 'FAILED (%d) %s' % (st, tg.get('message', '')))

if '--pipeline' in sys.argv:
    st, pls = api('GET', '/projects/%d/pipelines?per_page=3' % pid)
    if st == 200:
        print('pipelines:', [(p.get('id'), p.get('status'), p.get('ref')) for p in pls])
    else:
        print('pipelines: ERR %s' % st)
