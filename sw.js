// PAPT offline copy: keeps the app's own pages, artwork and fonts on the device so they open at once.
// It never touches the relay, so chats, photos and the family code are not stored here.
const CACHE = 'papt-static-v10';
const CORE = [
  './', 'bossfight.html', 'manifest.webmanifest', 'art/icon-192.png',
  'art/empress.webp', 'art/titan.webp', 'art/hero-empress.webp', 'art/hero-titan.webp',
  'art/bg-empress.webp', 'art/bg-titan.webp', 'art/bg-arena.webp',
  'art/empress-intro.webp', 'art/empress-win.webp', 'art/titan-intro.webp', 'art/titan-win.webp',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin && url.pathname.startsWith(new URL('./', self.location).pathname);
  if (!own && !FONT_HOSTS.includes(url.hostname)) return;
  // Show the saved copy at once, and fetch a fresh one in the background for next time.
  event.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(req, { ignoreSearch: own && req.mode === 'navigate' });
    const fresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => saved || Response.error());
    if (saved) { event.waitUntil(fresh); return saved; }
    return fresh;
  }));
});
