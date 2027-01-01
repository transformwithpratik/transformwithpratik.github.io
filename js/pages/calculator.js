import { $, $$, html, setHTML, showErrors, clearErrors, fmtNum, initTabs, toast } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { wantsFeet, rememberFeet, toFeet, toCm } from '../lib/height.js';
import { ACTIVITY, GOALS, calorieTargets, proteinRange, bmi, whtr, waterEstimate, kgFromLb, CM_PER_IN, LB_PER_KG } from '../lib/calc.js';

initSite();

// When a number is changed to something impossible, the old result must not stay as if it still applied.
const stale = (sel) => { const box = $(sel); if (box?.querySelector('.big-num')) setHTML(box, html`<p class="muted">Check the highlighted fields to see your result.</p>`); };

// ---------- Units ----------
let units = 'metric';
try { units = localStorage.getItem('twp-units') || 'metric'; } catch { /* ignore */ }
let feet = wantsFeet(units === 'imperial'); // many people know their weight in kg and their height in feet
function applyUnits() {
  const imp = units === 'imperial';
  $$('[data-units]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.units === units)));
  $$('[data-unit-weight]').forEach((el) => { el.textContent = imp ? 'lb' : 'kg'; });
  $$('[data-unit-length]').forEach((el) => { el.textContent = imp ? 'in' : 'cm'; });
  $$('[data-height-metric]').forEach((el) => { el.hidden = feet; });
  $$('[data-height-imperial]').forEach((el) => { el.hidden = !feet; });
  $$('[data-height-switch]').forEach((el) => { el.textContent = feet ? 'Use cm' : 'Use feet and inches'; });
}
// Convert what has already been typed, so 82 kg becomes 181 lb instead of being read as 82 lb.
function convertEntered(toImperial) {
  const round = (n, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d);
  for (const form of $$('form')) {
    const els = form.elements;
    const w = els.weight;
    if (w?.value) w.value = toImperial ? round(Number(w.value) * LB_PER_KG, 0) : round(kgFromLb(Number(w.value)));
    for (const el of form.querySelectorAll('input')) {
      if (el.value && el.closest('.input-group')?.querySelector('[data-unit-length]')) el.value = toImperial ? round(Number(el.value) / CM_PER_IN) : round(Number(el.value) * CM_PER_IN, 0);
    }
  }
}
function setFeet(on) {
  if (on === feet) return;
  feet = on; rememberFeet(on);
  for (const { elements: els } of $$('form')) {
    if (!els.height || !els.height_ft) continue;
    if (on && els.height.value) { const h = toFeet(els.height.value); els.height_ft.value = String(h.ft); els.height_in.value = String(h.inch); }
    if (!on && els.height_ft.value) { const cm = toCm(els.height_ft.value, els.height_in.value); els.height.value = cm ? String(Math.round(cm)) : ''; }
  }
}
// The switch sits next to every height box.
$$('[data-height-metric]').forEach((el) => {
  const label = el.closest('.field').querySelector('label'); const row = document.createElement('div'); row.className = 'label-row'; label.before(row);
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'link-btn small' }); b.dataset.heightSwitch = '';
  row.append(label, b); b.addEventListener('click', () => { setFeet(!feet); applyUnits(); recalcAll(); });
});
$$('[data-units]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.units === units) return;
  units = b.dataset.units;
  try { localStorage.setItem('twp-units', units); } catch { /* ignore */ }
  convertEntered(units === 'imperial'); setFeet(units === 'imperial');
  applyUnits();
  recalcAll();
}));
applyUnits();

// While typing, show what is wrong without moving the cursor.
function showErrorsQuietly(form, errors, focus) { const at = document.activeElement; showErrors(form, errors, { quiet: !focus }); if (!focus && at && at !== document.activeElement) at.focus({ preventScroll: true }); }
// On a phone the answer is below the form: bring it up, unless it is already in view.
function reveal(sel) { const box = $(sel); const t = box.getBoundingClientRect().top; if (t < 60 || t > innerHeight * 0.4) box.scrollIntoView({ block: 'start' }); }

const val = (form, name) => { const v = form.elements[name]?.value; return v === '' || v == null ? null : Number(v); };
const weightKg = (form) => { const w = val(form, 'weight'); return w == null ? null : units === 'imperial' ? kgFromLb(w) : w; };
const heightCm = (form) => (feet ? toCm(val(form, 'height_ft'), val(form, 'height_in')) : val(form, 'height'));
const HEIGHT_MSG = () => (feet ? 'Enter your height, for example 5 ft 8 in.' : 'Enter a height between 120 and 230 cm.');
const lengthCm = (form, name) => { const v = val(form, name); return v == null ? null : units === 'imperial' ? v * CM_PER_IN : v; };
const radio = (form, name) => form.querySelector(`input[name="${name}"]:checked`)?.value || null;

// ---------- Calories and macros ----------
const calcForm = $('#calcForm');
const actSel = $('#c-activity');
setHTML(actSel, [html`<option value="">Choose your activity level</option>`, ...ACTIVITY.map((a) => html`<option value="${a.key}">${a.label}</option>`)]);
let calcTouched = false;
let lastCalc = null;

function renderCalories(showValidation) {
  const input = {
    sex: radio(calcForm, 'sex'), age: val(calcForm, 'age'), heightCm: heightCm(calcForm), weightKg: weightKg(calcForm),
    bodyFatPct: val(calcForm, 'bodyfat'), activity: actSel.value, goal: radio(calcForm, 'goal'),
  };
  const r = calorieTargets(input);
  if (!r.ok) {
    if (r.errors.height) r.errors.height = HEIGHT_MSG();
    showErrorsQuietly(calcForm, r.errors, showValidation); stale('[data-result]');
    return;
  }
  clearErrors(calcForm);
  lastCalc = { input, r }; keepTyped();
  const pK = r.protein * 4; const cK = r.carbs * 4; const fK = r.fat * 9; const tot = pK + cK + fK || 1;
  const goal = GOALS[input.goal];
  const change = r.weeklyKg;
  setHTML($('[data-result]'), html`
    <p class="muted small" style="margin:0 0 6px">${r.held ? 'Daily calories to stay at your weight' : `Daily target to ${goal.label.toLowerCase()}`}</p>
    <div class="big-num">${fmtNum(r.target)}<small>kcal / day</small></div>
    ${r.held === 'small' ? html`<p class="notice" style="margin-top:12px">Your maintenance is already close to the lowest amount we suggest without a doctor, so this shows maintenance. Walking more and training for strength will help you more than eating less. For a lower target, talk to a doctor or dietitian.</p>` : r.held === 'underweight' ? html`<p class="notice warn" style="margin-top:12px">Your weight is below the healthy range for your height, so this shows maintenance, not fat loss. Losing more weight is not a good idea. Please talk to a doctor or dietitian first.</p>` : r.held === 'young' ? html`<p class="notice warn" style="margin-top:12px">Under 18, your body still needs energy to grow, so this shows maintenance, not fat loss. Talk to a parent and a doctor before trying to lose weight.</p>` : ''}
    ${r.floored ? html`<p class="small" style="color:var(--accent);margin-top:10px">We kept this at a safe minimum. Losing faster than this needs medical supervision.</p>` : ''}
    <div class="macro-bar" aria-hidden="true"><span class="mb-p" style="width:${(pK / tot) * 100}%"></span><span class="mb-c" style="width:${(cK / tot) * 100}%"></span><span class="mb-f" style="width:${(fK / tot) * 100}%"></span></div>
    <div class="macro-grid">
      <div class="macro"><b>${r.protein} g</b><span><i style="background:var(--accent)"></i>Protein</span></div>
      <div class="macro"><b>${r.carbs} g</b><span><i style="background:var(--shade)"></i>Carbs</span></div>
      <div class="macro"><b>${r.fat} g</b><span><i style="background:var(--pale)"></i>Fat</span></div>
    </div>
    <ul class="kv" style="margin-top:20px">
      <li><span>BMR (calories at rest)</span><span>${fmtNum(r.bmr)} kcal</span></li>
      ${r.bmrKatch ? html`<li><span>BMR with body fat (Katch-McArdle)</span><span>${fmtNum(r.bmrKatch)} kcal</span></li>` : ''}
      <li><span>Maintenance (TDEE, x${r.activityFactor})</span><span>${fmtNum(r.tdee)} kcal</span></li>
      <li><span>${r.held ? 'Adjustment' : 'Adjustment for your goal'}</span><span>${r.target - r.tdee > 0 ? '+' : ''}${fmtNum(r.target - r.tdee)} kcal</span></li>
      <li><span>Expected change</span><span>${change === 0 ? 'Weight stays steady' : html`about ${units === 'imperial' ? `${fmtNum(Math.abs(change) * LB_PER_KG, 1)} lb` : `${fmtNum(Math.abs(change), 2)} kg`} per week ${change < 0 ? 'down' : 'up'}`}</span></li>
      <li><span>Protein basis</span><span>${units === 'imperial' ? `${fmtNum(r.proteinPerKg / LB_PER_KG, 1)} g per lb of ${fmtNum(r.refWeight * LB_PER_KG, 0)} lb` : `${r.proteinPerKg} g per kg of ${fmtNum(r.refWeight, 1)} kg`}</span></li>
    </ul>
    <p class="small muted" style="margin-top:16px">An estimate to start from. Track your weight for 2 to 3 weeks and adjust. If you have a medical condition, are pregnant or take medication, check with your doctor first.</p>
    <div class="cluster no-print" style="margin-top:20px">
      <a class="btn btn-primary" href="${bookLink(input)}">Get a personalised plan</a>
      <button class="btn btn-ghost" type="button" data-print>Save as PDF</button>
      <button class="btn btn-quiet" type="button" data-copy>Copy results</button>
    </div>
    <div class="print-only small" style="margin-top:16px">Calculated on ${new Date().toLocaleDateString('en-IN')} at transformwithpratik.github.io/calculator. Inputs: ${input.sex}, ${input.age} years, ${fmtNum(input.heightCm, 1)} cm, ${fmtNum(input.weightKg, 1)} kg, ${ACTIVITY.find((a) => a.key === input.activity).label}.</div>
  `);
  $('[data-print]')?.addEventListener('click', () => window.print());
  $('[data-copy]')?.addEventListener('click', copyResults);
}

function bookLink(input) {
  const p = new URLSearchParams({
    age: String(input.age), height_cm: String(Math.round(input.heightCm)), weight_kg: String(Math.round(input.weightKg * 10) / 10),
    goal: lastCalc?.r.held ? 'general_fitness' : input.goal.startsWith('lose') ? 'fat_loss' : input.goal === 'gain' ? 'muscle_gain' : 'general_fitness',
  });
  return `/book?${p}`;
}

async function copyResults() {
  if (!lastCalc) return;
  const { r } = lastCalc;
  const text = `My numbers from Transform with Pratik\nTarget: ${r.target} kcal/day\nProtein ${r.protein} g, carbs ${r.carbs} g, fat ${r.fat} g\nBMR ${r.bmr} kcal, maintenance ${r.tdee} kcal\nhttps://transformwithpratik.github.io/calculator`;
  try { await navigator.clipboard.writeText(text); toast('Results copied'); } catch { toast('Could not copy. Select the numbers and copy them manually.', 'error'); }
}

calcForm.addEventListener('submit', (e) => { e.preventDefault(); calcTouched = true; renderCalories(true); if ($('[data-result] .big-num')) reveal('[data-result]'); });
calcForm.addEventListener('input', () => { if (calcTouched) renderCalories(false); });
calcForm.addEventListener('change', () => { if (calcTouched) renderCalories(false); });

// ---------- Protein ----------
const pForm = $('#proteinForm');
let pTouched = false;
const VEG = [['Paneer, 100 g', 18], ['Firm tofu, 100 g', 17], ['Hung curd, 150 g', 15], ['Soya chunks, 30 g dry', 16], ['Moong dal, 1 katori (30 g dry)', 7], ['Toned milk, 1 glass', 8], ['Whey, 1 scoop', 23], ['Boiled chana, 1 cup', 13]];
function renderProtein(showValidation) {
  const w = weightKg(pForm); const h = heightCm(pForm);
  const errors = {};
  if (!(w >= 30 && w <= 300)) errors.weight = 'Enter a weight between 30 and 300 kg (66 to 661 lb).';
  if (Object.keys(errors).length) { showErrorsQuietly(pForm, errors, showValidation); stale('[data-protein-result]'); return; }
  clearErrors(pForm);
  const r = proteinRange({ weightKg: w, heightCm: h && h >= 120 && h <= 230 ? h : null, goal: radio(pForm, 'goal'), trains: pForm.elements.trains.checked });
  setHTML($('[data-protein-result]'), html`
    <p class="muted small" style="margin:0 0 6px">Daily protein</p>
    <div class="big-num">${r.min} to ${r.max}<small>g / day</small></div>
    <ul class="kv" style="margin-top:20px">
      <li><span>Per meal (3 to 4 meals)</span><span>${r.perMeal[0]} to ${r.perMeal[1]} g</span></li>
      <li><span>Based on</span><span>${units === 'imperial' ? `${fmtNum(r.lo / LB_PER_KG, 1)} to ${fmtNum(r.hi / LB_PER_KG, 1)} g per lb of ${fmtNum(r.ref * LB_PER_KG, 0)} lb` : `${r.lo} to ${r.hi} g per kg of ${fmtNum(r.ref, 1)} kg`}</span></li>
    </ul>
    <p style="margin:20px 0 8px"><b>Roughly how much protein is in</b></p>
    <ul class="kv">${VEG.map(([n, g]) => html`<li><span>${n}</span><span>${g} g</span></li>`)}</ul>
    <p class="small muted" style="margin-top:16px">Values are typical estimates; check labels. People with kidney disease should follow their doctor's protein advice.</p>
  `);
}
pForm.addEventListener('submit', (e) => { e.preventDefault(); pTouched = true; renderProtein(true); if ($('[data-protein-result] .big-num')) reveal('[data-protein-result]'); });
pForm.addEventListener('input', () => { if (pTouched) renderProtein(false); });

// ---------- BMI ----------
const bForm = $('#bmiForm');
let bTouched = false;
function renderBmi(showValidation) {
  const w = weightKg(bForm); const h = heightCm(bForm);
  const errors = {};
  if (!(w >= 30 && w <= 300)) errors.weight = 'Enter a weight between 30 and 300 kg (66 to 661 lb).';
  if (!(h >= 120 && h <= 230)) errors.height = HEIGHT_MSG();
  if (Object.keys(errors).length) { showErrorsQuietly(bForm, errors, showValidation); stale('[data-bmi-result]'); return; }
  clearErrors(bForm);
  const r = bmi(w, h);
  const pos = Math.min(Math.max((r.value - 15) / (35 - 15), 0), 1) * 100;
  const toLb = (kg) => (units === 'imperial' ? `${fmtNum(kg * 2.2046, 0)} lb` : `${fmtNum(kg, 1)} kg`);
  setHTML($('[data-bmi-result]'), html`
    <p class="muted small" style="margin:0 0 6px">Your BMI</p>
    <div class="big-num">${fmtNum(r.value, 1)}</div>
    <div class="scale-wrap">
      <div class="scale" aria-hidden="true"><span style="background:var(--line-2);flex:3.5"></span><span style="background:var(--accent);flex:4.5"></span><span style="background:var(--shade);flex:2"></span><span style="background:#5C4D00;flex:10"></span></div>
      <span class="scale-marker" style="left:${pos}%" aria-hidden="true"></span>
      <div class="scale-labels">${[15, 18.5, 23, 25, 35].map((n) => html`<span style="left:${(n - 15) * 5}%">${n}</span>`)}</div>
    </div>
    <ul class="kv" style="margin-top:18px">
      <li><span>Asian-Indian cut-offs</span><span>${r.asian}</span></li>
      <li><span>WHO international cut-offs</span><span>${r.who}</span></li>
      <li><span>Healthy weight for your height</span><span>${toLb(r.healthyMin)} to ${toLb(r.healthyMaxAsian)}</span></li>
    </ul>
    <p class="small muted" style="margin-top:16px">Indian adults tend to carry more body fat at the same BMI, which is why Indian guidelines treat 23 to 24.9 as overweight and 25 or above as obesity. The scale above uses those cut-offs.</p>
  `);
}
bForm.addEventListener('submit', (e) => { e.preventDefault(); bTouched = true; renderBmi(true); if ($('[data-bmi-result] .big-num')) reveal('[data-bmi-result]'); });
bForm.addEventListener('input', () => { if (bTouched) renderBmi(false); });

// ---------- Waist-to-height ----------
const wForm = $('#whtrForm');
let wTouched = false;
function renderWhtr(showValidation) {
  const waist = lengthCm(wForm, 'waist'); const h = heightCm(wForm);
  const errors = {};
  if (!(waist >= 40 && waist <= 200)) errors.waist = 'Enter a waist between 40 and 200 cm (16 to 79 in).';
  if (!(h >= 120 && h <= 230)) errors.height = HEIGHT_MSG();
  if (Object.keys(errors).length) { showErrorsQuietly(wForm, errors, showValidation); stale('[data-whtr-result]'); return; }
  clearErrors(wForm);
  const r = whtr(waist, h);
  const target = units === 'imperial' ? `${fmtNum(r.targetWaist / CM_PER_IN, 1)} in` : `${r.targetWaist} cm`;
  setHTML($('[data-whtr-result]'), html`
    <p class="muted small" style="margin:0 0 6px">Waist-to-height ratio</p>
    <div class="big-num">${r.value.toFixed(2)}</div>
    <p style="margin-top:12px"><span class="tag ${r.level === 'healthy' ? 'tag-yellow' : r.level === 'high' ? 'tag-danger' : 'tag-warn'}">${r.band}</span></p>
    <ul class="kv" style="margin-top:14px">
      <li><span>Below 0.5</span><span>Healthy</span></li>
      <li><span>0.5 to 0.59</span><span>Increased risk</span></li>
      <li><span>0.6 or more</span><span>High risk</span></li>
      <li><span>Waist for a ratio of 0.5</span><span>${target}</span></li>
    </ul>
    <p class="small muted" style="margin-top:16px">Waist size reflects fat around the organs, which is more closely linked to heart disease and type 2 diabetes than weight alone.</p>
  `);
}
wForm.addEventListener('submit', (e) => { e.preventDefault(); wTouched = true; renderWhtr(true); if ($('[data-whtr-result] .big-num')) reveal('[data-whtr-result]'); });
wForm.addEventListener('input', () => { if (wTouched) renderWhtr(false); });

// ---------- Water ----------
const waForm = $('#waterForm');
function renderWater() {
  const field = waForm.elements.exercise; const mins = Math.min(Math.max(val(waForm, 'exercise') || 0, 0), 180);
  if (field.value !== '' && Number(field.value) !== mins && document.activeElement !== field) field.value = String(mins);
  const r = waterEstimate({ sex: radio(waForm, 'sex'), exerciseMinutes: mins, hot: waForm.elements.hot.checked });
  setHTML($('[data-water-result]'), html`
    <p class="muted small" style="margin:0 0 6px">Drinks today</p>
    <div class="big-num">${r.litres}<small>litres</small></div>
    <p class="muted" style="margin-top:10px">About ${r.glasses} glasses of 250 ml, spread through the day.</p>
    <ul class="kv" style="margin-top:14px">
      <li><span>Baseline</span><span>${radio(waForm, 'sex') === 'female' ? '1.6' : '2.0'} L</span></li>
      <li><span>Exercise</span><span>+${fmtNum((mins / 60) * 0.6, 1)} L</span></li>
      <li><span>Heat</span><span>${waForm.elements.hot.checked ? '+0.5 L' : 'none'}</span></li>
    </ul>
    <p class="small muted" style="margin-top:16px">A rough guide. Pale-yellow urine is a simple sign you are drinking enough. If you have heart or kidney problems, follow your doctor's fluid advice.</p>
  `);
}
waForm.addEventListener('submit', (e) => { e.preventDefault(); renderWater(); });
waForm.addEventListener('change', renderWater);
waForm.addEventListener('input', renderWater);

function recalcAll() {
  if (calcTouched) renderCalories(false);
  if (pTouched) renderProtein(false);
  if (bTouched) renderBmi(false);
  if (wTouched) renderWhtr(false);
}

// ---------- Tabs with deep links (#protein, #bmi, ...) ----------
// Weight, height and sex typed in one calculator fill the empty boxes of the others.
function shareBody() {
  for (const name of ['weight', 'height', 'height_ft', 'height_in']) {
    const all = $$('form').map((f) => f.elements[name]).filter((x) => x && 'value' in x); const v = all.find((x) => x.value)?.value; if (v) all.forEach((x) => { if (!x.value) x.value = v; });
  }
  const sex = radio(calcForm, 'sex'); if (sex && !waForm.dataset.touched) { const x = waForm.querySelector(`input[name="sex"][value="${sex}"]`); if (x && !x.checked) { x.checked = true; renderWater(); } }
}
waForm.addEventListener('change', () => { waForm.dataset.touched = '1'; });
const tabs = initTabs($('[data-tabs]'), (key) => { shareBody(); if (history.replaceState) history.replaceState(null, '', key === 'calories' ? location.pathname : `#${key}`); });
const fromHash = location.hash.replace('#', '');
if (['protein', 'bmi', 'whtr', 'water'].includes(fromHash)) tabs.select(fromHash);
// Links to one calculator also work from this page, for example in the footer.
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (['calories', 'protein', 'bmi', 'whtr', 'water'].includes(k)) { tabs.select(k); $('[data-tabs]').scrollIntoView({ block: 'start' }); } });


// Going to the booking page and back keeps the numbers and the result, for this visit only.
function keepTyped() {
  const v = Object.fromEntries(['age', 'weight', 'height', 'height_ft', 'height_in', 'bodyfat'].map((k) => [k, calcForm.elements[k].value]));
  try { sessionStorage.setItem('twp-calc', JSON.stringify({ v, units, feet, sex: radio(calcForm, 'sex'), goal: radio(calcForm, 'goal'), activity: actSel.value })); } catch { /* private mode */ }
}
try {
  const k = JSON.parse(sessionStorage.getItem('twp-calc') || 'null');
  if (k && k.units === units) {
    feet = k.feet; applyUnits();
    for (const [n, v] of Object.entries(k.v)) calcForm.elements[n].value = v;
    for (const n of ['sex', 'goal']) { const x = calcForm.querySelector(`input[name="${n}"][value="${k[n]}"]`); if (x) x.checked = true; }
    actSel.value = k.activity; calcTouched = true; renderCalories(false); shareBody();
  }
} catch { /* start empty */ }
