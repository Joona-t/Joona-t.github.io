/* LoveSpark low-latency service worker.
 * - Immutable/versioned assets (WOFF2 fonts, hashed /reads/covers/*.webp, ?v= CSS/JS/images/bins):
 *   cache-first (0 ms local hit, bypassing GitHub Pages' Cache-Control: max-age=600 ceiling).
 * - Unversioned images (WebP/AVIF/PNG/JPG/ICO/SVG without ?v=): stale-while-revalidate with
 *   cache: 'no-cache' so repeat paints stay 0 ms while in-place gallery reshoots still update.
 * - HTML navigations: network-first with cache: 'no-cache' (always renders fresh deploys on load #1,
 *   while keeping cached offline / 5xx fallback and preserving native redirect handling).
 * - Video Range requests, cross-origin URLs, and /cdn-cgi/* bypass untouched.
 */
'use strict';

const CACHE = 'lovespark-2026-12-19-covers1';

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
  if (/^\/reads\/covers\/[a-f0-9]{12}\.webp$/i.test(p)) return true;
  if (url.searchParams.has('v') && /\.(?:css|js|webp|avif|png|jpe?g|ico|svg|bin)$/i.test(p)) return true;
  return false;
}

function isUnversionedImage(url) {
  return /\.(?:webp|avif|png|jpe?g|ico|svg)$/i.test(url.pathname);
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

  if (isUnversionedImage(url)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          const fresh = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
            .then((res) => {
              if (res.ok && res.type === 'basic') cache.put(req, res.clone());
              return res;
            })
            .catch((err) => {
              if (hit) return hit;
              throw err;
            });
          if (hit) {
            event.waitUntil(fresh);
            return hit;
          }
          return fresh;
        })
      )
    );
    return;
  }

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    const redirectMode = req.mode === 'navigate' ? 'manual' : 'follow';
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        fetch(req.url, { cache: 'no-cache', credentials: 'same-origin', redirect: redirectMode })
          .then((res) => {
            if (res.type === 'opaqueredirect') return res;
            if (res.ok && res.type === 'basic') {
              cache.put(req, res.clone());
              return res;
            }
            if (res.status >= 500) {
              return cache.match(req).then((hit) => hit || res);
            }
            return res;
          })
          .catch((err) =>
            cache.match(req).then((hit) => {
              if (hit) return hit;
              throw err;
            })
          )
      )
    );
  }
});
