// Tamagotchi III - Service Worker
// Network-first with cache fallback: always fresh when online, fully playable offline.

const CACHE = 'tamagotchiii-v1';
const ASSETS = [
    './',
    './index.html',
    './game.html',
    './styles.css',
    './sprites.js',
    './sprites-extra.js',
    './audio.js',
    './brain.js',
    './game.js',
    './favicon.svg',
    './manifest.json'
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    // Never intercept the bridge/Ollama API — those must hit the network
    if (url.pathname.includes('/api/')) return;
    if (e.request.method !== 'GET') return;

    e.respondWith(
        fetch(e.request)
            .then(res => {
                if (res.ok && url.origin === location.origin) {
                    const copy = res.clone();
                    caches.open(CACHE).then(c => c.put(e.request, copy));
                }
                return res;
            })
            .catch(() => caches.match(e.request))
    );
});
