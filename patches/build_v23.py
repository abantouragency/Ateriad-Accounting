#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ساخت نسخهٔ ۲٫۳ برنامهٔ آتریاد از پایهٔ ۲٫۲ — بازکردن بستهٔ وصله‌ها و اجرای آن‌ها روی index.html
   درستی خروجی با sha256 تضمین می‌شود؛ اگر برنامه از قبل ۲٫۳ بود، بدون خطا خارج می‌شود."""
import base64, hashlib, io, lzma, os, subprocess, sys

P = 'index.html'
BUNDLE = 'patches/v23patches.xz.b64'
EXP_XZ = '294c55aad3f1f9da8507d525941c182d443d7b611d0b1f646be15f8f32638124'
EXP_HTML = 'ad216549205d768fcb8f2fcccafbc7bcbaf57a149c42970b4ef17628c81b8ae3'
MARK = 'نسخه ۲٫۳'

html = io.open(P, encoding='utf-8').read()
if MARK in html:
    print('index.html already v2.3 — skip')
    sys.exit(0)

b64 = io.open(BUNDLE, encoding='ascii').read()
raw = base64.b64decode(''.join(b64.split()))
h1 = hashlib.sha256(raw).hexdigest()
if h1 != EXP_XZ:
    print('BUNDLE HASH MISMATCH:', h1); sys.exit(1)

py = lzma.decompress(raw, format=lzma.FORMAT_XZ).decode('utf-8')
io.open('patches/all-v23.py', 'w', encoding='utf-8').write(py)
r = subprocess.run([sys.executable, 'patches/all-v23.py'])
if r.returncode != 0:
    print('patch run FAILED'); sys.exit(r.returncode or 1)

html = io.open(P, encoding='utf-8').read()
h2 = hashlib.sha256(html.encode('utf-8')).hexdigest()
if h2 != EXP_HTML:
    print('HTML HASH MISMATCH:', h2); sys.exit(1)
print('index.html rebuilt and verified — v2.3, sha256 OK,', html.count('\n') + 1, 'lines')
