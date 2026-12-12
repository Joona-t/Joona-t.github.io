/* LoveSpark ultra-low-latency service worker.
 * - Versioned/immutable assets (WOFF2 fonts, WebP/AVIF art, ?v= CSS/JS): cache-first (0 ms local hit,
 *   bypassing GitHub Pages' Cache-Control: max-age=600 ceiling).
 * - HTML navigations: stale-while-revalidate (instant paint from cache + silent background refresh).
 * - Video Range requests, cross-origin URLs, and /cdn-cgi/* bypass untouched.
 */
'use strict';

const CACHE = 'lovespark-2026-12-12-vroom1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('lovespark-') && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isImmutableAsset(url) {
  const p = url.pathname;
  if (p.startsWith('/assets/fonts/') && p.endsWith('.woff2')) return true;
  if (/\.(?:webp|avif|png|jpe?g|ico|svg)$/i.test(p)) return true;
  if (url.searchParams.has('v') && /\.(?:css|js)$/i.test(p)) return true;
  return false;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/cdn-cgi/')) return;

  if (isImmutableAsset(url)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          if (hit) return hit;
          return fetch(req).then((res) => {
            if (res.ok && res.type === 'basic') cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          const fresh = fetch(req).then((res) => {
            if (res.ok && res.type === 'basic') cache.put(req, res.clone());
            return res;
          }).catch(() => hit);
          if (hit) {
            event.waitUntil(fresh);
            return hit;
          }
          return fresh;
        })
      )
    );
  }
});
