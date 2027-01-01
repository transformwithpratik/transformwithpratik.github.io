// Written by scripts/build-sw.mjs. Do not edit by hand.
// Keeps the exercise library, food pairing and calculators working without a connection.
// Pages and code come from the network first, so a new version of the site shows up straight away.
// Anything from Supabase (client data), YouTube or another site is never stored.
const CACHE = 'twp-2027010101-2be492bb';
const FILES = [
 "/app/",
 "/offline/",
 "/workouts/",
 "/food-pairing/",
 "/calculator/",
 "/workouts/back/",
 "/workouts/biceps/",
 "/workouts/calves/",
 "/workouts/chest/",
 "/workouts/core/",
 "/workouts/forearms/",
 "/workouts/full-body/",
 "/workouts/glutes/",
 "/workouts/hamstrings/",
 "/workouts/lower-back/",
 "/workouts/mobility/",
 "/workouts/quads/",
 "/workouts/shoulders/",
 "/workouts/traps/",
 "/workouts/triceps/",
 "/js/config.js",
 "/js/content/exercise-index.js",
 "/js/content/facts.js",
 "/js/content/muscles.js",
 "/js/content/pairings.js",
 "/js/content/videos.js",
 "/js/legacy-redirects.js",
 "/js/lib/app.js",
 "/js/lib/auth.js",
 "/js/lib/back.js",
 "/js/lib/body-map.js",
 "/js/lib/calc.js",
 "/js/lib/charts.js",
 "/js/lib/exercises.js",
 "/js/lib/facts.js",
 "/js/lib/height.js",
 "/js/lib/icons.js",
 "/js/lib/motion.js",
 "/js/lib/pairings.js",
 "/js/lib/photo-cover.js",
 "/js/lib/plan-page.js",
 "/js/lib/portal.js",
 "/js/lib/render.js",
 "/js/lib/rest.js",
 "/js/lib/seo.js",
 "/js/lib/settings.js",
 "/js/lib/site.js",
 "/js/lib/supabase.js",
 "/js/lib/thali.js",
 "/js/lib/util.js",
 "/js/lib/videos.js",
 "/js/pages/about.js",
 "/js/pages/app.js",
 "/js/pages/basic.js",
 "/js/pages/book.js",
 "/js/pages/calculator.js",
 "/js/pages/food-pairing.js",
 "/js/pages/home.js",
 "/js/pages/muscle.js",
 "/js/pages/nutrition.js",
 "/js/pages/print-page.js",
 "/js/pages/recipe.js",
 "/js/pages/review.js",
 "/js/pages/science.js",
 "/js/pages/transformation-story.js",
 "/js/pages/transformations.js",
 "/js/pages/workouts.js",
 "/css/app.css",
 "/css/site.css",
 "/assets/fonts/archivo.woff2",
 "/assets/fonts/archivo-rupee.woff2",
 "/assets/favicon.svg",
 "/assets/icon-192.png",
 "/site.webmanifest"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('twp-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const keep = async (req, res) => { if (res.ok && res.type === 'basic' && !res.redirected) { const c = await caches.open(CACHE); await c.put(req, res.clone()); } return res; };
const find = (req) => caches.match(req, { ignoreSearch: true });
// Network first, but a slow connection gets the stored copy after four seconds.
async function fresh(req) {
  const stored = await find(req);
  const net = fetch(req).then((r) => keep(req, r));
  if (!stored) return net;
  return Promise.race([net.catch(() => stored), new Promise((r) => { setTimeout(() => r(stored), 4000); })]);
}
async function page(req) {
  try { return await fresh(req); } catch {
    const path = new URL(req.url).pathname;
    return (await caches.match(path.endsWith('/') ? path : path + '/')) || (await caches.match('/offline/')) || Response.error();
  }
}
async function still(req) { return (await find(req)) || keep(req, await fetch(req)); }

self.addEventListener('fetch', (e) => {
  const { request: req } = e; const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname === '/sw.js') return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  if (/\.(woff2|png|svg|jpg|webp|ico)$/.test(u.pathname)) { e.respondWith(still(req)); return; }
  if (/\.(js|css|json|webmanifest)$/.test(u.pathname)) e.respondWith(fresh(req));
});
