// 오프라인에서도 열리도록: 온라인이면 새 파일, 아니면 저장본
const CACHE = 'chongmu-1', FILES = ['./','index.html','style.css','core.js','app.js','xlsx.min.js','manifest.webmanifest','icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
