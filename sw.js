/* Mesa Cega — Service Worker (PWA offline-first para o app shell) */
const VERSION = 'mesa-cega-v5';
const BASE = new URL('./', self.location.href);
const asset = (p) => new URL(p, BASE).href;
const APP_SHELL = asset('mesa_cega_poker_club.html');

const PRECACHE = [
    'mesa_cega_poker_club.html',
    'manifest.webmanifest',
    'css/base.css',
    'css/table.css',
    'css/panels.css',
    'css/screens.css',
    'assets/fonts/fonts.css',
    'assets/fonts/fraunces-normal.woff2',
    'assets/fonts/fraunces-italic.woff2',
    'assets/fonts/manrope-normal.woff2',
    'vendor/peerjs.min.js',
    'vendor/qrcode.min.js',
    'reader.js',
    'fx.js',
    'app.js',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-512-maskable.png',
    'icons/apple-touch-icon.png',
    'icons/favicon-32.png'
].map(asset);

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSION)
            .then((cache) => cache.addAll(PRECACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return; // APIs externas seguem direto para a rede

    // Navegações: rede primeiro (mantém o app atualizado), cache como fallback offline
    if (req.mode === 'navigate') {
        const appPath = new URL(APP_SHELL).pathname;
        event.respondWith(
            fetch(req)
                .then((res) => {
                    // Só renova o app shell quando a navegação é do próprio shell
                    // (index.html redireciona para ele e não pode sobrescrever o cache)
                    if (res && res.ok && url.pathname === appPath) {
                        const copy = res.clone();
                        caches.open(VERSION).then((cache) => cache.put(APP_SHELL, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(async () => {
                    const cache = await caches.open(VERSION);
                    return (await cache.match(APP_SHELL)) ||
                        (await cache.match(APP_SHELL, { ignoreSearch: true })) ||
                        Response.error();
                })
        );
        return;
    }

    // Estáticos do mesmo domínio: cache primeiro, atualizando em segundo plano
    event.respondWith(
        caches.open(VERSION).then(async (cache) => {
            const cached = await cache.match(req, { ignoreSearch: true });
            const network = fetch(req)
                .then((res) => {
                    if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
                    return res;
                })
                .catch(() => null);
            if (cached) return cached;
            const fresh = await network;
            return fresh || Response.error();
        })
    );
});

self.addEventListener('message', (event) => {
    if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
