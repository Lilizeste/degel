// À chaque nouvelle version, changer ce numéro pour que le téléphone se mette à jour.
const CACHE = 'degel-1.1.1';
const FILES = ['./', 'index.html', 'style.css', 'lib.js', 'data.js', 'moteur.js', 'contenu.js', 'seance.js', 'jeux.js', 'ecrans.js', 'dico.txt', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'ui-cyr.woff2', 'ui-lat.woff2', 'texte-cyr.woff2', 'texte-lat.woff2', 'main-cyr.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('degel-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});
