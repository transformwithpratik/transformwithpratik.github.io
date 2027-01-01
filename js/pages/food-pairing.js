// "I'm eating sprouts" -> what to add, and why.
import { $, $$, html, setHTML, toast } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { drawWhenSeen } from '../lib/motion.js';
import { FOODS, findFoods } from '../content/pairings.js';
import { equation, extras, reason, resultOf } from '../lib/pairings.js';

initSite();
const answer = $('[data-answer]'); const q = $('[data-q]'); const sug = $('[data-sug]');
let now = FOODS[0];

function show(f, { push = true, scroll = true } = {}) {
  now = f;
  setHTML(answer, html`<section class="on-yellow fp-slab fp-in"><div class="container">${equation(f)}<div class="fp-first">${reason(f.add[0][2])}</div><p class="fp-share no-print"><button class="btn btn-ghost" type="button" data-share>Share this</button></p></div></section><div class="container fp-more">${extras(f)}</div>`);
  $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === f.id)));
  if (push) history.replaceState(null, '', `#${f.id}`);
  drawWhenSeen(answer);
  if (scroll) requestAnimationFrame(() => answer.scrollIntoView({ block: 'start' }));
}

function suggest() {
  const t = q.value.trim(); const list = findFoods(t).slice(0, 6); sug.hidden = !t;
  setHTML(sug, list.length ? list.map((f) => html`<li><button type="button" data-pick-sug="${f.id}"><b>${f.name}</b><span>${f.add[0][0]}</span></button></li>`) : html`<li class="fp-none"><p>I don’t have “${t}” yet. These work for almost any meal:</p><p>Plant iron (dal, greens, grains): add fruit or a whole lemon. Coloured vegetables: add a little fat. Grains: add dal, dahi or paneer.</p></li>`);
}
q.addEventListener('input', suggest);
q.addEventListener('focus', () => { if (q.value.trim()) suggest(); });
q.addEventListener('keydown', (e) => { if (e.key === 'Escape') { sug.hidden = true; } if (e.key === 'Enter') { e.preventDefault(); const f = findFoods(q.value)[0]; if (f) { sug.hidden = true; q.blur(); show(f); } } if (e.key === 'ArrowDown') { e.preventDefault(); $('button', sug)?.focus(); } });
sug.addEventListener('click', (e) => { const b = e.target.closest('[data-pick-sug]'); if (b) { const f = FOODS.find((x) => x.id === b.dataset.pickSug); q.value = ''; sug.hidden = true; show(f); } });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.fp-find')) sug.hidden = true; });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pick], [data-food]');
  if (b) { e.preventDefault(); show(FOODS.find((f) => f.id === (b.dataset.pick || b.dataset.food)), { scroll: !!b.dataset.food }); return; }
  if (e.target.closest('[data-share]')) {
    const url = `${location.origin}/food-pairing/#${now.id}`; const text = `${now.name} + ${now.add[0][0].toLowerCase()} = ${resultOf(now)}`;
    try { if (navigator.share) await navigator.share({ title: 'What to add to your food', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Link copied'); } } catch (err) { if (err.name !== 'AbortError') toast('Could not share. Copy the address instead.', 'error'); }
  }
});
const fromHash = (scroll) => { const f = FOODS.find((x) => x.id === decodeURIComponent(location.hash.slice(1))); if (f) show(f, { push: false, scroll }); return !!f; };
addEventListener('hashchange', () => fromHash(true));
$('[data-share]')?.removeAttribute('hidden');
if (!fromHash(true)) drawWhenSeen(answer);
