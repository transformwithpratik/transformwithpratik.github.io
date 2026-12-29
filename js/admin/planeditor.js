// Editor for the animated plan page: training days, meals, targets and words, with a live preview.
import { $, $$, html, raw, setHTML, toast, busy, numOrNull, fmtNum } from '../lib/util.js';
import { icon } from '../lib/icons.js';
import { loadKit, buildPlanPage, showInFrame } from '../lib/plan-page.js';

const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const sel = (on) => (on ? raw('selected') : '');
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

// el: container. plan: plan data. actions: [{ label, primary, run(plan) }]
export async function planEditor(el, plan, actions) {
  const kit = await loadKit();
  const P = structuredClone(plan);
  P.food ||= { heading: 'Eat for your goal', lead: 'Each meal has two options. Tap a meal to see your day add up.', targets: { kcal: [2000, 2100], protein: 120, carbs: 230, fat: 60 }, meals: [] };
  const lib = { ...kit.lib, ...(P.exercises || {}) };
  const exOptions = (k) => Object.entries(lib).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([key, x]) => html`<option value="${key}" ${sel(key === k)}>${x.name}</option>`);

  setHTML(el, html`<form class="form" data-editor novalidate>
    <section class="panel form"><h3>Words</h3>
      <div class="form-row"><div class="field"><label for="pe-title">Page title</label><input class="input" id="pe-title" data-f="title" maxlength="120" value="${P.title || ''}"></div>
        <div class="field"><label for="pe-head">Big headline</label><input class="input" id="pe-head" data-f="headline" maxlength="60" value="${P.headline || ''}"></div></div>
      <div class="field"><label for="pe-intro">Intro</label><textarea class="input" id="pe-intro" data-f="intro" maxlength="400" style="min-height:80px">${P.intro || ''}</textarea></div>
      <div class="field"><label for="pe-safety">Safety line <span class="muted">(shown before the training; leave blank for none)</span></label><textarea class="input" id="pe-safety" data-f="safety" maxlength="600" style="min-height:80px">${P.safety || ''}</textarea></div>
    </section>
    <section class="panel form"><h3>Daily targets</h3><div class="form-row four">
      ${[['kcal', 'Calories', Math.round(((P.food.targets.kcal || [0, 0])[0] + (P.food.targets.kcal || [0, 0])[1]) / 20) * 10], ['protein', 'Protein (g)', P.food.targets.protein], ['carbs', 'Carbs (g)', P.food.targets.carbs], ['fat', 'Fat (g)', P.food.targets.fat]].map(([k, l, v]) => html`<div class="field"><label for="pe-t-${k}">${l}</label><input class="input" id="pe-t-${k}" data-t="${k}" type="number" min="0" max="6000" value="${v ?? ''}"></div>`)}</div>
      <p class="small" data-sum role="status"></p></section>
    <section class="panel form"><h3>Training days</h3><div data-days class="form"></div><div><button class="btn btn-ghost btn-sm" type="button" data-add-day>${raw(icon('plus'))} Add a day</button></div></section>
    <section class="panel form"><h3>Meals</h3><div data-meals class="form"></div><div><button class="btn btn-ghost btn-sm" type="button" data-add-meal>${raw(icon('plus'))} Add a meal</button></div></section>
    <p class="field-error" data-err role="alert"></p>
    <div class="cluster editor-actions"><button class="btn btn-ghost" type="button" data-preview>${raw(icon('play'))} Preview</button>${actions.map((a, i) => html`<button class="btn ${a.primary ? 'btn-primary' : 'btn-ghost'}" type="button" data-act="${i}">${a.label}</button>`)}</div></form>`);

  const drawDays = () => setHTML($('[data-days]', el), P.days.map((d, i) => html`<fieldset class="ed-block" data-day="${i}"><legend class="sr-only">Day ${i + 1}</legend>
    <div class="ed-row"><select class="input" data-d="day" aria-label="Weekday">${DAYS.map(([k, n]) => html`<option value="${k}" ${sel(k === d.day)}>${n}</option>`)}</select>
      <input class="input" data-d="tab" value="${d.tab || ''}" maxlength="10" aria-label="Short name" placeholder="Push"><input class="input grow" data-d="title" value="${d.title || ''}" maxlength="60" aria-label="Title" placeholder="Push: chest, shoulders, triceps">
      <button class="icon-btn" type="button" data-rm-day="${i}"><span class="sr-only">Remove this day</span>${raw(icon('trash'))}</button></div>
    <input class="input" data-d="note" value="${d.note || ''}" maxlength="160" aria-label="Note" placeholder="One line about the session">
    ${d.items.map((x, j) => html`<div class="ed-row ed-ex" data-item="${j}"><select class="input grow" data-x="ex" aria-label="Exercise">${exOptions(x.ex)}</select>
      ${x.dose != null ? html`<input class="input" data-x="dose" value="${x.dose}" aria-label="How much" placeholder="15 min"><input class="input" data-x="detail" value="${x.detail || ''}" aria-label="Detail" placeholder="Incline 10%">`
    : html`<input class="input ed-num" data-x="sets" type="number" min="1" max="8" value="${x.sets ?? 3}" aria-label="Sets"><input class="input" data-x="${x.time != null ? 'time' : 'reps'}" value="${x.time ?? x.reps ?? ''}" aria-label="${x.time != null ? 'Time' : 'Reps'}" placeholder="8–10"><input class="input" data-x="per" value="${x.per || ''}" aria-label="Per side" placeholder="per leg">`}
      <button class="icon-btn" type="button" data-rm-ex="${i}:${j}"><span class="sr-only">Remove ${lib[x.ex]?.name || 'exercise'}</span>${raw(icon('x'))}</button></div>`)}
    <div class="cluster"><button class="btn btn-quiet btn-sm" type="button" data-add-ex="${i}">Add lift</button><button class="btn btn-quiet btn-sm" type="button" data-add-hold="${i}">Add hold</button><button class="btn btn-quiet btn-sm" type="button" data-add-cardio="${i}">Add cardio or stretch</button></div></fieldset>`));
  const drawMeals = () => { setHTML($('[data-meals]', el), P.food.meals.map((m, i) => html`<fieldset class="ed-block" data-meal="${i}"><legend class="sr-only">Meal ${i + 1}</legend>
    <div class="ed-row"><input class="input grow" data-m="name" value="${m.name || ''}" maxlength="30" aria-label="Meal name" placeholder="Lunch"><input class="input" data-m="about" value="${m.about || ''}" maxlength="30" aria-label="Time" placeholder="1 pm"><button class="icon-btn" type="button" data-rm-meal="${i}"><span class="sr-only">Remove ${m.name || 'meal'}</span>${raw(icon('trash'))}</button></div>
    <div class="ed-opts">${[0, 1].map((k) => { const o = m.options[k] || {}; return html`<div class="ed-opt" data-opt="${k}"><input class="input" data-o="name" value="${o.name || ''}" maxlength="60" aria-label="Option ${k + 1} name" placeholder="${k ? 'Second option (optional)' : 'First option'}"><textarea class="input" data-o="items" aria-label="Option ${k + 1} foods, one per line" placeholder="One food per line">${(o.items || []).join('\n')}</textarea>
      <div class="ed-macros">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([q, n]) => html`<label><span>${n}</span><input class="input" data-o="${q}" type="number" min="0" max="300" value="${o[q] ?? ''}"></label>`)}<b data-kcal>${o.items ? `${kcal(o)} kcal` : ''}</b></div></div>`; })}</div></fieldset>`)); sum(); };

  function read() {
    $$('[data-f]', el).forEach((x) => { P[x.dataset.f] = x.value.trim(); }); if (!P.safety) delete P.safety;
    const t = Object.fromEntries($$('[data-t]', el).map((x) => [x.dataset.t, numOrNull(x.value) || 0]));
    P.food.targets = { ...P.food.targets, kcal: [Math.round(t.kcal * 0.97), Math.round(t.kcal * 1.03)], protein: t.protein, carbs: t.carbs, fat: t.fat }; P.targetKcal = t.kcal;
    P.days = $$('[data-day]', el).map((b) => ({ ...Object.fromEntries($$('[data-d]', b).map((x) => [x.dataset.d, x.value.trim()])), items: $$('[data-item]', b).map((r) => Object.fromEntries($$('[data-x]', r).map((x) => [x.dataset.x, x.dataset.x === 'sets' ? Number(x.value) || 3 : x.value.trim()]).filter(([k, v]) => v !== '' || k === 'dose'))) }));
    P.food.meals = $$('[data-meal]', el).map((b) => { const m = Object.fromEntries($$('[data-m]', b).map((x) => [x.dataset.m, x.value.trim()])); if (!m.about) delete m.about; m.options = $$('[data-opt]', b).map((o) => { const v = (k) => $(`[data-o="${k}"]`, o).value.trim(); const r = { name: v('name'), items: v('items').split('\n').map((x) => x.trim()).filter(Boolean), p: Number(v('p')) || 0, c: Number(v('c')) || 0, f: Number(v('f')) || 0 }; return { ...r, kcal: kcal(r) }; }).filter((o) => o.items.length); return m; });
    return P;
  }
  function sum() {
    read();
    const add = (i) => P.food.meals.reduce((s, m) => { const o = m.options[Math.min(i, m.options.length - 1)]; return o ? { k: s.k + o.kcal, p: s.p + o.p } : s; }, { k: 0, p: 0 });
    const a = add(0); const b = add(1); const t = P.targetKcal; const off = t && Math.abs(a.k - t) > t * 0.08;
    $('[data-sum]', el).textContent = P.food.meals.length ? `First options add up to ${fmtNum(a.k)} kcal and ${a.p} g protein. Second options: ${fmtNum(b.k)} kcal and ${b.p} g.${off ? ` That is ${a.k > t ? 'over' : 'under'} the ${fmtNum(t)} kcal target.` : ''}` : 'No meals yet.';
    $$('[data-opt]', el).forEach((o) => { const g = (k) => Number($(`[data-o="${k}"]`, o).value) || 0; $('[data-kcal]', o).textContent = $('[data-o="items"]', o).value.trim() ? `${kcal({ p: g('p'), c: g('c'), f: g('f') })} kcal` : ''; });
  }
  function problem() {
    read();
    if (!P.title) return 'Give the page a title.';
    if (!P.days.length || P.days.some((d) => !d.items.length)) return 'Every training day needs at least one exercise.';
    if (new Set(P.days.map((d) => d.day)).size !== P.days.length) return 'Two training days use the same weekday.';
    if (P.food.meals.some((m) => !m.options.length)) return 'Every meal needs at least one option with foods.';
    if (!P.food.meals.length) return 'Add at least one meal.';
    return '';
  }
  drawDays(); drawMeals();
  el.oninput = (e) => { if (e.target.closest('[data-meals],[data-t]')) sum(); };
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    const D = b.dataset; let act = null; let area = drawDays;
    if ('addDay' in D) act = () => P.days.push({ day: DAYS.map((x) => x[0]).find((k) => !P.days.some((d) => d.day === k)) || 'mon', tab: 'Train', title: '', note: '', items: [{ ex: 'squat', sets: 3, reps: '8–10' }] });
    else if (D.rmDay) act = () => P.days.splice(D.rmDay, 1);
    else if (D.addEx) act = () => P.days[D.addEx].items.push({ ex: 'row', sets: 3, reps: '8–10' });
    else if (D.addHold) act = () => P.days[D.addHold].items.push({ ex: 'plank', sets: 3, time: '45 s' });
    else if (D.addCardio) act = () => P.days[D.addCardio].items.push({ ex: 'walk', dose: '15 min', detail: '' });
    else if (D.rmEx) act = () => { const [i, j] = D.rmEx.split(':'); P.days[i].items.splice(j, 1); };
    else if ('addMeal' in D) { area = drawMeals; act = () => P.food.meals.push({ name: '', options: [] }); } else if (D.rmMeal) { area = drawMeals; act = () => P.food.meals.splice(D.rmMeal, 1); }
    if (act) { read(); act(); area(); return; }
    if ('preview' in D) { const p = problem(); $('[data-err]', el).textContent = p; if (!p) openPreview(buildPlanPage(P, kit), P.title); return; }
    if (D.act) { const p = problem(); $('[data-err]', el).textContent = p; if (p) { toast(p, 'error'); return; } busy(b, async () => { try { await actions[D.act].run(structuredClone(P), kit.lib); } catch (err) { $('[data-err]', el).textContent = err.message; toast(err.message, 'error'); } }); }
  };
}
