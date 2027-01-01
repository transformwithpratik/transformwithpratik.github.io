// Writes sw.js (the service worker) with the list of files the app keeps on the phone.
//   node scripts/build-sw.mjs      run after every change to HTML, CSS, JS or assets; npm test checks it
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const walk = (dir, out = []) => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };
const url = (p) => `/${relative(root, p).split(sep).join('/')}`;

export function swSource() {
  // Pages that are complete without a connection, and every script and style they need.
  const pages = ['/app/', '/offline/', '/workouts/', '/food-pairing/', '/calculator/', ...readdirSync(join(root, 'workouts'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `/workouts/${d.name}/`)];
  const code = [...walk(join(root, 'js')).filter((p) => p.endsWith('.js') && !/[\\/]js[\\/](admin|portal)[\\/]/.test(p)), ...walk(join(root, 'css'))].map(url);
  const files = [...pages, ...code, '/assets/fonts/archivo.woff2', '/assets/fonts/archivo-rupee.woff2', '/assets/favicon.svg', '/assets/icon-192.png', '/site.webmanifest'];
  const hash = createHash('sha256');
  for (const f of files) hash.update(readFileSync(join(root, f.endsWith('/') ? `${f}index.html` : f)));
  const version = `${cfg.assetVersion}-${hash.digest('hex').slice(0, 8)}`;
  return `// Written by scripts/build-sw.mjs. Do not edit by hand.
// Keeps the exercise library, food pairing and calculators working without a connection.
// Pages and code come from the network first, so a new version of the site shows up straight away.
// Anything from Supabase (client data), YouTube or another site is never stored.
const CACHE = 'twp-${version}';
const FILES = ${JSON.stringify(files, null, 1)};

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
  if (/\\.(woff2|png|svg|jpg|webp|ico)$/.test(u.pathname)) { e.respondWith(still(req)); return; }
  if (/\\.(js|css|json|webmanifest)$/.test(u.pathname)) e.respondWith(fresh(req));
});
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(join(root, 'sw.js'), swSource()); console.log(`Wrote sw.js (${(swSource().match(/"\//g) || []).length} files)`); }
