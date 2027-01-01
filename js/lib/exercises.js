// The exercise library: shared markup (used in the browser and by scripts/build-exercises.mjs), and the
// list merged with whatever the coach has added or edited in the admin.
import { html, raw } from './util.js';
import { EQUIP, LEVELS, MUSCLES, atHome } from '../content/muscles.js';

export const exUrl = (slug, muscle) => `/workouts/${MUSCLES[muscle]?.path || ''}${MUSCLES[muscle] ? '/' : ''}#${slug}`;
const chevron = '<svg class="ex-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const play = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';

export const exerciseRow = (x) => html`<details class="ex" id="${x.slug}" data-eq="${x.equipment}" ${x.home ? raw('data-home') : ''} data-name="${x.name.toLowerCase()}">
  <summary>${x.video ? html`<span class="ex-thumb${x.video.short ? '' : ' wide'}"><img src="https://i.ytimg.com/vi/${x.video.id}/mqdefault.jpg" alt="" loading="lazy" decoding="async" width="320" height="180"></span>` : raw('<span class="ex-thumb"></span>')}<span class="ex-name"><b>${x.name}</b><span>${EQUIP[x.equipment] || x.equipment}, ${(LEVELS[x.level] || x.level || '').toLowerCase()}</span></span>${raw(chevron)}</summary>
  <div class="ex-body">
    ${x.video ? html`<button class="ex-video${x.video.short ? '' : ' vid-wide'}" type="button" data-play="${x.video.id}" data-title="${x.name}"><span class="ex-pic"><img src="https://i.ytimg.com/vi/${x.video.id}/${x.video.short ? 'oardefault' : 'hqdefault'}.jpg" alt="" loading="lazy" width="180" height="320" data-thumb="${x.video.id}"><span class="vid-play">${raw(play)}</span></span><span class="ex-by">Watch the form${x.video.by ? html`<small>Video by ${x.video.by}</small>` : ''}</span></button>` : ''}
    <div class="ex-text">
      <p>${x.summary}</p>
      ${x.dose ? html`<p class="ex-dose"><b>Start with</b> ${x.dose}</p>` : ''}
      <h3>How to do it</h3>
      <ol>${x.steps.map((s) => html`<li>${s}</li>`)}</ol>
      ${x.cues?.length ? html`<h3>Keep in mind</h3><ul class="ex-cues">${x.cues.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
      ${x.mistakes?.length ? html`<h3>Avoid</h3><ul class="ex-avoid">${x.mistakes.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
      ${x.also?.length ? html`<p class="small ex-also"><b>Also works:</b> ${x.also.join(', ')}</p>` : ''}
      ${x.swapList?.length ? html`<p class="small ex-swaps"><b>Swap it for</b> ${x.swapList.map((s) => html`<a href="${exUrl(s.slug, s.muscle)}">${s.name}${s.harder ? html`<small>harder</small>` : ''}</a>`)}</p>` : x.substitutions?.length ? html`<p class="small ex-subs"><b>Swap it for:</b> ${x.substitutions.join(', ')}</p>` : ''}
    </div>
  </div>
</details>`;

export const videoId = (url) => (String(url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || [])[1] || '';
// Which page a coach-added exercise belongs on, when only the broad group is known.
const HOME = { legs: 'quads', glutes: 'glutes', chest: 'chest', back: 'back', shoulders: 'shoulders', arms: 'biceps', core: 'core', full_body: 'fullbody', cardio: 'fullbody', mobility: 'mobility' };
// The first 27 exercises were seeded in October 2026 and are older copies of the built-in text, unless he changed them.
const edited = (r) => new Date(r.updated_at) - new Date(r.created_at) > 60000 || new Date(r.created_at) > new Date('2026-12-31T00:00:00Z');

// rows: database rows. A row wins when the coach edited it, or when it is not in the built-in list.
export async function mergedExercises(rows = []) {
  const { ROWS } = await import('../content/exercise-index.js');
  const out = new Map(ROWS.map(([slug, name, muscle, equipment, level, video, wide, also]) => [slug, { slug, name, muscle, equipment, level, video_id: video, wide: !!wide, also, video_url: video ? `https://www.youtube.com/${wide ? 'watch?v=' : 'shorts/'}${video}` : '', muscle_group: MUSCLES[muscle].group }]));
  for (const r of rows) {
    const have = out.get(r.slug); if (have && !edited(r)) continue;
    const id = videoId(r.video_url);
    out.set(r.slug, { ...have, ...r, muscle: (MUSCLES[r.target_muscle] && r.target_muscle) || have?.muscle || HOME[r.muscle_group] || 'fullbody', video_id: id || have?.video_id || '', wide: id ? !/shorts\//.test(r.video_url) : have?.wide, video_url: r.video_url || have?.video_url || '', own: !have, edited: true });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}
// The full text of a built-in exercise, read from its page, for the coach's edit form.
export async function builtInText(x) {
  const res = await fetch(`/workouts/${MUSCLES[x.muscle].path}/`); if (!res.ok) throw new Error('Could not load the exercise text. Check your connection.');
  const d = new DOMParser().parseFromString(await res.text(), 'text/html').getElementById(x.slug); if (!d) return {};
  const list = (sel) => [...d.querySelectorAll(sel)].map((li) => li.textContent.trim());
  return { summary: d.querySelector('.ex-text > p').textContent.trim(), steps: list('ol li'), cues: list('.ex-cues li'), mistakes: list('.ex-avoid li'), substitutions: list('.ex-swaps a') };
}
export const fromRow = (r, have) => ({ ...r, video: r.video_id ? { id: r.video_id, short: !r.wide, by: have ? '' : 'Pratik' } : null, steps: r.steps || [], swapList: [], also: [], home: atHome(r) });

// Search that forgives plurals, joined words and everyday names: "pushups", "skipping", "legs", "rdl".
const ALSO = { situp: ['crunch'], skipping: ['jump rope'], rdl: ['romanian deadlift'], walking: ['walk'], cycle: ['cycling'], running: ['treadmill', 'brisk walk'], yoga: ['stretch', 'mobility'], warmup: ['mobility'], military: ['overhead press'] };
const PARTS = { leg: ['quads', 'hamstrings', 'glutes', 'calves'], thigh: ['quads', 'hamstrings'], arm: ['biceps', 'triceps', 'forearms'], abs: ['core'], ab: ['core'], stomach: ['core'], belly: ['core'], lat: ['back'], lats: ['back'], butt: ['glutes'], bum: ['glutes'], hip: ['glutes'], neck: ['traps'], cardio: ['fullbody'] };
const plain = (s) => String(s || '').toLowerCase().replace(/[-()]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const single = (w) => (w === 'abs' || w.length < 3 || /(ss|us)$/.test(w) ? w : w.replace(/(ch|sh|x)es$/, '$1').replace(/s$/, ''));
const words = (s) => plain(s).split(' ').filter(Boolean).map(single);
export function searchExercises(items, q) {
  const typed = words(q.replace(/sit[- ]?up/gi, 'situp').replace(/dumb+el+/gi, 'dumbbell').replace(/barb+el+/gi, 'barbell')).filter((w) => !['the', 'and', 'for', 'exercise', 'workout', 'with'].includes(w));
  if (!typed.length) return items;
  const t = typed.join(' '); const tight = typed.join('');
  const scored = items.map((x) => {
    const name = words(x.name).join(' '); const joined = name.replace(/ /g, ''); const muscle = words(MUSCLES[x.muscle]?.name).join(' '); const rest = `${words(EQUIP[x.equipment]).join(' ')} ${words(x.also).join(' ')}`;
    const inName = (w) => (w.length > 3 ? name.includes(w) : ` ${name}`.includes(` ${w}`) && (w !== 'lat' || / lat( |$)/.test(` ${name}`))) || (w.length > 4 && joined.includes(w)) || (ALSO[w] || []).some((a) => `${name} ${muscle}`.includes(a));
    const inMuscle = (w) => muscle.includes(w) || (PARTS[w] || []).includes(x.muscle);
    if (!typed.every((w) => inName(w) || inMuscle(w) || (w.length > 3 ? rest.includes(w) : ` ${rest} `.includes(` ${w} `)))) return null;
    return [name === t || joined === tight ? 0 : name.startsWith(t) ? 1 : name.includes(t) || joined.includes(tight) ? 2 : typed.every(inName) ? 3 : typed.every((w) => inName(w) || inMuscle(w)) ? 4 : 5, x];
  }).filter(Boolean);
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(([, x]) => x);
}
