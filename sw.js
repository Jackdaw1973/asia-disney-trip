// Service Worker for offline PWA support
const CACHE_NAME = 'asia-disney-planner-v2';
// Relative so the app also works from a sub-path. Required assets first, optional ones after.
const REQUIRED = ['./', './index.html', './offline.html', './js/data.js', './js/logic.js', './js/legacy.js', './js/render.js', './js/actions.js'];
const OPTIONAL = ['./manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
    e.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(REQUIRED);
        for (const url of OPTIONAL) {
            try { await cache.add(url); } catch (err) { /* optional asset missing: ignore */ }
        }
    })());
});
// The page asks a waiting worker to take over once the user taps Reload.
self.addEventListener('message', e => {
    if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e => {
    e.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});
// Network first so updates reach installed copies; the cache is the offline fallback.
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    e.respondWith((async () => {
        try {
            const res = await fetch(e.request);
            if (res && res.ok && new URL(e.request.url).origin === self.location.origin) {
                const copy = res.clone();
                caches.open(CACHE_NAME).then(c => c.put(e.request, copy)).catch(() => {});
            }
            return res;
        } catch (err) {
            const hit = await caches.match(e.request, { ignoreSearch: true });
            if (hit) return hit;
            if (e.request.mode === 'navigate') {
                const page = await caches.match('./index.html');
                if (page) return page;
                const off = await caches.match('./offline.html');
                if (off) return off;
            }
            throw err;
        }
    })());
});
