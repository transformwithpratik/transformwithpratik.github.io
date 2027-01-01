// Builds the animated plan page from plan data: the same page the fitness-plan-page skill makes, but in the browser.
// The result is shown inside a sandboxed frame, so nothing in a plan can reach the login or the rest of the site.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]));
const head = (t) => esc(t).replace(/(\d[\d,.]*–[\d,.]*\d(?: kg)?|\d+-week)/g, '<span class="nw">$1</span>');
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const HERO = ['squat', 'pulldown', 'rdl', 'ohp', 'curl', 'latraise', 'pushdown', 'hammer', 'cablelat', 'calf'];
const COLORS = { bg: '#FFD400', floor: '#EDC500', frame: '#CFAC00', dim: '#B09200', pad: '#8A7200', far: '#7A6600', farShort: '#FFEF9E' };

let kit;
export function loadKit() {
  kit ||= Promise.all(['rig.js', 'app.js', 'styles.css'].map((f) => fetch(`/plan-kit/${f}`).then((r) => { if (!r.ok) throw new Error('Could not load the plan design.'); return r.text(); })).concat(fetch('/plan-kit/exercises.json').then((r) => r.json())))
    .then(([rig, app, css, lib]) => ({ rig, app, css, lib })).catch((e) => { kit = null; throw e; });
  return kit;
}

// "3 sets × 8–10 reps", "3 sets × 45 s" or "15 min"
export function doseOf(item, entry, rest = { compound: '90–120 s', isolation: '60 s' }) {
  if (item.dose) return { big: item.dose, small: item.detail || '' };
  const n = `${item.sets || 3} set${String(item.sets) === '1' ? '' : 's'} × `;
  return { big: n + (item.time ? item.time : `${item.reps || '8–12'} reps ${item.per || ''}`.trim()), small: `Rest ${item.rest || rest[entry?.rest] || '60 s'}` };
}

export function buildPlanPage(plan, { rig, app, css, lib: base }) {
  const lib = { ...base, ...(plan.exercises || {}) };
  const used = {};
  const days = plan.days.map((d) => ({ ...d, items: d.items.filter((it) => lib[it.ex]).map((it) => {
    used[it.ex] = lib[it.ex];
    const { sets, reps, time, per, rest, dose, detail, ...keep } = it;
    return { ...keep, ...doseOf(it, lib[it.ex], plan.rest) };
  }) })).filter((d) => d.items.length);
  const { food, guidance: guide, progress: prog, anchor } = plan;
  const order = days.flatMap((d) => d.items.map((i) => i.ex));
  let ids = (plan.hero || HERO.filter((k) => order.includes(k))).filter((k) => used[k]?.anim).slice(0, 6);
  if (!ids.length) ids = [order.find((k) => used[k].anim)].filter(Boolean);
  const data = { colors: COLORS, lib: used, days, hero: ids.map((k) => [used[k].anim, used[k].name]) };
  if (food) {
    data.targets = food.targets;
    data.meals = food.meals.map((m) => { const ks = m.options.map((o) => o.kcal); const lo = Math.min(...ks); const hi = Math.max(...ks); return { ...m, about: m.about || (lo === hi ? `About ${lo} kcal` : `About ${lo}–${hi} kcal`) }; });
  }
  if (prog) data.progress = { start: prog.start ?? null, target: prog.target ?? null, weeks: prog.weeks, every: prog.every || 2 };
  const li = (xs) => xs.map((x) => `<li>${rich(x)}</li>`).join('');
  const nav = [['train', 'Train'], food && ['eat', 'Eat'], guide && ['guide', guide.nav || 'Food rules'], prog && ['progress', 'Progress']].filter(Boolean);
  const js = JSON.stringify(data).replace(/<\//g, '<\\/').replace(/\u2028|\u2029/g, ' ');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(plan.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}</style></head><body>
<header class="hero"><div class="in"><div class="htxt">
  <p class="brand">${esc(plan.brand || 'Transform with Pratik')}</p><h1>${head(plan.headline)}</h1><p>${rich(plan.intro)}</p>
  <ul class="nums">${(plan.stats || []).map(([b, s]) => `<li><span class="big">${esc(b)}</span><span>${esc(s)}</span></li>`).join('')}</ul>
  <nav class="jump" aria-label="Sections">${nav.map(([i, t]) => `<a href="#${i}">${esc(t)}</a>`).join('')}</nav>
 </div>${data.hero.length ? `<div class="hfig"><canvas id="heroc" role="img" aria-label="Animated athlete cycling through the main lifts of the plan"></canvas><span class="hlab" id="herol" aria-hidden="true">${esc(data.hero[0][1])}</span></div>` : ''}</div></header>
${plan.rules || plan.safety ? `<section class="band rules" aria-label="Rules for every session"><div class="in">${(plan.rules || []).map((r) => `<div><h3>${head(r.h)}</h3><p>${rich(r.p)}</p></div>`).join('')}${plan.safety ? `<p class="safe">${rich(plan.safety)}</p>` : ''}</div></section>` : ''}
<main><section class="band train" id="train"><div class="in"><h2>Every lift, moving</h2>
 <p class="lead">The muscle that should be working glows red. The white dotted line is the path to follow. Tap any animation to pause it.</p>
 <div class="tabs" role="tablist" aria-label="Training days" id="tabs"></div>
 <div class="dhead"><div><h3 id="dname"></h3><p id="dnote"></p></div><button id="pauseall" type="button">Pause all</button></div>
 <div class="cards" id="cards" role="tabpanel" aria-labelledby="dname"></div></div></section>
${food ? `<section class="band eat" id="eat"><div class="in"><h2>${head(food.heading)}</h2><p class="lead">${rich(food.lead)}</p><div class="tot" id="tot" aria-live="polite"></div><div id="meals"></div></div></section>` : ''}
${guide ? `<section class="band dig" id="guide"><div class="in"><h2>${head(guide.heading)}</h2>${guide.lead ? `<p class="lead">${rich(guide.lead)}</p>` : ''}<div class="dg">${guide.points.map((x) => `<div><h3>${head(x.h)}</h3><p>${rich(x.p)}</p></div>`).join('')}</div>
 <div class="two">${(guide.boxes || []).map((b) => `<div><h3>${head(b.title)}</h3><dl>${b.items.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${rich(d)}</dd></div>`).join('')}</dl></div>`).join('')}</div></div></section>` : ''}
${prog || anchor ? `<section class="band prog" id="progress"><div class="in">${prog ? `<h2>${head(prog.heading)}</h2><div class="pg"><div><svg id="chart" role="img" aria-label="Check-in weeks"></svg><p class="chartnote">${prog.target && prog.start ? `Straight-line pace to the middle of the ${prog.target[0]}–${prog.target[1]} kg target. Real weeks will wobble around it.` : 'Weeks to check in. Week 0 is the day you start.'}</p></div>
 <div><h3>${head(prog.whenHeading)}</h3><ul>${li(prog.measure || [])}</ul>${prog.link ? `<a class="up" href="${esc(prog.link)}" target="_blank" rel="noopener">${esc(prog.linkText || 'Send your check-in')}</a>` : ''}</div></div>` : ''}${anchor ? `<div class="twice"><h2>${head(anchor.heading)}</h2><p>${rich(anchor.p)}</p></div>` : ''}</div></section>` : ''}
</main><footer><div class="in"><p class="big">${esc(plan.closing || 'One workout, one meal, one day at a time.')}</p><p>${esc(plan.signoff || 'Coached by Pratik, Transform with Pratik.')}</p><p style="font-size:14px">The linked Shorts belong to their creators and open on YouTube.</p></div></footer>
<script>${rig}</script><script>const PLAN=${js};
${app}</script></body></html>`;
}

// Shows a page (built or uploaded) in a frame that can run its animations but cannot reach this site.
export function showInFrame(frame, htmlText) {
  frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  const url = URL.createObjectURL(new Blob([htmlText], { type: 'text/html;charset=utf-8' }));
  frame.src = url;
  return () => URL.revokeObjectURL(url);
}

// What the food log, daily message and plan screens need, from the same plan data.
export function toStructured(plan, lib) {
  const name = (k) => lib[k]?.name || k;
  const days = plan.days.map((d) => ({ name: d.title, focus: d.title, weekday: d.day, exercises: d.items.map((it) => (it.dose
    ? { name: name(it.ex), sets: '', reps: '', rest: '', notes: [it.dose, it.detail].filter(Boolean).join(', ') }
    : { name: name(it.ex), sets: String(it.sets || 3), reps: [it.time || it.reps, it.per].filter(Boolean).join(' '), rest: doseOf(it, lib[it.ex]).small.replace('Rest ', ''), notes: '', video_url: lib[it.ex]?.videos?.[0] ? `https://www.youtube.com/shorts/${lib[it.ex].videos[0].id}` : '' })) }));
  const meals = (plan.food?.meals || []).map((m) => { const o = m.options[0]; return { name: m.name, time: /\d/.test(m.about || '') && !/kcal/.test(m.about) ? m.about : '', calories: o.kcal, protein_g: o.p, notes: m.options[1] ? `Or: ${m.options[1].items.join(', ')}` : '', items: o.items.map((x) => ({ food: x, quantity: '' })) }; });
  return { days, meals };
}

// ---------- Words that must agree with the numbers
const eachText = (plan, fn) => {
  if (plan.food) for (const k of ['heading', 'lead']) if (plan.food[k]) plan.food[k] = fn(plan.food[k]);
  for (const r of plan.rules || []) r.p = fn(r.p);
  for (const x of plan.guidance?.points || []) x.p = fn(x.p);
  for (const b of plan.guidance?.boxes || []) b.items = b.items.map(([t, d]) => [t, fn(d)]);
};
export const liftingDays = (plan) => plan.days.filter((d) => d.items.filter((x) => x.sets && x.reps).length >= 3).length;
// Changes the page text to match the targets and training days. was: the protein target the text was written for.
export function syncWords(plan, was = {}) {
  const t = plan.food?.targets; if (!t) return plan;
  const kcal = plan.targetKcal || Math.round((t.kcal[0] + t.kcal[1]) / 2);
  if (/\d/.test(plan.food.heading || '') && /calor|kcal/i.test(plan.food.heading)) plan.food.heading = plan.food.heading.replace(/\d[\d,]{2,}(\s*[–-]\s*\d[\d,]{2,})?/, kcal.toLocaleString('en-IN'));
  if (was.protein && was.protein !== t.protein) eachText(plan, (x) => String(x).replace(new RegExp(`\\b${was.protein} ?g\\b`, 'g'), `${t.protein} g`));
  plan.stats = (plan.stats || []).map(([b, s]) => (/protein/i.test(s) && /^\d+ ?g$/.test(b) ? [`${t.protein} g`, s] : /lift|train/i.test(s) && /^\d+ days?$/.test(b) ? [`${liftingDays(plan)} days`, s] : [b, s]));
  return plan;
}

const CLASH = {
  meat: [/\b(chicken|mutton|fish|prawns?|egg whites?|eggs?|omelette|meat|keema|tuna|salmon)\b/i, 'eggs or meat'],
  flesh: [/\b(chicken|mutton|fish|prawns?|meat|keema|tuna|salmon)\b/i, 'meat or fish'],
  dairy: [/\b(paneer|dahi|curd|milk|ghee|butter|cheese|whey|raita|lassi|buttermilk|chaas|yogurt|honey)\b/i, 'dairy or honey'],
  root: [/\b(onions?|garlic|potato(es)?|aloo|ginger|carrots?|beetroot|radish|sweet potato)\b/i, 'onion, garlic or root vegetables'],
};
const RULES = { vegetarian: ['meat'], eggetarian: ['flesh'], vegan: ['meat', 'dairy'], jain: ['meat', 'root'] };
const PLANT = /\b(soya?|almond|oat|coconut|vegan|plant|peanut|tofu)\b/i;
// Foods in the plan that do not fit the client's diet, as sentences for the coach.
export function dietClashes(plan, diet) {
  return (RULES[diet] || []).flatMap((k) => (plan.food?.meals || []).flatMap((m) => m.options.filter((o) => (o.items || []).some((x) => CLASH[k][0].test(x) && !(k === 'dairy' && PLANT.test(x)))).map((o) => `${m.name || 'A meal'}: "${o.name || 'option'}" has ${CLASH[k][1]}.`)));
}

// A clean start for a new client: the sample's training, their own targets, and nothing that belongs to someone else.
// Used when the starter meals all clash with the diet, so a vegetarian draft never opens with an empty meal.
const VEG_MEALS = {
  breakfast: [
    { name: 'Besan chilla with paneer', p: 38, c: 62, f: 12, kcal: 510, items: ['2 besan chillas (60 g besan, 1 tsp oil, mild spices)', '80 g low-fat paneer, crumbled inside', '1 glass (200 ml) skimmed milk', '1 medium guava'] },
    { name: 'Protein oats bowl', p: 41, c: 74, f: 6, kcal: 510, items: ['60 g rolled oats cooked in 250 ml skimmed milk', '1 scoop whey isolate stirred in once slightly cool', '1 small banana and a pinch of cinnamon'] },
  ],
  evening: [
    { name: 'Protein oats and banana shake', p: 36, c: 62, f: 5, kcal: 435, items: ['1 scoop whey isolate', '40 g oats, 200 ml skimmed milk, 1 medium banana'] },
    { name: 'Roasted chana and dahi bowl', p: 18, c: 61, f: 5, kcal: 360, items: ['40 g roasted chana', '200 g low-fat dahi', '1 medium banana'] },
  ],
};

export function starterPlan(sample, { name = '', diet = '', targets } = {}) {
  const p = structuredClone(sample); const first = name.trim().split(/\s+/)[0] || ''; const was = { protein: p.food.targets.protein };
  Object.assign(p, { title: `${first ? `${first}'s ` : ''}12-week plan`, headline: 'Your 12-week plan' });
  p.food.lead = 'Each meal has two options. Pick either one and mix them through the week. Tap a meal to see your day add up.';
  if (targets?.daily_calories) p.food.targets = { kcal: [Math.round(targets.daily_calories * 0.97), Math.round(targets.daily_calories * 1.03)], protein: targets.protein_g || p.food.targets.protein, carbs: targets.carbs_g || p.food.targets.carbs, fat: targets.fat_g || p.food.targets.fat };
  p.targetKcal = targets?.daily_calories || Math.round((p.food.targets.kcal[0] + p.food.targets.kcal[1]) / 20) * 10;
  p.guidance = { nav: 'Food tips', heading: 'Make the food easy', points: p.guidance.points.filter((x) => /^(Cook light|Protein at every meal)$/.test(x.h)) };
  for (const d of p.days) if (d.checklist) d.checklist.items = d.checklist.items.filter((x) => !/grocer/i.test(x));
  const fits = (m) => (o) => !dietClashes({ food: { meals: [{ name: m.name, options: [o] }] } }, diet).length;
  for (const m of p.food.meals) {
    m.options = m.options.filter(fits(m));
    if (!m.options.length) m.options = structuredClone(VEG_MEALS[m.name.toLowerCase().split(/\W/)[0]] || []).filter(fits(m));
  }
  return syncWords(p, was);
}
