/* سامانه تنخواه‌گردان آتریاد — سرویس‌ورکر نصب و کار بدون شبکه */
const VERSION = 'atteriad-v2-3';
const PRECACHE = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isPart = url.pathname.includes('/parts/');
  /* صفحه و بخش‌های برنامه: اول شبکه، در نبود شبکه از حافظه (به‌روز ماندن نسخه) */
  if (isNav || isPart) {
    e.respondWith(fetch(req).then(res => {
      const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return res;
    }).catch(() => caches.match(req).then(h => h || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res && (res.status === 200 || res.type === 'opaque')) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
