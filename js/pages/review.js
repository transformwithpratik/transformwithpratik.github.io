import { $, $$, setHTML, formToObject, showErrors, clearErrors, busy } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { rpc, uploadStoryPhoto } from '../lib/rest.js';
import { reviewCard } from '../lib/render.js';
import { photoPicker } from '../lib/photo-cover.js';

const CONSENT_VERSION = 'website form v1';
const WORDS = ['', 'Bad', 'Poor', 'Okay', 'Good', 'Excellent'];

initSite();
const form = $('#storyForm');
const el = form.elements;
const photos = [
  photoPicker($('[data-photo="before"]'), { label: 'Before', name: 'before' }),
  photoPicker($('[data-photo="after"]'), { label: 'After', name: 'after' }),
];
let step = 1;

const wantsStory = () => el.has_story.value === 'true';
// People who only follow the content have no coaching transformation to add.
const skipsStory = () => ['follower', 'friend_family'].includes(el.relationship.value);
const shortName = (n) => { const p = n.trim().split(/\s+/).filter(Boolean); const cap = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase(); return !p.length ? 'Your name' : p.length === 1 ? cap(p[0]) : `${cap(p[0])} ${p[1][0].toUpperCase()}.`; };

function show(n, focus = true) {
  step = n;
  $$('[data-step]').forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
  $$('.stepper span').forEach((s, i) => s.classList.toggle('on', i < n));
  if (n === 3) syncPublic();
  if (focus) { $(`[data-step="${n}"] .step-title`).focus({ preventScroll: true }); form.scrollIntoView({ block: 'start' }); }
}

function syncPublic() {
  const pub = el.consent_public.value === 'true';
  $('[data-public]').hidden = !pub;
  $('[data-photo-consent]').hidden = !(wantsStory() && !skipsStory());
  if (!pub) return;
  setHTML($('[data-preview]'), reviewCard({ rating: Number(el.rating.value), body: el.feedback.value.trim(), display_name: el.is_anonymous.checked ? 'Anonymous' : shortName(el.name.value), relationship: el.relationship.value }));
}

function check(n) {
  const e = {};
  const num = (name, min, max, msg) => { const v = el[name].value; if (el[name].validity.badInput || (v !== '' && !(Number(v) >= min && Number(v) <= max))) e[name] = msg; };
  if (n === 1) {
    if (!el.rating.value) e.rating = 'Tap a star to rate your experience.';
    if (el.feedback.value.trim().length < 10) e.feedback = 'Write at least a sentence.';
    if (!el.is_anonymous.checked && el.name.value.trim().length < 2) e.name = 'Enter your name, or choose to stay anonymous.';
    if (el.email.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.email.value.trim())) e.email = 'Enter a valid email or leave it blank.';
  }
  if (n === 2 && wantsStory()) {
    if (!el.goal_category.value) e.goal_category = 'Choose what you worked on.';
    num('start_weight_kg', 30, 300, 'Weight must be between 30 and 300 kg.');
    num('end_weight_kg', 30, 300, 'Weight must be between 30 and 300 kg.');
    num('duration_weeks', 1, 260, 'Enter the number of weeks, from 1 to 260.');
  }
  if (n === 3) {
    if (!el.consent_public.value) e.consent_public = 'Choose who can see your review.';
    if (el.consent_public.value === 'true' && wantsStory() && !skipsStory() && !el.consent_photos.checked) e.consent_photos = 'Tick this so your numbers and photos can go on the website, or choose to keep everything private.';
  }
  return e;
}

// The phone's Back button goes back one step. The photos stay, because the page is never left.
if (history.state?.step) history.replaceState(null, '');
$$('[data-next]').forEach((b) => b.addEventListener('click', () => { if (!showErrors(form, check(step))) return; const n = step === 1 && skipsStory() ? 3 : step + 1; show(n); history.pushState({ step: n }, ''); }));
$$('[data-prev]').forEach((b) => b.addEventListener('click', () => { if (history.state?.step === step) history.back(); else { showErrors(form, {}); show(step === 3 && skipsStory() ? 1 : step - 1); } }));
window.addEventListener('popstate', () => { const n = history.state?.step || 1; if (n === step || $('[data-form-view]').hidden) return; clearErrors(form); show(n); });

// Words typed so far survive a reload or a closed tab. Photos are never stored.
const DRAFT = 'twp-review-draft';
form.addEventListener('input', () => { try { const d = formToObject(form); for (const k of Object.keys(d)) if (/^consent/.test(k) || typeof d[k] === 'object') delete d[k]; sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* private mode */ } });
form.addEventListener('change', (e) => {
  if (e.target.name === 'rating') $('[data-star-word]').textContent = WORDS[Number(el.rating.value)] || '';
  if (e.target.name === 'is_anonymous') $('[data-name-field]').hidden = el.is_anonymous.checked;
  if (e.target.name === 'has_story') $('[data-story]').hidden = !wantsStory();
  if (e.target.name === 'consent_public') syncPublic();
});

try {
  for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem(DRAFT) || '{}'))) {
    form.querySelectorAll(`[name="${CSS.escape(k)}"]`).forEach((x) => { if (x.type === 'radio') x.checked = x.value === v; else if (x.type === 'checkbox') x.checked = v === true; else if (x.type !== 'file') x.value = v; });
  }
  for (const n of ['rating', 'is_anonymous', 'has_story']) { const x = form.querySelector(`[name="${n}"]`); x?.dispatchEvent(new Event('change', { bubbles: true })); }
} catch { /* start empty */ }

// Fixing a field clears its message straight away.
form.addEventListener('input', (e) => {
  const slot = e.target.name && form.querySelector(`[data-error-for="${e.target.name}"]`);
  if (!slot?.textContent) return;
  slot.textContent = ''; $('[data-error-for="form"]').textContent = '';
  form.querySelectorAll(`[name="${e.target.name}"]`).forEach((x) => x.removeAttribute('aria-invalid'));
});

let pending = [];
async function sendPhotos(key) {
  const failed = [];
  for (const p of pending) { try { await uploadStoryPhoto(key, p.name, await p.blob()); } catch { failed.push(p); } }
  pending = failed;
  $('[data-photo-failed]').hidden = !failed.length;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  // Enter on an earlier step moves on instead of sending.
  if (step < 3) { $(`[data-step="${step}"] [data-next]`).click(); return; }
  if (!showErrors(form, check(3))) return;
  const story = wantsStory() && !skipsStory();
  const d = formToObject(form);
  if (d.is_anonymous) d.name = '';
  pending = story ? photos.filter((p) => p.has()) : [];
  const has = (n) => pending.some((p) => p.name === n);
  const p = { ...d, has_story: story, has_before: has('before'), has_after: has('after'), consent_version: CONSENT_VERSION };
  await busy(form.querySelector('[type="submit"]'), async () => {
    try {
      const res = await rpc('submit_story', { p });
      if (!res?.ok) {
        const errors = res?.errors || { form: 'Something went wrong. Please try again.' };
        const first = Object.keys(errors).find((k) => k !== 'form' && form.querySelector(`[data-error-for="${k}"]`));
        const at = first && form.querySelector(`[data-error-for="${first}"]`).closest('[data-step]');
        if (at) show(Number(at.dataset.step), false);
        showErrors(form, errors);
        return;
      }
      if (res.upload_key) await sendPhotos(res.upload_key);
      $('[data-photo-retry]').onclick = (ev) => busy(ev.currentTarget, () => sendPhotos(res.upload_key));
      $('[data-success-text]').textContent = d.consent_public === 'true'
        ? 'I will read it and publish it soon. Changed your mind? Message me any time and I will take it down.'
        : 'It stays private. I read every one, and it helps me coach better.';
      try { sessionStorage.removeItem(DRAFT); } catch { /* private mode */ }
      $('[data-form-view]').hidden = true;
      const v = $('[data-success-view]'); v.hidden = false; v.focus(); window.scrollTo({ top: 0 });
    } catch (err) { showErrors(form, { form: err.message }); }
  });
});
