// TimeGrid(時間割)Service Worker
// 時間割を更新したら CACHE_VERSION の数字を上げると、確実に新しいキャッシュへ切り替わります。
const CACHE_VERSION = 'v15';
const CACHE_NAME = `timegrid-${CACHE_VERSION}`;
const PRECACHE = [
  './',
  './index.html',
  './today.html',
  './today.webmanifest',
  './manifest.webmanifest',
  './logo-arrival.js',
  './logo-intro.js',
  './logo-sprites.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('timegrid-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 動画は Service Worker を通さず、ブラウザに直接読ませる(途中再生のため)
  if (url.pathname.endsWith('.mp4')) return;

  // ページ本体:ネット優先(最新の時間割を表示)、圏外ならキャッシュ
  // today.html(今日の予定)は別のページなので、控えも分けて持つ
  if (req.mode === 'navigate') {
    const page = url.pathname.endsWith('/today.html') ? './today.html' : './index.html';
    event.respondWith(
      fetch(req)
        .then((res) => {
          // エラーページ(404・5xx)で、圏外用の控えを上書きしない
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(page, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(page).then((res) => res || caches.match('./'))
        )
    );
    return;
  }

  // アイコンなどの静的ファイル:キャッシュ優先
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});
