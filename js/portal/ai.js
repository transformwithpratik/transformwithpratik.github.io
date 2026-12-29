// The food helper: agreement, meal photos to macros, and the call to the server. The Gemini key never reaches the browser.
import { supa, q } from '../lib/supabase.js';
import { openModal } from '../lib/portal.js';
import { $, $$, html, raw, setHTML, fmtNum, ymd, label, LABELS, numOrNull, toast } from '../lib/util.js';
import { icon } from '../lib/icons.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

export const NOTICE_VERSION = '2026-12';
export const guessMeal = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner'; };

const endpoint = `${SUPABASE_URL}/functions/v1/ai-coach`;
let ready;
// Is the helper set up? Remembered for the page, so the buttons only show when they work.
export const helperReady = () => (ready ||= fetch(endpoint, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then((r) => r.json()).then((j) => !!j.configured).catch(() => false));

export async function askHelper(body) {
  const { data: { session } } = await supa.auth.getSession();
  let res;
  try { res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session?.access_token || ''}` }, body: JSON.stringify(body) }); } catch { throw new Error('No connection. Check your internet and try again.'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'The food helper is not answering. Please try again.');
  return j;
}

export const hasAgreed = async (uid) => !!(await q(supa.from('ai_consents').select('version').eq('client_id', uid).maybeSingle()));
export const noticeText = html`<p>The food helper uses <b>Google Gemini</b>, an AI service. When you use it, these go to Google to get an answer: your question or meal photo, today's food log, your targets, meal plan, food preference and goal. Your name, email and phone number are not sent.</p>
  <ul class="tight"><li>Its numbers are rough estimates and can be wrong.</li><li>It is not a doctor. Pratik sets your plan, not the AI.</li><li>Pratik can read your chat. Meal photos you check are not stored.</li><li>You can delete your chat at any time.</li></ul>`;

// Resolves true once the person has agreed. Asks only once.
export async function ensureAgreed(uid) {
  if (await hasAgreed(uid)) return true;
  return new Promise((resolve) => {
    let ok = false;
    const { dialog } = openModal({
      title: 'Before you use the food helper',
      body: html`${noticeText}<label class="check"><input type="checkbox" name="agree"> <span>I am 18 or older and I agree to this</span></label>`,
      submit: 'Agree and continue',
      onSubmit: async (f) => {
        if (!f.elements.agree.checked) throw new Error('Tick the box to continue, or press Cancel.');
        await q(supa.from('ai_consents').upsert({ client_id: uid, version: NOTICE_VERSION })); ok = true;
      },
    });
    new MutationObserver((_, o) => { if (!dialog.isConnected) { o.disconnect(); resolve(ok); } }).observe(dialog.parentNode, { childList: true });
  });
}

// Always re-encodes, so location and camera details inside the photo are dropped before it leaves the phone.
async function toJpeg(file, side = 1024) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('This photo type cannot be read here. Try a JPG, PNG or a screenshot.'); }
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

// Photo to macros: choose a photo, check the numbers, save to the food log.
export async function photoLog({ uid, date = ymd(), onSaved }) {
  if (!(await ensureAgreed(uid))) return;
  let items = null; let image = '';
  const { form, dialog } = openModal({
    title: 'Macros from a photo', wide: true, submit: 'Work out the macros',
    body: html`<div data-ph-step><div class="field"><label class="photo-drop" for="ph-file"><span data-ph-empty>${raw(icon('camera'))}<b>Take or choose a photo</b><span class="muted small">The whole plate, from above, in good light</span></span><img data-ph-img alt="Your meal" hidden></label><input class="sr-only" id="ph-file" name="photo" type="file" accept="image/*"></div>
      <div class="field"><label for="ph-note">Anything the photo does not show? <span class="muted">(optional)</span></label><input class="input" id="ph-note" name="note" maxlength="200" placeholder="2 tsp ghee, low-fat paneer"></div></div><div data-ph-result aria-live="polite"></div>`,
    onSubmit: async (f) => {
      if (!items) {
        if (!image) throw new Error('Choose a photo first.');
        $('[data-error-for="form"]', f).textContent = '';
        const r = await askHelper({ action: 'photo', image: image.split(',')[1], note: f.elements.note.value.trim() });
        if (!r.items.length) throw new Error(r.notes || 'No food was found in that photo. Try another one.');
        items = r.items; showItems(r); return false;
      }
      const rows = $$('[data-pi]', f).filter((x) => $('[name=use]', x).checked).map((x) => { const v = (k) => numOrNull($(`[name=${k}]`, x).value); const it = items[x.dataset.pi]; return { client_id: uid, log_date: date, meal: f.elements.meal.value, food_name: $('[name=name]', x).value.trim().slice(0, 120), quantity: it.grams || null, unit: it.grams ? 'g' : null, calories: v('calories'), protein_g: v('protein_g'), carbs_g: v('carbs_g'), fat_g: v('fat_g'), fiber_g: it.fiber_g || null, notes: 'Estimated from a photo' }; });
      if (!rows.length) throw new Error('Keep at least one food ticked.');
      if (rows.some((r) => !r.food_name || r.calories == null)) throw new Error('Each food needs a name and calories.');
      await q(supa.from('food_logs').insert(rows));
      toast(`Added ${rows.length} item${rows.length > 1 ? 's' : ''} to your log`); onSaved?.();
    },
  });
  form.elements.photo.addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return; const err = $('[data-error-for="form"]', form);
    try { image = await toJpeg(file); err.textContent = ''; const im = $('[data-ph-img]', form); im.src = image; im.hidden = false; $('[data-ph-empty]', form).hidden = true; } catch (x) { image = ''; err.textContent = x.message; }
  });
  function showItems(r) {
    $('[data-ph-step]', form).hidden = true;
    setHTML($('[data-ph-result]', form), html`<div class="ph-head"><img src="${image}" alt="Your meal"><div><p class="ph-total" data-ph-total></p><p class="small muted">${{ low: 'Low confidence, so check these numbers.', medium: 'A fair estimate. Change anything that looks off.', high: 'A good estimate. Change anything that looks off.' }[r.confidence]}${r.notes ? ` ${r.notes}` : ''}</p></div></div>
      <div class="field" style="max-width:220px"><label for="ph-meal">Meal</label><select class="input" id="ph-meal" name="meal">${Object.keys(LABELS.meal).map((m) => html`<option value="${m}" ${m === guessMeal() ? raw('selected') : ''}>${label('meal', m)}</option>`)}</select></div>
      ${r.items.map((it, i) => html`<fieldset class="ph-item" data-pi="${i}"><legend class="sr-only">${it.name}</legend><label class="check"><input type="checkbox" name="use" checked> <span class="sr-only">Include ${it.name}</span></label><div class="grow"><input class="input" name="name" value="${it.name}" aria-label="Food" maxlength="120"><p class="small muted">${it.quantity}${it.grams ? `, about ${it.grams} g` : ''}</p>
        <div class="ph-nums">${[['calories', 'kcal', 5000], ['protein_g', 'Protein', 500], ['carbs_g', 'Carbs', 1000], ['fat_g', 'Fat', 500]].map(([k, n, m]) => html`<label><span>${n}</span><input class="input" name="${k}" type="number" inputmode="decimal" min="0" max="${m}" step="any" value="${it[k]}"></label>`)}</div></div></fieldset>`)}`);
    const total = () => { const s = { calories: 0, protein_g: 0 }; $$('[data-pi]', form).forEach((x) => { if ($('[name=use]', x).checked) for (const k in s) s[k] += Number($(`[name=${k}]`, x).value) || 0; }); $('[data-ph-total]', form).textContent = `About ${fmtNum(s.calories)} kcal and ${fmtNum(s.protein_g)} g protein`; };
    form.addEventListener('input', total); total();
    $('[data-submit]', form).textContent = 'Add to my log'; $('h2', dialog).textContent = 'Check and add';
  }
}
