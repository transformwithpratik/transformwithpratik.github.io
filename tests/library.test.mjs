// Exercise library, food pairing and the phone app files.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
import { readLibrary } from '../scripts/build-exercises.mjs'; import { swSource } from '../scripts/build-sw.mjs';
import { MUSCLES } from '../js/content/muscles.js'; import { ROWS } from '../js/content/exercise-index.js';
import { FOODS, GROUPS, PROOF, STUDIES, VITC, WHY, findFoods } from '../js/content/pairings.js'; import { resultOf } from '../js/lib/pairings.js'; import { mergedExercises } from '../js/lib/exercises.js';
const at = (p) => new URL(`../${p}`, import.meta.url); const lib = readLibrary();

test('every exercise is complete', () => {
  assert.ok(lib.length >= 150); assert.equal(new Set(lib.map((x) => x.slug)).size, lib.length); assert.equal(new Set(lib.map((x) => x.name.toLowerCase())).size, lib.length);
  for (const x of lib) { assert.ok(x.steps.length >= 3 && x.cues.length >= 2 && x.mistakes.length >= 2 && x.swaps.length >= 1 && x.dose && x.summary, `${x.slug} is thin`); assert.ok(x.summary.length <= 300, x.slug); assert.ok(!x.swaps.includes(x.slug), `${x.slug} swaps for itself`); assert.ok(x.video, `${x.slug} has no video`); }
  const shared = Object.values(lib.reduce((o, x) => { (o[x.video.id] ||= []).push(x.slug); return o; }, {})).filter((v) => v.length > 1); assert.deepEqual(shared, [['chest-dip', 'triceps-dip']]);
});
test('the built pages and the small index match the source', () => {
  assert.deepEqual(ROWS.map((r) => r[0]), lib.map((x) => x.slug));
  for (const [k, m] of Object.entries(MUSCLES)) { const html = readFileSync(at(`workouts/${m.path}/index.html`), 'utf8'); for (const x of lib.filter((e) => e.muscle === k)) assert.ok(html.includes(`id="${x.slug}"`) && html.includes(x.video.id), `${x.slug} missing from its page: run npm run build:offline`); }
});
test('the coach\'s edits win, old seeded rows do not', async () => {
  const seed = { slug: 'plank', name: 'Plank', muscle_group: 'core', equipment: 'bodyweight', level: 'beginner', summary: 'old', created_at: '2026-10-31T22:26:39Z', updated_at: '2026-10-31T22:26:39Z', video_url: null };
  const get = async (r) => (await mergedExercises([r])).find((x) => x.slug === r.slug);
  assert.notEqual((await get(seed)).summary, 'old'); assert.equal((await get({ ...seed, updated_at: '2027-01-02T00:00:00Z' })).summary, 'old');
  const own = await get({ ...seed, slug: 'my-move', name: 'My move', created_at: '2027-01-02T00:00:00Z', updated_at: '2027-01-02T00:00:00Z', video_url: 'https://youtu.be/iWRdD4RAnfk' }); assert.equal(own.video_id, 'iWRdD4RAnfk'); assert.equal(own.own, true);
});
test('every food has an answer, a reason and a real source', () => {
  assert.equal(new Set(FOODS.map((f) => f.id)).size, FOODS.length);
  for (const f of FOODS) { assert.ok(GROUPS[f.group], f.id); assert.ok(f.add.length && f.add[0].length === 3, f.id); assert.ok(resultOf(f), f.id); for (const k of [...f.add.map((a) => a[2]), ...f.keep.map((a) => a[1]), ...f.prep.map((a) => a[1])]) if (k) assert.ok(WHY[k], `${f.id}: ${k}`); }
  for (const [k, w] of Object.entries(WHY)) { assert.ok(PROOF[w.proof], k); assert.ok(w.short && w.text && w.who, k); w.studies.forEach((s) => assert.ok(STUDIES[s], `${k}: ${s}`)); }
  for (const [k, s] of Object.entries(STUDIES)) if (!s.url) assert.match(s.pmid, /^\d{6,8}$/, k);
  assert.ok(VITC.every(([, v]) => v > 0));
});
test('food search understands everyday words', () => {
  const top = (q) => findFoods(q)[0]?.id;
  for (const [q, id] of [['sprouts', 'sprouts'], ['Sprout', 'sprouts'], ['moong sprouts', 'sprouts'], ['anda', 'eggs'], ['curd', 'dahi'], ['daal', 'dal'], ['spinach', 'palak'], ['badam', 'almonds'], ['turmeric', 'haldi'], ['tea', 'chai'], ['chapati', 'roti'], ['protein powder', 'whey'], ['peanut butter', 'peanuts'], ['soya', 'soya'], ['chicken', 'chicken'], ['palak paneer', 'palak-paneer'], ['khichdi', 'khichdi'], ['dal rice', 'dal'], ['पनीर', 'paneer'], ['spinnach', 'palak'], ['boiled egg', 'eggs']]) assert.equal(top(q), id, q);
  assert.deepEqual(findFoods('sushi'), []); assert.deepEqual(findFoods(''), []);
});
test('the service worker is current and never stores private data', () => {
  const sw = readFileSync(at('sw.js'), 'utf8'); assert.equal(sw, swSource(), 'run node scripts/build-sw.mjs');
  const files = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]); assert.ok(files.length > 40); for (const f of files) assert.ok(existsSync(at(f.endsWith('/') ? `.${f}index.html` : `.${f}`)), f);
  assert.ok(!files.some((f) => /^\/(portal|admin)\//.test(f))); assert.match(sw, /u\.origin !== location\.origin/);
  const m = JSON.parse(readFileSync(at('site.webmanifest'), 'utf8')); for (const i of [...m.icons, ...m.screenshots]) assert.ok(existsSync(at(`.${i.src}`)), i.src); assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
});
