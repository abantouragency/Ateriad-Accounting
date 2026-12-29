#!/usr/bin/env python3
"""v2: extract inline <script> blocks, syntax-check with node, lint icon names and duplicate functions."""
import re, pathlib, subprocess, sys, collections

HTML = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download/سامانه-تنخواه-آتریاد.html')
OUT = pathlib.Path('/home/z/my-project/scripts/js/v2')
OUT.mkdir(parents=True, exist_ok=True)
IDS = ['bootguard-js', 'core-js', 'store-js', 'ui1-js', 'ui2-js', 'ui3-js', 'ui4-js', 'ui5-js', 'fx-js']

html = HTML.read_text(encoding='utf-8')
blocks = re.findall(r'<script id="([a-z0-9-]+)">(.*?)</script>', html, re.S)
found = [b[0] for b in blocks]
missing = [i for i in IDS if i not in found]
if missing or len(found) != len(IDS):
    print('ERROR: script blocks', found, 'missing', missing)
    raise SystemExit(1)
ok = True
for name, code in blocks:
    p = OUT / (name + '.js')
    p.write_text(code, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(p)], capture_output=True, text=True)
    status = 'ok' if r.returncode == 0 else 'SYNTAX ERROR'
    print(f'{name}: {len(code.splitlines())} lines -> {status}')
    if r.returncode != 0:
        ok = False
        print(r.stderr[:1500])
for sent in re.findall(r'<!--@@[A-Z0-9]+@@-->', html):
    print('WARNING: sentinel leftover:', sent)

allcode = '\n'.join(b[1] for b in blocks)
# icon names: literal first argument of ic('name' and ico:'name' (dynamic icon keys are checked in the browser)
core_block = next((b[1] for b in blocks if b[0] == 'core-js'), blocks[0][1])
icons = set(re.findall(r"^\s*([a-zA-Z]+):'<", core_block, re.M))
used = set(re.findall(r"\bic\('([a-zA-Z]+)'", allcode))
used |= set(re.findall(r"ico:\s*'([a-zA-Z]+)'", allcode))
unknown = sorted(u for u in used if u not in icons)
print('icons defined:', len(icons), '| unknown icon names:', unknown or 'none')
# duplicate top-level functions
names = collections.Counter()
for name, code in blocks:
    for fn in re.findall(r'^function ([A-Za-z0-9_]+)\(', code, re.M):
        names[fn] += 1
dups = [n for n, c in names.items() if c > 1]
print('duplicate function declarations:', dups or 'none')
# CSS classes used in literal class="..." strings vs defined (dynamic class names are audited on the live DOM)
css = re.search(r'<style>(.*?)</style>', html, re.S).group(1)
defined = set(re.findall(r'\.([a-zA-Z][a-zA-Z0-9_-]*)', css))
js_classes = set()
for m in re.findall(r'class="([^"\'+]*)"', allcode):
    for c in m.split():
        if re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]*', c):
            js_classes.add(c)
for m in re.findall(r"className ?= ?'([^']*)'", allcode):
    for c in m.split():
        js_classes.add(c)
for m in re.findall(r"className ?\+= ?' ?([a-zA-Z][a-zA-Z0-9_-]*)'", allcode):
    js_classes.add(m)
DYNAMIC_OK = {'WordSection1'}  # کلاس صفحه‌بندی Word که به‌صورت رشته در css خروجی ساخته می‌شود
unknown_cls = sorted(c for c in js_classes if c not in defined and not c.startswith('ps-') and c not in DYNAMIC_OK)
print('CSS classes not defined (literal class strings):', unknown_cls or 'none')
print('OK' if ok and not unknown and not dups and not unknown_cls else 'PROBLEMS FOUND')
