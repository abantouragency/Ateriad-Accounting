#!/usr/bin/env node
/* دروازهٔ ساختار فرانت‌اند — همتای Node اسکریپت scripts/check_v2.py (برای CI بدون پایتون)
   استخراج بلوک‌های درون‌خطی index.html، نوشتن آینه‌ها در scripts/js/v2 (ورودی tests/unit)،
   بررسی نحوی با node --check، بازبینی نام آیکن‌ها، توابع تکراری و کلاس‌های CSS تعریف‌نشده. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const HTML = process.argv[2] || path.join(__dirname, '..', 'frontend', 'index.html');
const OUT = path.join(__dirname, 'js', 'v2');
const IDS = ['bootguard-js', 'core-js', 'store-js', 'ui1-js', 'ui2-js', 'ui3-js', 'ui4-js', 'ui5-js', 'fx-js'];

const html = fs.readFileSync(HTML, 'utf8');
const blocks = [...html.matchAll(/<script id="([a-z0-9-]+)">([\s\S]*?)<\/script>/g)].map(m => [m[1], m[2]]);
const found = blocks.map(b => b[0]);
const missing = IDS.filter(i => !found.includes(i));
if (missing.length || found.length !== IDS.length) {
  console.error('ERROR: script blocks', found, 'missing', missing);
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
let ok = true;
for (const [name, code] of blocks) {
  const p = path.join(OUT, name + '.js');
  fs.writeFileSync(p, code);
  const r = spawnSync(process.execPath, ['--check', p], { encoding: 'utf8' });
  const status = r.status === 0 ? 'ok' : 'SYNTAX ERROR';
  console.log(`${name}: ${code.split('\n').length} lines -> ${status}`);
  if (r.status !== 0) { ok = false; console.error((r.stderr || '').slice(0, 1500)); }
}
for (const sent of html.match(/<!--@@[A-Z0-9]+@@-->/g) || []) console.log('WARNING: sentinel leftover:', sent);

const allcode = blocks.map(b => b[1]).join('\n');
/* آیکن‌ها: کلیدهای شیء آیکن در core-js و مصرف‌های ic('name') و ico:'name' */
const coreBlock = (blocks.find(b => b[0] === 'core-js') || blocks[0])[1];
const icons = new Set([...coreBlock.matchAll(/^\s*([a-zA-Z]+):'</gm)].map(m => m[1]));
const used = new Set([
  ...[...allcode.matchAll(/\bic\('([a-zA-Z]+)'/g)].map(m => m[1]),
  ...[...allcode.matchAll(/ico:\s*'([a-zA-Z]+)'/g)].map(m => m[1])
]);
const unknown = [...used].filter(u => !icons.has(u)).sort();
console.log('icons defined:', icons.size, '| unknown icon names:', unknown.length ? unknown : 'none');
if (unknown.length) ok = false;

/* توابع سطح‌بالا تکراری */
const names = new Map();
for (const [, code] of blocks) {
  for (const m of code.matchAll(/^function ([A-Za-z0-9_]+)\(/gm)) names.set(m[1], (names.get(m[1]) || 0) + 1);
}
const dups = [...names].filter(([, c]) => c > 1).map(([n]) => n);
console.log('duplicate function declarations:', dups.length ? dups : 'none');
if (dups.length) ok = false;

/* کلاس‌های CSS: مصرف در رشته‌های literal vs تعریف‌شده (کلاس‌های پویا در DOM بررسی می‌شوند) */
const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
const defined = new Set([...css.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)].map(m => m[1]));
const jsClasses = new Set();
for (const m of allcode.matchAll(/class="([^"\'+]*)"/g)) {
  for (const c of m[1].split(/\s+/)) if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(c)) jsClasses.add(c);
}
for (const m of allcode.matchAll(/className ?= ?'([^']*)'/g)) for (const c of m[1].split(/\s+/)) jsClasses.add(c);
for (const m of allcode.matchAll(/className ?\+= ?' ?([a-zA-Z][a-zA-Z0-9_-]*)'/g)) jsClasses.add(m[1]);
const DYNAMIC_OK = new Set(['WordSection1']);
const unknownCls = [...jsClasses].filter(c => !defined.has(c) && !c.startsWith('ps-') && !DYNAMIC_OK.has(c)).sort();
console.log('CSS classes not defined (literal class strings):', unknownCls.length ? unknownCls : 'none');
if (unknownCls.length) ok = false;

console.log(ok ? 'OK' : 'PROBLEMS FOUND');
process.exit(ok ? 0 : 1);
