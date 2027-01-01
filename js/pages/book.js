// Booking: pick a time, add your details, done. The same page moves or cancels a call (?call=<private key>).
// With no free times, or if the calendar cannot load, it falls back to a plain enquiry.
import { $, $$, html, raw, setHTML, formToObject, showErrors, clearErrors, busy, waLink, ymd, confirmDialog } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { rpc } from '../lib/rest.js';
import { wantsFeet, rememberFeet, toFeet, toCm } from '../lib/height.js';

const form = $('#leadForm');
const DRAFT = 'twp-lead-draft';
const DETAILS = ['name', 'email', 'whatsapp', 'age', 'height_cm', 'weight_kg', 'goal', 'target_weight_kg', 'consent'];
const IST = 'Asia/Kolkata';
const fmt = (d, o, tz = IST) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...o }).format(new Date(d));
const timeOf = (d, tz) => fmt(d, { hour: 'numeric', minute: '2-digit', hour12: true }, tz).toLowerCase();
const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(new Date(d));
const longDay = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
const away = timeOf(Date.now(), here) !== timeOf(Date.now(), IST);

const state = { booking: null, slot: '', day: '', enquiry: false };
let feet = wantsFeet();
const cmBox = form.elements.height_cm; const ftBox = $('[data-ft]', form); const inBox = $('[data-inch]', form);
const params = new URLSearchParams(location.search);
const [settings] = await Promise.all([initSite(), loadSlots()]);
const wa = settings.contact?.whatsapp;
if (waLink(wa)) $('[data-wa-side]').hidden = false;

async function loadSlots() {
  try { state.booking = await rpc('get_booking'); } catch { state.booking = null; }
  if (!state.booking?.slots) state.booking = { enabled: false, slots: [] };
}

// ---------- Slot picker, shared by booking and moving a call
function drawSlots(el, { slot = '', onPick }) {
  const slots = state.booking.slots;
  const days = [...new Set(slots.map(dayKey))];
  if (!days.includes(state.day)) state.day = days[0] || '';
  const draw = () => {
    const today = slots.filter((s) => dayKey(s) === state.day);
    const hour = (s) => Number(fmt(s, { hour: '2-digit', hour12: false }));
    const groups = [['Morning', (h) => h < 12], ['Afternoon', (h) => h >= 12 && h < 17], ['Evening', (h) => h >= 17]].map(([n, f]) => [n, today.filter((s) => f(hour(s)))]).filter(([, x]) => x.length);
    setHTML(el, html`<div class="day-row" role="group" aria-label="Day">${days.map((d) => { const s = slots.find((x) => dayKey(x) === d); return html`<button class="day-chip" type="button" data-day="${d}" aria-pressed="${d === state.day}"><span>${fmt(s, { weekday: 'short' })}</span><b>${fmt(s, { day: 'numeric' })}</b><span>${fmt(s, { month: 'short' })}</span></button>`; })}</div>
      ${groups.map(([n, list]) => html`<fieldset class="slot-group"><legend>${n}</legend><div class="slots">${list.map((s) => html`<label class="choice"><input type="radio" name="slot" value="${s}" ${s === slot ? raw('checked') : ''}><span>${timeOf(s)}${away ? html`<small>${timeOf(s, here)} your time</small>` : ''}</span></label>`)}</div></fieldset>`)}
      <p class="hint">Times are in India time (IST). Each call is ${state.booking.minutes || 30} minutes.</p>`);
    // Only the row of days moves, never the page.
    const bar = $('.day-row', el); const on = $('.day-chip[aria-pressed="true"]', el); if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  };
  draw();
  el.onclick = (e) => { const b = e.target.closest('[data-day]'); if (b) { state.day = b.dataset.day; draw(); $(`[data-day="${state.day}"]`, el)?.focus({ preventScroll: true }); } };
  el.onchange = (e) => { if (e.target.name === 'slot') { slot = e.target.value; onPick(slot); } };
}

// ---------- Move or cancel an existing call
const key = params.get('call');
if (key) await manage(key); else startBooking();

async function manage(k) {
  const view = $('[data-manage-view]');
  $('[data-form-view]').hidden = true; view.hidden = false;
  let c = null; let failed = false;
  try { c = /^[0-9a-f-]{36}$/i.test(k) ? await rpc('get_call', { p_key: k }) : null; } catch { failed = true; }
  if (!c) { setHTML(view, html`<h1 style="font-size:var(--t-h2)">${failed ? 'Could not load your call' : 'This link does not work'}</h1><p class="lead muted">${failed ? 'Check your connection and try again.' : 'It may have been copied only partly. Use the button in your confirmation email, or book a new call.'}</p><p><a class="btn btn-primary" href="/book/">Book a call</a></p>`); return; }
  const draw = (note = '') => {
    setHTML(view, html`${note ? html`<p class="notice ok" role="status">${note}</p>` : ''}
      <h1 style="font-size:var(--t-h2)">${c.status === 'cancelled' ? 'This call is cancelled' : `Hi ${c.name}, here is your call`}</h1>
      <div class="card call-card" style="margin-top:20px"><p class="kicker">${c.title}</p><p class="call-when">${c.when}</p>${away && c.status === 'booked' ? html`<p class="muted">${timeOf(c.start_at, here)} in your time zone</p>` : ''}
        ${c.status === 'booked' ? html`<p class="muted">On Google Meet${c.meet_url ? '' : '. The link comes in a calendar invite.'}</p>` : ''}</div>
      ${c.can_change ? html`<div class="cluster" style="margin-top:20px">${c.meet_url ? html`<a class="btn btn-primary" href="${c.meet_url}" target="_blank" rel="noopener">Join on Google Meet</a>` : ''}<button class="btn ${c.meet_url ? 'btn-ghost' : 'btn-primary'}" type="button" data-move>Pick another time</button><button class="btn btn-quiet" type="button" data-cancel>Cancel this call</button></div>
        <form class="form-card form" data-move-form hidden style="margin-top:24px"><h2 style="font-size:1.375rem;margin:0">Pick another time</h2><div data-move-slots></div><p class="field-error" data-error-for="form" role="alert"></p><button class="btn btn-primary" type="submit" disabled>Move my call</button></form>`
    : html`<p style="margin-top:20px"><a class="btn btn-primary" href="/book/">Book a new call</a></p>`}`);
    const mf = $('[data-move-form]', view); let picked = '';
    $('[data-move]', view)?.addEventListener('click', () => {
      mf.hidden = false;
      if (!state.booking.slots.length) { setHTML($('[data-move-slots]', view), html`<p>There are no free times right now. Reply to your confirmation email and I will find one.</p>`); $('[type="submit"]', mf).hidden = true; } else drawSlots($('[data-move-slots]', view), { onPick: (s) => { picked = s; $('[type="submit"]', mf).disabled = false; } });
      mf.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    mf?.addEventListener('submit', (e) => { e.preventDefault(); busy($('[type="submit"]', mf), async () => {
      try {
        const r = await rpc('move_call', { p_key: k, p_slot: picked });
        await loadSlots();
        if (r.ok) { c = r.call; draw('Done. Your call has moved, and a new confirmation is on its way.'); view.scrollIntoView(); } else { $('[data-error-for="form"]', mf).textContent = r.error; drawSlots($('[data-move-slots]', view), { onPick: (s) => { picked = s; } }); }
      } catch (err) { $('[data-error-for="form"]', mf).textContent = err.message; }
    }); });
    $('[data-cancel]', view)?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!(await confirmDialog({ title: 'Cancel this call?', body: `${c.when}. The time opens up for someone else. You can book again whenever you like.`, confirm: 'Cancel the call', cancel: 'Keep my call' }))) return;
      busy(btn, async () => { try { const r = await rpc('cancel_call', { p_key: k }); if (r.ok) { c = r.call; draw('Your call is cancelled.'); } else draw(r.error); } catch (err) { draw(err.message); } });
    });
  };
  draw();
}

// ---------- New booking
function startBooking() {
  const b = state.booking;
  const planSel = form.elements.plan_interest;
  (settings.plans || []).forEach((p) => planSel.insertAdjacentHTML('beforeend', String(html`<option>${p.name}</option>`)));
  form.elements.start_date.min = ymd();

  if (b.enabled && b.slots.length) {
    $('[data-book-title]').textContent = b.mode === 'paid' ? `Book your ${(b.title || 'coaching call').toLowerCase()}` : 'Book your free intro call';
    $('[data-book-note]').textContent = `Pick a time, tell me a little about you, and we talk on Google Meet.${b.price ? ` ${b.price} for ${b.minutes} minutes.` : ''} ${b.note || ''}`.trim();
    drawSlots($('[data-slots]'), { onPick: (s) => { state.slot = s; state.enquiry = false; showErrors(form, {}); label(); } });
  } else enquiryOnly();

  initHeight();
  const plan = (settings.plans || []).find((p) => p.name === params.get('plan'));
  if (plan) { const el = $('[data-picked-plan]'); setHTML(el, html`<span>Plan you picked: <b>${plan.name}</b>. You can change your mind on the call.</span>`); el.hidden = false; }

  // Prefill: saved draft first, then URL params (from the calculator or a plan button)
  try { fill(JSON.parse(sessionStorage.getItem(DRAFT) || 'null')); } catch { /* ignore */ }
  fill({ age: params.get('age'), height_cm: params.get('height_cm'), weight_kg: params.get('weight_kg'), goal: params.get('goal'), plan_interest: params.get('plan') });
  showHeight();
  form.addEventListener('input', () => { try { const d = formToObject(form); delete d.consent; delete d.slot; sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* ignore */ } });

  // The phone's Back button goes back one step, not off the page.
  if (history.state?.step) history.replaceState(null, '');
  const forward = () => { goTo(2); history.pushState({ step: 2 }, ''); };
  window.addEventListener('popstate', () => { const n = history.state?.step === 2 ? 2 : 1; if ($('[data-form-view]').hidden || n === state.step || $('.stepper', form).hidden) return; clearErrors(form); goTo(n); });
  $('[data-next]').addEventListener('click', () => { if (!state.slot) { show({ slot: 'Pick a time to continue.' }); return; } forward(); });
  $('[data-no-slot]').addEventListener('click', () => { state.slot = ''; state.enquiry = true; $$('[name="slot"]', form).forEach((x) => { x.checked = false; }); clearErrors(form); forward(); });
  $$('[data-back]', form).forEach((x) => x.addEventListener('click', () => { if (history.state?.step === 2) history.back(); else { clearErrors(form); goTo(1); } }));
  form.addEventListener('submit', onSubmit);
}

// Height in cm or in feet and inches. The form always sends cm.
function showHeight() {
  $('[data-in-cm]', form).hidden = feet; $('[data-in-feet]', form).hidden = !feet; $('[data-height-switch]', form).textContent = feet ? 'Use cm' : 'Use feet';
  if (feet && cmBox.value) { const h = toFeet(cmBox.value); ftBox.value = String(h.ft); inBox.value = String(h.inch); }
}
function initHeight() {
  const read = () => { const cm = toCm(ftBox.value, inBox.value); cmBox.value = cm || ''; };
  ftBox.addEventListener('input', read); inBox.addEventListener('input', read);
  $('[data-height-switch]', form).addEventListener('click', () => { feet = !feet; rememberFeet(feet); if (!feet && cmBox.value) cmBox.value = String(Math.round(Number(cmBox.value))); showHeight(); $(feet ? '[data-ft]' : '#l-height', form).focus({ preventScroll: true }); });
}

function enquiryOnly() {
  state.enquiry = true;
  $('[data-book-title]').textContent = 'Start your transformation';
  $('[data-book-note]').textContent = 'Tell me about you. I read every message myself and reply within 24 hours on WhatsApp or email to set up a call.';
  $('.stepper', form).hidden = true; $('[data-step-label]').hidden = true;
  $$('[data-back]', form).forEach((x) => x.remove());
  goTo(2, false);
}

function fill(data) {
  for (const [k, v] of Object.entries(data || {})) {
    if (v == null || v === '' || k === 'website' || k === 'consent' || k === 'slot') continue;
    form.querySelectorAll(`[name="${CSS.escape(k)}"]`).forEach((el) => {
      if (el.type === 'radio') el.checked = el.value === v;
      else if (el.tagName === 'SELECT') { if ([...el.options].some((o) => o.value === v || o.text === v)) el.value = v; } else el.value = v;
    });
  }
}

// Mirrors the server rules in submit_lead.
function validate(d) {
  const e = {};
  const digits = String(d.whatsapp || '').replace(/\D/g, '');
  const between = (v, lo, hi) => Number(v) >= lo && Number(v) <= hi;
  if (!d.name || d.name.length < 2) e.name = 'Enter your full name.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) e.email = 'Enter a valid email address.';
  if (digits.length < 10 || digits.length > 15) e.whatsapp = 'Enter a WhatsApp number with 10 to 15 digits, including country code if outside India.';
  if (!between(d.age, 16, 90)) e.age = 'Age must be between 16 and 90.';
  if (!between(d.height_cm, 120, 230)) e.height_cm = feet ? 'Enter your height, for example 5 ft 8 in.' : 'Height must be between 120 and 230 cm. Know it in feet? Tap “Use feet”.';
  if (!between(d.weight_kg, 30, 300)) e.weight_kg = 'Weight must be between 30 and 300 kg.';
  if (!d.goal) e.goal = 'Choose a goal.';
  if (d.target_weight_kg && !between(d.target_weight_kg, 30, 300)) e.target_weight_kg = 'Target weight must be between 30 and 300 kg.';
  if (!d.consent) e.consent = 'Please agree so I can contact you about coaching.';
  return e;
}

function label() {
  const box = $('[data-picked]', form);
  if (box) { box.hidden = !state.slot; $('span', box).textContent = state.slot ? `${longDay(state.slot)} at ${timeOf(state.slot)} IST` : ''; }
  $('[data-times-field]', form).hidden = !state.enquiry;
  $('[data-submit-label]').textContent = state.enquiry ? 'Send my details' : 'Book my call';
}

function goTo(step, move = true) {
  state.step = step;
  $$('[data-step]', form).forEach((el) => { el.hidden = el.dataset.step !== String(step); });
  $$('[data-step-bar]').forEach((el) => el.classList.toggle('on', Number(el.dataset.stepBar) <= step));
  $('[data-step-label]').textContent = step === 1 ? 'Step 1 of 2: Pick a time' : state.enquiry ? 'Step 2 of 2: Times that suit you, and a little about you' : 'Step 2 of 2: About you';
  label();
  if (!move) return;
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $(step === 1 ? '[data-step="1"] .day-chip' : state.enquiry ? '#l-times' : '#l-name', form)?.focus({ preventScroll: true });
}

function show(errors) {
  if (errors.slot) { goTo(1, false); showErrors(form, errors, { quiet: true }); $('#e-slot').scrollIntoView({ block: 'center' }); return false; }
  if (errors.target_weight_kg || ['allergies', 'medical_notes', 'message', 'biggest_challenge', 'start_date'].some((k) => errors[k])) $('.more-details', form).open = true;
  return showErrors(form, errors);
}

async function onSubmit(e) {
  e.preventDefault();
  const d = formToObject(form); delete d.slot;
  const times = state.enquiry ? d.call_times : ''; delete d.call_times;
  if (times) d.message = `Times that suit me for a call: ${times}${d.message ? `\n\n${d.message}` : ''}`.slice(0, 2000);
  const errors = validate(d);
  if (!state.enquiry && !state.slot) errors.slot = 'Pick a time to continue.';
  if (!show(errors)) return;
  const utm = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) if (params.get(k)) utm[k] = params.get(k);
  if (document.referrer && !document.referrer.startsWith(location.origin)) utm.referrer = document.referrer.slice(0, 200);
  await busy($('[type="submit"]', form), async () => {
    try {
      const p = { ...d, consent: true, utm, ...(state.enquiry ? {} : { slot: state.slot }) };
      const res = await rpc(state.enquiry ? 'submit_lead' : 'book_call', { p });
      if (!res?.ok) {
        const errs = res?.errors || { form: 'Something went wrong. Please try again.' };
        if (errs.slot) { await loadSlots(); state.slot = ''; if (state.booking.slots.length) drawSlots($('[data-slots]'), { onPick: (s) => { state.slot = s; clearErrors(form); label(); } }); }
        show(errs); return;
      }
      try { sessionStorage.removeItem(DRAFT); } catch { /* ignore */ }
      success(d, res);
    } catch (err) { showErrors(form, { form: `${err.message} Your details are still here, so you can try again.` }); }
  });
}

function success(d, res) {
  const first = (d.name || '').split(' ')[0]; const c = res.call;
  const link = waLink(wa, c ? `Hi Pratik, I'm ${d.name}. I just booked a call for ${c.when}.` : `Hi Pratik, I'm ${d.name}. I just sent my details on your website.`);
  const step = (h, p) => html`<li style="border-color:var(--line)"><h3>${h}</h3><p class="muted">${p}</p></li>`;
  const z = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const cal = c ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${c.title} with Pratik`)}&dates=${z(c.start_at)}/${z(c.end_at)}&details=${encodeURIComponent(`Move or cancel: ${c.manage_url}`)}` : '';
  const view = $('[data-success-view]');
  setHTML(view, html`<span class="tag tag-yellow">${c ? 'Booked' : 'Received'}</span>
    <h1 style="font-size:var(--t-h2);margin-top:14px">${c ? `See you soon, ${first}.` : `Thanks, ${first}. Your details are with me.`}</h1>
    ${c ? html`<div class="card call-card"><p class="kicker">${c.title}</p><p class="call-when">${c.when}</p><p class="muted">On Google Meet. The link comes to ${d.email} in a calendar invite.</p></div>` : html`<p class="lead muted" style="max-width:56ch">I will read them and reply within 24 hours to set up a call.</p>`}
    <ol class="steps" style="margin-top:28px">${c ? step('Check your email', 'You get a confirmation, then a short form about your training, food and sleep. Filling it in before the call saves us time.') : step('I review your details', 'Your goal, schedule, food preferences and anything that needs care.')}
      ${step('We talk', 'About your week, what has got in the way and what you want. No pressure to sign up.')}
      ${step('You get your plan', 'If coaching is a good fit, you get the client portal and a plan built for you.')}</ol>
    <div class="cluster" style="margin-top:28px">${c ? html`<a class="btn btn-primary" href="${cal}" target="_blank" rel="noopener">Add to my calendar</a>` : ''}${link ? html`<a class="btn ${c ? 'btn-ghost' : 'btn-primary'}" href="${link}" target="_blank" rel="noopener">Message me on WhatsApp</a>` : ''}
      <a class="btn btn-ghost" href="/calculator">Try the calorie calculator</a>${res.key ? html`<a class="btn btn-quiet" href="/book/?call=${res.key}">Move or cancel</a>` : ''}</div>`);
  $('[data-form-view]').hidden = true; view.hidden = false; view.focus();
  // After a reload they still see their call instead of an empty form.
  if (res.key) history.replaceState(null, '', `/book/?call=${res.key}`);
  window.scrollTo({ top: 0 });
}
