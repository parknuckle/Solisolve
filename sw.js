/* SoliSolve service worker: makes the game installable and playable offline.
 * Network first, so players always get the newest version when online;
 * the saved copy is used only when there's no connection. */
const CACHE = 'solisolve-v1';
const CORE = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/solitaire.js', 'js/phrase.js', 'js/solver.js', 'js/dealgen.js',
  'js/levels.js', 'js/storage.js', 'js/sound.js', 'js/cards.js', 'js/tutorial.js', 'js/game.js', 'js/dealworker.js',
  'assets/card-back.webp', 'assets/joker.webp', 'assets/icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
  );
});
