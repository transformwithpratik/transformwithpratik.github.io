// One muscle: a list of exercises that open in place. Everything is already in the page.
import { $, $$, setHTML, plural } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { initPlayers, fixThumbs } from '../lib/videos.js';
import { select } from '../lib/rest.js';
import { mergedExercises, exerciseRow, fromRow } from '../lib/exercises.js';
import { MUSCLES } from '../content/muscles.js';

initSite();
initPlayers();
const list = $('[data-list]');
const here = Object.keys(MUSCLES).find((k) => location.pathname.includes(`/workouts/${MUSCLES[k].path}`));

function filter(eq) {
  $$('.ex-chips [data-eq]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.eq === eq)));
  let n = 0;
  $$('.ex', list).forEach((d) => { const ok = !eq || (eq === 'home' ? 'home' in d.dataset : d.dataset.eq === eq); d.hidden = !ok; n += ok; });
  $('[data-count]').textContent = plural(n, 'exercise');
}
$('.ex-chips')?.addEventListener('click', (e) => { const b = e.target.closest('[data-eq]'); if (b) filter(b.dataset.eq); });

// Thumbnails are only asked for once their exercise is opened.
list.addEventListener('toggle', (e) => { const d = e.target; if (d.open && !d.dataset.seen) { d.dataset.seen = '1'; fixThumbs(d); } }, true);

function openFromHash(scroll = true) {
  const d = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!d || !d.classList.contains('ex')) return false;
  filter(''); d.open = true; if (scroll) requestAnimationFrame(() => d.scrollIntoView({ block: 'start' }));
  return true;
}
openFromHash();
addEventListener('hashchange', () => openFromHash());
// Opening an exercise puts it in the address, so it can be shared and Back works as expected.
list.addEventListener('click', (e) => { const s = e.target.closest('summary'); if (s) { const d = s.parentElement; history.replaceState(null, '', d.open ? location.pathname : `#${d.id}`); } });

// Exercises the coach added or edited in the admin.
try {
  const mine = (await mergedExercises(await select('exercises', 'select=*&is_published=eq.true'))).filter((x) => x.edited && x.muscle === here);
  for (const r of mine) {
    const now = document.getElementById(r.slug); const box = document.createElement('div'); setHTML(box, exerciseRow(fromRow(r, !r.own)));
    const row = box.firstElementChild;
    // His edit changes the words and the video. The starting dose, other muscles and swap links stay.
    if (now) { const t = $('.ex-text', row); const dose = $('.ex-dose', now); if (dose) $('p', t).after(dose); const also = $('.ex-also', now); if (also) t.append(also); const swaps = $('.ex-swaps', now); if (swaps) { $('.ex-subs', t)?.remove(); t.append(swaps); } row.open = now.open; now.replaceWith(row); } else list.append(row);
  }
  if (mine.length) { const all = $('.ex-chips [data-eq=""]'); if (all) all.textContent = `All ${$$('.ex', list).length}`; filter(''); openFromHash(false); }
} catch { /* offline: the built-in list is enough */ }
