// /workouts: pick a muscle on the body or in the list, or search every exercise.
import { $, $$, html, raw, setHTML, debounce, plural } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { select } from '../lib/rest.js';
import { mergedExercises, exUrl, searchExercises } from '../lib/exercises.js';
import { MUSCLES, EQUIP, LEVELS, atHome } from '../content/muscles.js';

initSite();
const params = new URLSearchParams(location.search);
const state = { q: params.get('q') || '', eq: params.get('equipment') || '' };
let items = await mergedExercises([]);

// Old links: /workouts#goblet-squat and /workouts?muscle=chest.
const goSlug = (slug) => { const x = items.find((i) => i.slug === slug); if (x) location.replace(exUrl(x.slug, x.muscle)); return !!x; };
const hash = decodeURIComponent(location.hash.slice(1));
if (hash) goSlug(hash);
const wanted = Object.entries(MUSCLES).find(([k, m]) => [k, m.path].includes(params.get('muscle'))) || Object.entries(MUSCLES).find(([, m]) => m.group === params.get('muscle'));
if (wanted) location.replace(`/workouts/${wanted[1].path}/`);

// The body: tapping a muscle is the same as tapping its name.
const link = (k) => $(`[data-muscle="${k}"]`);
$('[data-map]').addEventListener('click', (e) => { const g = e.target.closest('[data-m]'); if (!g) return; light(g.dataset.m); link(g.dataset.m)?.click(); });
const light = (k) => { $$('[data-m]').forEach((g) => g.classList.toggle('on', g.dataset.m === k)); $$('[data-muscle]').forEach((a) => a.classList.toggle('on', a.dataset.muscle === k)); };
$('[data-map]').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') light(e.target.closest('[data-m]')?.dataset.m); });
$('[data-map]').addEventListener('pointerleave', () => light(null));
$$('[data-muscle]').forEach((a) => { ['pointerenter', 'focus'].forEach((t) => a.addEventListener(t, (e) => { if (t === 'focus' || e.pointerType === 'mouse') light(a.dataset.muscle); })); a.addEventListener('pointerleave', () => light(null)); });
addEventListener('pageshow', () => light(null));

setHTML($('[data-equip]'), [['home', 'At home'], ...Object.entries(EQUIP).filter(([k]) => k !== 'other')].map(([k, v]) => html`<button class="chip" type="button" data-eq="${k}" aria-pressed="false">${v}</button>`));
const fits = (x) => !state.eq || (state.eq === 'home' ? atHome(x) : x.equipment === state.eq);

function render() {
  const on = state.q.trim() || state.eq;
  $$('[data-eq]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.eq === state.eq)));
  // Kept in the address, so Back from an exercise returns to the same results.
  const u = new URLSearchParams(); if (state.q) u.set('q', state.q); if (state.eq) u.set('equipment', state.eq); history.replaceState(history.state, '', `${location.pathname}${u.size ? `?${u}` : ''}`);
  $('[data-pick]').hidden = !!on; const box = $('[data-results]'); box.hidden = !on; if (!on) return;
  const list = searchExercises(items, state.q).filter(fits);
  setHTML(box, html`<p class="small muted" role="status">${list.length ? plural(list.length, 'exercise') : ''}</p>
    ${list.length ? html`<ul class="ex-hits">${list.map((x) => html`<li><a href="${exUrl(x.slug, x.muscle)}"><b>${x.name}</b><span>${MUSCLES[x.muscle].name}, ${(EQUIP[x.equipment] || '').toLowerCase()}, ${(LEVELS[x.level] || '').toLowerCase()}</span>${raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>')}</a></li>`)}</ul>`
    : html`<div class="empty"><h3>Nothing matches</h3><p>Try a muscle, like “chest”, or clear the search.</p><button class="btn btn-ghost" type="button" data-clear>Clear</button></div>`}`);
  $('[data-clear]', box)?.addEventListener('click', () => { state.q = ''; state.eq = ''; $('[data-q]').value = ''; render(); });
}
$('[data-q]').value = state.q;
$('[data-q]').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); render(); }, 120));
$('[data-q]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('[data-equip]').addEventListener('click', (e) => { const b = e.target.closest('[data-eq]'); if (b) { state.eq = state.eq === b.dataset.eq ? '' : b.dataset.eq; render(); } });
render();

// The coach's own additions. The page is complete without them, so a failed request changes nothing.
try { items = await mergedExercises(await select('exercises', 'select=*&is_published=eq.true')); render(); if (hash) goSlug(hash); } catch { /* offline */ }
