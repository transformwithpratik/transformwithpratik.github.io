// Editor for the animated plan page: training days, meals, targets and words, with a live preview.
import { $, $$, html, raw, setHTML, toast, busy, numOrNull, fmtNum, confirmDialog } from '../lib/util.js';
import { touch, saved } from './shell.js';
import { icon } from '../lib/icons.js';
import { loadKit, buildPlanPage, showInFrame, syncWords, dietClashes } from '../lib/plan-page.js';

const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const sel = (on) => (on ? raw('selected') : '');
const toLines = (rows) => (rows || []).map((r) => r.join(' | ')).join('\n');
const fromLines = (v) => v.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
const kcal = (o) => Math.round(4 * (o.p || 0) + 4 * (o.c || 0) + 9 * (o.f || 0));

export function openPreview(htmlText, title = 'Plan preview') {
  const d = document.createElement('dialog');
  d.className = 'modal plan-preview';
  d.innerHTML = String(html`<div class="modal-head"><h2>${title}</h2><button class="icon-btn" type="button" data-close autofocus><span class="sr-only">Close</span>${raw(icon('x'))}</button></div><iframe title="${title}" data-frame></iframe>`);
  document.body.appendChild(d);
  const free = showInFrame($('[data-frame]', d), htmlText);
  const close = () => { free(); d.close(); d.remove(); };
  $('[data-close]', d).addEventListener('click', close);
  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  d.showModal();
}

// el: container. plan: plan data. actions: [{ label, primary, run(plan, lib, notes) }]. diet: the client's, or a function that returns it.
export async function planEditor(el, plan, actions, { diet = '' } = {}) {
  const kit = await loadKit();
  const P = structuredClone(plan);
  P.food ||= { heading: 'Eat for your goal', lead: 'Each meal has two options. Tap a meal to see your day add up.', targets: { kcal: [2000, 2100], protein: 120, carbs: 230, fat: 60 }, meals: [] };
  const lib = { ...kit.lib, ...(P.exercises || {}) };
  P.targetKcal ||= Math.round(((P.food.targets.kcal || [0, 0])[0] + (P.food.targets.kcal || [0, 0])[1]) / 20) * 10;
  syncWords(P); let was = P.food.targets.protein;
  const dietNow = () => (typeof diet === 'function' ? diet() : diet) || '';
  const exOptions = (k) => Object.entries(lib).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([key, x]) => html`<option value="${key}" ${sel(key === k)}>${x.name}</option>`);

  setHTML(el, html`<form class="form" data-editor novalidate>
    <section class="panel form"><h3>Words</h3>
      <div class="form-row"><div class="field"><label for="pe-title">Page title</label><input class="input" id="pe-title" data-f="title" maxlength="120" value="${P.title || ''}"></div>
        <div class="field"><label for="pe-head">Big headline</label><input class="input" id="pe-head" data-f="headline" maxlength="60" value="${P.headline || ''}"></div></div>
      <div class="field"><label for="pe-intro">Intro</label><textarea class="input" id="pe-intro" data-f="intro" maxlength="400" style="min-height:80px">${P.intro || ''}</textarea></div>
      <div class="field"><label for="pe-safety">Safety line <span class="muted">(shown before the training; leave blank for none)</span></label><textarea class="input" id="pe-safety" data-f="safety" maxlength="600" style="min-height:80px">${P.safety || ''}</textarea></div>
    </section>
    <section class="panel form"><h3>Daily targets</h3><div class="form-row four">
      ${[['kcal', 'Calories', P.targetKcal], ['protein', 'Protein (g)', P.food.targets.protein], ['carbs', 'Carbs (g)', P.food.targets.carbs], ['fat', 'Fat (g)', P.food.targets.fat]].map(([k, l, v]) => html`<div class="field"><label for="pe-t-${k}">${l}</label><input class="input" id="pe-t-${k}" data-t="${k}" type="number" min="0" max="6000" value="${v ?? ''}"></div>`)}</div>
      <p class="small" data-sum role="status"></p><div data-clash></div></section>
    <section class="panel form"><h3>Training days</h3><div data-days class="form"></div><div><button class="btn btn-ghost btn-sm" type="button" data-add-day>${raw(icon('plus'))} Add a day</button></div></section>
    <section class="panel form"><h3>Meals</h3><div data-meals class="form"></div><div><button class="btn btn-ghost btn-sm" type="button" data-add-meal>${raw(icon('plus'))} Add a meal</button></div></section>
    <details class="panel more-words"><summary>All other text on the page</summary><p class="small muted">Calories, protein and training days in this text update by themselves when you change the numbers above.</p><div class="form" style="margin-top:14px">
      <div class="field"><label for="pw-stats">Three key numbers</label><textarea class="input" id="pw-stats" data-w="stats" style="min-height:96px"></textarea><p class="hint">One per line: 12 weeks | one repeatable system</p></div>
      <div class="field"><label for="pw-rules">Rules for every session</label><textarea class="input" id="pw-rules" data-w="rules" style="min-height:120px"></textarea><p class="hint">One per line: title | text</p></div>
      <div class="field"><label for="pw-fh">Food heading</label><input class="input" id="pw-fh" data-w="foodHeading" maxlength="80"></div>
      <div class="field"><label for="pw-fl">Food intro</label><textarea class="input" id="pw-fl" data-w="foodLead" style="min-height:80px"></textarea></div>
      <div class="field"><label for="pw-gh">Food tips heading</label><input class="input" id="pw-gh" data-w="guideHeading" maxlength="80"></div>
      <div class="field"><label for="pw-gp">Food tips</label><textarea class="input" id="pw-gp" data-w="guide" style="min-height:140px"></textarea><p class="hint">One per line: title | text. Leave blank to hide the section.</p></div>
      ${(P.guidance?.boxes || []).map((b, i) => html`<div class="field"><label for="pw-b${i}">${b.title}</label><textarea class="input" id="pw-b${i}" data-box="${i}" style="min-height:110px"></textarea></div>`)}
      ${P.days.some((d) => d.checklist) ? html`<div class="field"><label for="pw-ck">Weekly checklist</label><textarea class="input" id="pw-ck" data-w="checklist" style="min-height:110px"></textarea><p class="hint">One per line. Shown on ${P.days.find((d) => d.checklist).title || 'the reset day'}.</p></div>` : ''}
      <div class="field"><label for="pw-an">Consistency rule</label><textarea class="input" id="pw-an" data-w="anchor" style="min-height:80px"></textarea><p class="hint">Title | text</p></div>
      <div class="field"><label for="pw-cl">Closing line</label><input class="input" id="pw-cl" data-w="closing" maxlength="160"></div></div></details>
    <p class="field-error" data-err role="alert"></p>
    <div class="cluster editor-actions"><button class="btn btn-ghost" type="button" data-preview>${raw(icon('play'))} Preview</button>${actions.map((a, i) => html`<button class="btn ${a.primary ? 'btn-primary' : 'btn-ghost'}" type="button" data-act="${i}">${a.label}</button>`)}</div></form>`);

  const drawDays = () => setHTML($('[data-days]', el), P.days.map((d, i) => html`<fieldset class="ed-block" data-day="${i}"><legend class="sr-only">Day ${i + 1}</legend>
    <div class="ed-row"><select class="input" data-d="day" aria-label="Weekday">${DAYS.map(([k, n]) => html`<option value="${k}" ${sel(k === d.day)}>${n}</option>`)}</select>
      <input class="input" data-d="tab" value="${d.tab || ''}" maxlength="10" aria-label="Short name" placeholder="Push"><input class="input grow" data-d="title" value="${d.title || ''}" maxlength="60" aria-label="Title" placeholder="Push: chest, shoulders, triceps">
      <button class="icon-btn" type="button" data-rm-day="${i}"><span class="sr-only">Remove this day</span>${raw(icon('trash'))}</button></div>
    <input class="input" data-d="note" value="${d.note || ''}" maxlength="160" aria-label="Note" placeholder="One line about the session">
    ${d.items.map((x, j) => html`<div class="ed-row ed-ex" data-item="${j}"><select class="input grow" data-x="ex" aria-label="Exercise">${exOptions(x.ex)}</select>
      ${x.dose != null ? html`<input class="input" data-x="dose" value="${x.dose}" aria-label="How much" placeholder="15 min"><input class="input" data-x="detail" value="${x.detail || ''}" aria-label="Detail" placeholder="Incline 10%">`
    : html`<input class="input ed-num" data-x="sets" type="number" min="1" max="10" value="${x.sets ?? 3}" aria-label="Sets" title="Sets"><input class="input" data-x="${x.time != null ? 'time' : 'reps'}" value="${x.time ?? x.reps ?? ''}" aria-label="${x.time != null ? 'Time' : 'Reps'}" placeholder="8–10"><input class="input" data-x="per" value="${x.per || ''}" aria-label="Each side, optional" placeholder="each side?">`}
      ${j ? html`<button class="icon-btn" type="button" data-up-ex="${i}:${j}"><span class="sr-only">Move ${lib[x.ex]?.name || 'exercise'} up</span>${raw(icon('up'))}</button>` : ''}<button class="icon-btn" type="button" data-rm-ex="${i}:${j}"><span class="sr-only">Remove ${lib[x.ex]?.name || 'exercise'}</span>${raw(icon('x'))}</button></div>`)}
    <div class="cluster"><button class="btn btn-quiet btn-sm" type="button" data-add-ex="${i}">Add lift</button><button class="btn btn-quiet btn-sm" type="button" data-add-hold="${i}">Add hold</button><button class="btn btn-quiet btn-sm" type="button" data-add-cardio="${i}">Add cardio or stretch</button></div></fieldset>`));
  const drawMeals = () => { setHTML($('[data-meals]', el), P.food.meals.map((m, i) => html`<fieldset class="ed-block" data-meal="${i}"><legend class="sr-only">Meal ${i + 1}</legend>
    <div class="ed-row"><input class="input grow" data-m="name" value="${m.name || ''}" maxlength="30" aria-label="Meal name" placeholder="Lunch"><input class="input" data-m="about" value="${m.about || ''}" maxlength="30" aria-label="Time" placeholder="1 pm"><button class="icon-btn" type="button" data-rm-meal="${i}"><span class="sr-only">Remove ${m.name || 'meal'}</span>${raw(icon('trash'))}</button></div>
    <div class="ed-opts">${[0, 1].map((k) => { const o = m.options[k] || {}; return html`<div class="ed-opt" data-opt="${k}"><input class="input" data-o="name" value="${o.name || ''}" maxlength="60" aria-label="Option ${k + 1} name" placeholder="${k ? 'Second option (optional)' : 'First option'}"><textarea class="input" data-o="items" aria-label="Option ${k + 1} foods, one per line" placeholder="One food per line">${(o.items || []).join('\n')}</textarea>
      <div class="ed-macros">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([q, n]) => html`<label><span>${n}</span><input class="input" data-o="${q}" type="number" min="0" max="300" value="${o[q] ?? ''}"></label>`)}<b data-kcal>${o.items ? `${kcal(o)} kcal` : ''}</b></div></div>`; })}</div></fieldset>`)); sum(); };

  const words = (k) => $(`[data-w="${k}"]`, el);
  const fillWords = () => {
    const put = (k, v) => { const x = words(k); if (x && document.activeElement !== x) x.value = v || ''; };
    put('stats', toLines(P.stats)); put('rules', toLines((P.rules || []).map((r) => [r.h, r.p]))); put('foodHeading', P.food.heading); put('foodLead', P.food.lead);
    put('guideHeading', P.guidance?.heading); put('guide', toLines((P.guidance?.points || []).map((x) => [x.h, x.p]))); (P.guidance?.boxes || []).forEach((b, i) => { const x = $(`[data-box="${i}"]`, el); if (x) x.value = toLines(b.items); });
    put('checklist', (P.days.find((d) => d.checklist)?.checklist.items || []).join('\n')); put('anchor', P.anchor ? `${P.anchor.heading} | ${P.anchor.p}` : ''); put('closing', P.closing);
  };
  function readWords() {
    const v = (k) => words(k)?.value.trim() || '';
    P.stats = fromLines(v('stats')).slice(0, 4); P.rules = fromLines(v('rules')).map(([h, p]) => ({ h, p })); P.food.heading = v('foodHeading') || 'Your food'; P.food.lead = v('foodLead');
    const points = fromLines(v('guide')).map(([h, p]) => ({ h, p })); const boxes = (P.guidance?.boxes || []).map((b, i) => ({ ...b, items: fromLines($(`[data-box="${i}"]`, el).value) }));
    if (points.length || boxes.some((b) => b.items.length)) P.guidance = { ...(P.guidance || { nav: 'Food tips' }), heading: v('guideHeading') || 'Make the food easy', points, ...(boxes.length ? { boxes } : {}) };
    const ck = P.days.find((d) => d.checklist); if (ck && words('checklist')) ck.checklist.items = v('checklist').split('\n').map((x) => x.trim()).filter(Boolean);
    const [ah, ap] = fromLines(v('anchor').replace(/\n/g, ' '))[0] || []; if (ah) P.anchor = { heading: ah, p: ap }; else delete P.anchor;
    P.closing = v('closing');
  }
  function read() {
    $$('[data-f]', el).forEach((x) => { P[x.dataset.f] = x.value.trim(); }); if (!P.safety) delete P.safety;
    const t = Object.fromEntries($$('[data-t]', el).map((x) => [x.dataset.t, numOrNull(x.value) || 0]));
    P.food.targets = { ...P.food.targets, kcal: [Math.round(t.kcal * 0.97), Math.round(t.kcal * 1.03)], protein: t.protein, carbs: t.carbs, fat: t.fat }; P.targetKcal = t.kcal;
    // Start from what was there, so parts of the plan without a field here (names, checklists) survive.
    P.days = $$('[data-day]', el).map((b, i) => ({ ...P.days[i], ...Object.fromEntries($$('[data-d]', b).map((x) => [x.dataset.d, x.value.trim()])), items: $$('[data-item]', b).map((r, j) => {
      const got = Object.fromEntries($$('[data-x]', r).map((x) => [x.dataset.x, x.dataset.x === 'sets' ? numOrNull(x.value) : x.value.trim()])); const old = P.days[i].items[j];
      return Object.fromEntries(Object.entries({ ...(old?.ex === got.ex ? old : {}), ...got }).filter(([k, v]) => (v !== '' && v != null) || k === 'dose'));
    }) }));
    P.food.meals = $$('[data-meal]', el).map((b) => { const m = Object.fromEntries($$('[data-m]', b).map((x) => [x.dataset.m, x.value.trim()])); if (!m.about) delete m.about; m.options = $$('[data-opt]', b).map((o) => { const v = (k) => $(`[data-o="${k}"]`, o).value.trim(); const r = { name: v('name'), items: v('items').split('\n').map((x) => x.trim()).filter(Boolean), p: Number(v('p')) || 0, c: Number(v('c')) || 0, f: Number(v('f')) || 0 }; return { ...r, kcal: kcal(r) }; }).filter((o) => o.items.length); return m; });
    readWords(); syncWords(P, { protein: was }); was = P.food.targets.protein;
    return P;
  }
  function sum() {
    read();
    const add = (i) => P.food.meals.reduce((s, m) => { const o = m.options[Math.min(i, m.options.length - 1)]; return o ? { k: s.k + o.kcal, p: s.p + o.p } : s; }, { k: 0, p: 0 });
    const a = add(0); const b = add(1); const t = P.targetKcal; const off = t && Math.abs(a.k - t) > t * 0.08;
    const clash = dietClashes(P, dietNow()); setHTML($('[data-clash]', el), clash.length ? html`<div class="notice warn" style="margin-top:12px"><div><b>Does not fit a ${dietNow().replace('_', '-')} diet</b><ul class="tight" style="margin-top:4px">${clash.map((x) => html`<li>${x}</li>`)}</ul></div></div>` : '');
    $('[data-sum]', el).textContent = P.food.meals.length ? `First options add up to ${fmtNum(a.k)} kcal and ${a.p} g protein. Second options: ${fmtNum(b.k)} kcal and ${b.p} g.${off ? ` That is ${a.k > t ? 'over' : 'under'} the ${fmtNum(t)} kcal target.` : ''}` : 'No meals yet.';
    $$('[data-opt]', el).forEach((o) => { const g = (k) => Number($(`[data-o="${k}"]`, o).value) || 0; $('[data-kcal]', o).textContent = $('[data-o="items"]', o).value.trim() ? `${kcal({ p: g('p'), c: g('c'), f: g('f') })} kcal` : ''; });
  }
  function problem() {
    read();
    if (!P.title) return 'Give the page a title.';
    const t = P.food.targets; const between = (v, lo, hi) => v >= lo && v <= hi;
    if (!between(P.targetKcal, 800, 6000)) return 'Calories must be between 800 and 6,000.';
    if (!between(t.protein, 20, 400) || !between(t.carbs, 0, 900) || !between(t.fat, 10, 300)) return 'Check the protein, carbs and fat targets.';
    if (!P.days.length || P.days.some((d) => !d.items.length)) return 'Every training day needs at least one exercise.';
    const odd = P.days.flatMap((d) => d.items.filter((x) => x.dose == null && !(x.sets >= 1 && x.sets <= 10 && (x.reps || x.time))).map((x) => `${d.tab || d.title}: ${lib[x.ex]?.name}`))[0];
    if (odd) return `${odd} needs 1 to 10 sets, and reps or a time.`;
    if (P.days.some((d) => d.items.some((x) => x.dose === ''))) return 'Say how much cardio or stretching, for example 15 min.';
    if (P.food.meals.some((m) => !m.name)) return 'Every meal needs a name.';
    if (P.food.meals.some((m) => m.options.some((o) => o.p < 0 || o.c < 0 || o.f < 0 || o.kcal > 3000))) return 'Check the macros of your meals.';
    if (new Set(P.days.map((d) => d.day)).size !== P.days.length) return 'Two training days use the same weekday.';
    const bare = P.food.meals.findIndex((m) => !m.options.length);
    if (bare >= 0) { $(`[data-meal="${bare}"]`, el)?.scrollIntoView({ block: 'center' }); return `${P.food.meals[bare].name || `Meal ${bare + 1}`} has no foods yet. Fill in its first option, or remove the meal.`; }
    if (!P.food.meals.length) return 'Add at least one meal.';
    return '';
  }
  fillWords(); drawDays(); drawMeals(); fillWords();
  el.oninput = (e) => { if (e.target.closest('[data-meals],[data-t]')) { sum(); fillWords(); } };
  el.refreshDiet = sum;
  el.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    const D = b.dataset; let act = null; let area = drawDays;
    if ('addDay' in D) act = () => P.days.push({ day: DAYS.map((x) => x[0]).find((k) => !P.days.some((d) => d.day === k)) || 'mon', tab: 'Train', title: '', note: '', items: [{ ex: 'squat', sets: 3, reps: '8–10' }] });
    else if (D.rmDay) { const d = P.days[D.rmDay]; if (d.items.length && !(await confirmDialog({ title: `Remove ${d.tab || d.title || 'this day'}?`, body: `Its ${d.items.length} exercises go too. Nothing changes for the client until you publish.`, confirm: 'Remove day' }))) return; act = () => P.days.splice(P.days.indexOf(d), 1); }
    else if (D.upEx) act = () => { const [i, j] = D.upEx.split(':').map(Number); const a = P.days[i].items; [a[j - 1], a[j]] = [a[j], a[j - 1]]; };
    else if (D.addEx) act = () => P.days[D.addEx].items.push({ ex: 'row', sets: 3, reps: '8–10' });
    else if (D.addHold) act = () => P.days[D.addHold].items.push({ ex: 'plank', sets: 3, time: '45 s' });
    else if (D.addCardio) act = () => P.days[D.addCardio].items.push({ ex: 'walk', dose: '15 min', detail: '' });
    else if (D.rmEx) act = () => { const [i, j] = D.rmEx.split(':'); P.days[i].items.splice(j, 1); };
    else if ('addMeal' in D) { area = drawMeals; act = () => P.food.meals.push({ name: '', options: [] }); } else if (D.rmMeal) { area = drawMeals; act = () => P.food.meals.splice(D.rmMeal, 1); }
    if (act) { read(); act(); area(); read(); fillWords(); touch($('[data-editor]', el)); return; }
    if ('preview' in D) { const p = problem(); $('[data-err]', el).textContent = p; if (!p) openPreview(buildPlanPage(P, kit), P.title); return; }
    if (D.act) { const p = problem(); $('[data-err]', el).textContent = p; if (p) { toast(p, 'error'); return; } busy(b, async () => { const f = $('[data-editor]', el); saved(f); try { if ((await actions[D.act].run(structuredClone(P), kit.lib, dietClashes(P, dietNow()))) === false) touch(f); } catch (err) { touch(f); $('[data-err]', el).textContent = err.message; toast(err.message, 'error'); } }); }
  };
}
