// PDFMaxx — Offline Progressive Web App (PWA) Service Worker (Next.js Static Export)
const CACHE_NAME = 'pdfmaxx-nextjs-v2';

const PRECACHE_ASSETS = [
  './',
  './recipes/',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './workers/pdf.worker.min.mjs'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('Pre-cache error (non-fatal):', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cachedResp) => {
      if (cachedResp) {
        if (req.mode === 'navigate') {
          fetch(req).then((netResp) => {
            if (netResp && netResp.status === 200) {
              caches.open(CACHE_NAME).then((c) => c.put(req, netResp));
            }
          }).catch(() => {});
        }
        return cachedResp;
      }

      return fetch(req).then((netResp) => {
        if (!netResp || netResp.status !== 200) {
          return netResp;
        }
        const respClone = netResp.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(req, respClone);
        });
        return netResp;
      }).catch((fetchErr) => {
        if (req.mode === 'navigate') {
          return caches.match('./');
        }
        throw fetchErr;
      });
    })
  );
});
