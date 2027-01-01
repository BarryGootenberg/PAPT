// PAPT offline copy: keeps the app's own pages, artwork and fonts on the device so they open at once.
// It never touches the relay, so chats, photos and the family code are not stored here.
const CACHE = 'papt-static-v139';
// Only files that exist: one missing file here stops the whole offline copy from installing.
// Fighter and boss pictures are saved the first time they are shown.
const CORE = [
  './', 'bossfight.html', 'bank.js', 'card.html', 'encyclopedia.html', 'encyclopedia.js', 'shorthand-data.js', 'discover.js', 'barmitzvah.html', 'barmitzvah.js', 'barmitzvah-data.js', 'rabbi-audio.js', 'prayers.html', 'prayers-data.js', 'voice.js', 'stt.js', 'viz.js', 'hebrew-speech.js', 'nav.js', 'profile.js', 'turn.js', 'fight.js', 'hideout.html', 'hideout-engine.js', 'atlas.html', 'atlas.js', 'atlas-places.js', 'atlas-globe.js', 'atlas-data.js', 'atlas/world.js', 'home-fx.js', 'theme.js', 'theme.css', 'i18n.js', 'i18n/en.js', 'i18n/es.js', 'i18n/he.js', 'i18n/phrases.es.js', 'i18n/phrases.he.js', 'i18n/phrases.he-f.js', 'relay/progress.js', 'manifest.webmanifest', 'art/icon-192.png',
  // UI v3 + brand (Dec 17 2026): Digital Lingo page, logo, favicon, 3D icons.
  // AI Director book (Dec 17 2026): the page, its engine, the manuscript and the approved art.
  'aidirector.html', 'aidirector.js', 'aidirector/handbook.md', 'art/aid/p01-shield.webp', 'art/aid/s01-maya-eli.webp',
  'egp.html', 'art/grunk-confused.webp', 'art/grunk-think.webp', 'art/grunk-happy.webp', 'art/grunk-party.webp', 'lingo.html', 'tests.html', 'art/ui2/calendar.webp', 'art/ui2/trophy.webp', 'art/ui3/lock.webp', 'art/ui3/family.webp', 'art/ui3/moon.webp', 'art/ui3/ticket.webp', 'art/ui3/tick.webp', 'art/ui3/e-today.webp', 'art/ui3/xp.webp', 'art/ui3/watch.webp', 'art/ui3/quest.webp', 'art/ui3/mic.webp', 'art/ui3/pin-h.webp', 'art/ui3/monitor.webp', 'art/ui3/o-math.webp', 'art/ui3/o-science.webp', 'art/ui3/o-ela.webp', 'art/ui3/o-civics.webp', 'art/ui3/o-mix.webp', 'art/ui3/h-kitchen.webp', 'art/ui3/h-fixer.webp', 'art/ui3/h-home.webp', 'art/ui3/h-money.webp', 'art/ui3/h-work.webp', 'art/ui3/h-safety.webp', 'art/ui3/h-self.webp', 'art/ui3/h-ai.webp', 'art/ui3/binder.webp', 'art/ui3/p-en.webp', 'art/ui3/p-es.webp', 'art/ui3/p-he.webp', 'art/ui3/bm-torah.webp', 'art/ui3/bm-bday.webp', 'art/ui3/bm-star.webp', 'art/ui3/bm-read.webp', 'art/ui3/bm-haft.webp', 'art/ui3/m-firstblood.webp', 'art/ui3/m-flawless.webp', 'art/ui3/m-comeback.webp', 'art/ui3/m-marathon.webp', 'art/ui3/m-champion.webp', 'art/ui3/m-corefour.webp', 'art/ui3/m-elite.webp', 'art/ui3/m-legend.webp', 'art/ui3/m-overlord.webp', 'art/ui3/m-raid.webp', 'art/ui3/m-polyglot.webp', 'art/ui3/m-squad.webp', 'art/ui3/m-onfire.webp', 'art/ui3/m-unstop.webp', 'art/ui3/m-sharp.webp', 'art/ui3/m-arena.webp', 'art/ui3/t-about.webp', 'art/ui3/t-design.webp', 'art/ui3/t-badges.webp', 'art/ui3/t-forms.webp', 'art/ui3/e-new.webp', 'art/ui3/e-today.webp', 'art/ui3/e-curious.webp', 'art/ui3/e-math.webp', 'art/ui3/e-science.webp', 'art/ui3/e-ela.webp', 'art/ui3/e-civics.webp', 'art/ui3/e-cs.webp', 'art/ui3/e-spanish.webp', 'art/ui3/e-hebrew.webp', 'art/ui3/e-money.webp', 'art/ui3/e-health.webp', 'art/ui3/e-pe.webp', 'art/ui3/e-law.webp', 'art/ui3/e-art.webp', 'art/ui3/e-music.webp', 'favicon.ico', 'art/favicon-32.png', 'art/icon-180.png', 'art/brand/tutr-logo.webp', 'art/brand/tutr-mark.webp',
  'art/ui2/books.webp', 'art/ui2/candle.webp', 'art/ui2/check.webp', 'art/ui2/compass.webp', 'art/ui2/dict.webp', 'art/ui2/done.webp', 'art/ui2/globe.webp', 'art/ui2/hands.webp', 'art/ui2/home.webp', 'art/ui2/learn.webp', 'art/ui2/lingo.webp', 'art/ui2/navbooks.webp', 'art/ui2/navdict.webp', 'art/ui2/navglobe.webp', 'art/ui2/navscroll.webp', 'art/ui2/palette.webp', 'art/ui2/parent.webp', 'art/ui2/scroll.webp', 'art/ui2/signout.webp', 'art/ui2/sofa.webp', 'art/ui2/stuck.webp', 'art/ui2/swords.webp', 'assets/characters/b-math.webp', 'assets/characters/b-science.webp', 'assets/characters/b-ela.webp', 'assets/characters/b-civics.webp', 'assets/characters/b-spanish.webp', 'assets/characters/b-hebrew.webp', 'assets/characters/b-pe.webp', 'assets/characters/b-law.webp', 'assets/characters/b-cs.webp', 'assets/characters/b-art.webp', 'assets/characters/b-money.webp', 'assets/characters/b-overlord.webp', 'art/ui/check.webp', 'art/ui/stuck.webp', 'art/ui/learn.webp', 'art/ui/books.webp', 'art/ui/globe.webp', 'art/ui/dict.webp', 'art/ui/lingo.webp', 'art/ui/candle.webp', 'art/ui/scroll.webp', 'art/ui/couch.webp', 'art/ui/pan.webp', 'art/ui/wrench.webp', 'art/ui/house.webp', 'art/ui/coins.webp', 'art/ui/case.webp', 'art/ui/shield.webp', 'art/ui/heart.webp', 'art/ui/chip.webp',
  'art/b-overlord.webp', 'art/b-math.webp',
  // Orbital Drop: the game files and its own art (pilot pictures in assets/characters are saved when first shown).
  'character-animator.js', 'orbit-drop.js', 'assets/characters/manifest.json',
  'art/od-rocket.webp', 'art/od-flame.webp', 'art/od-cloud.webp', 'art/od-aurora.webp', 'art/od-mode.webp', 'art/od-chute.webp',
  'art/od-diver-space.webp', 'art/od-diver-thermal.webp', 'art/od-diver-hoodie.webp', 'art/od-diver-ground.webp',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  // cache: 'reload' skips the browser's own short-term cache, so a new install always saves the newest files.
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
    // no-cache: always ask GitHub whether the file changed, so an update shows on the next open.
    const fresh = (own ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => saved || Response.error());
    if (saved) { event.waitUntil(fresh); return saved; }
    return fresh;
  }));
});
