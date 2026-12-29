// Google link, message wording, daily message and the AI helper.
import { route, go, q, supa, statusTag, store, touch } from './shell.js';
import { $, $$, html, raw, setHTML, toast, busy, timeAgo, confirmDialog, safeUrl, fmtNum } from '../lib/util.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { callCoachAI } from './drafts.js';

const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
const SAMPLE = { first_name: 'Asha', call_time: 'Monday, 4 January at 7:30 am IST', form_link: 'https://forms.gle/...', manage_link: `${location.origin}/book/?call=...`, weeks: '12' };
const fillIn = (t) => Object.entries(SAMPLE).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), t || '');

route('automation', async (view) => {
  const admin = store.ctx.profile.role === 'admin';
  const month = `${new Date().toISOString().slice(0, 7)}-01`;
  const [rows, link, ai, usage] = await Promise.all([
    q(supa.from('coach_settings').select('*')), admin ? supa.rpc('google_link_info').then((r) => r.data) : null,
    fetch(`${SUPABASE_URL}/functions/v1/ai-coach`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then((r) => r.json()).catch(() => ({})),
    q(supa.from('ai_usage').select('photos,chats').gte('day', month)),
  ]);
  const S = Object.fromEntries(rows.map((r) => [r.key, r.value])); const M = S.messages || {}; const A = S.ai || {}; const G = S.google || {}; const D = S.daily || {};
  const live = link?.last_seen && Date.now() - new Date(link.last_seen).getTime() < 30 * 60e3;
  const used = usage.reduce((s, u) => s + u.photos + u.chats, 0);
  const box = (name, on, text) => html`<label class="check"><input type="checkbox" name="${name}" ${on !== false ? raw('checked') : ''}> <span>${text}</span></label>`;
  setHTML(view, html`<div class="page-intro"><div><h2>Google and AI</h2><p>Connect your Gmail, Calendar and form, and set up the food helper.</p></div></div>
    <section class="panel"><div class="panel-head"><h3>Google link</h3>${live ? statusTag('active', 'Connected') : link?.last_seen ? statusTag('failed', `Last seen ${timeAgo(link.last_seen)}`) : statusTag('pending', 'Not connected yet')}</div>
      <p class="muted">A small script inside your own Google account does the work. It puts calls in your calendar with a Meet link, saves replies in Gmail drafts, sends the website's emails from your Gmail, copies your data to a private Sheet and brings in form replies.</p>
      ${live ? html`<p>${link.account ? html`Running in <b>${link.account}</b>. ` : ''}${safeUrl(link.sheet_url) ? html`<a href="${safeUrl(link.sheet_url)}" target="_blank" rel="noopener">Open your Google Sheet</a>` : ''}</p>` : ''}
      ${admin ? html`<details ${live ? '' : raw('open')}><summary style="cursor:pointer;font-weight:700">${live ? 'Set it up again' : 'Set it up (about 5 minutes, once)'}</summary>
        <ol class="setup-steps"><li>Log in to Google as <b>transformwithpratik@gmail.com</b>, then open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">a new Apps Script project</a>.</li>
          <li>Delete the code that is there. <button class="btn btn-primary btn-sm" type="button" data-copy-script>Copy the script</button> and paste it in.</li>
          <li>On the left, press <b>+</b> next to <b>Services</b>, choose <b>Google Calendar API</b> and press <b>Add</b>. This is what makes Meet links.</li>
          <li>Press the save icon. In the bar at the top choose <b>setup</b>, then press <b>Run</b>.</li>
          <li>Google asks for permission. Choose your account. It warns that the app is not verified, because it is your own private script. Press <b>Advanced</b>, then <b>Go to project</b>, then <b>Allow</b>.</li>
          <li>Come back here and refresh. It should say <b>Connected</b>.</li></ol>
        <p class="small muted">The script has a private key in it. Do not share or publish it. <button class="link-btn small" type="button" data-new-key>Make a new key</button> if it ever leaks, then paste the script again.</p></details>` : ''}
      <form class="form" data-save="google" style="margin-top:14px"><fieldset class="form" style="gap:10px"><legend class="sr-only">What the link does</legend>${box('calendar', G.calendar, 'Put calls in my calendar and invite the client')}${box('drafts', G.drafts, 'Save replies in my Gmail drafts')}${box('emails', G.emails, 'Send the website\'s emails from my Gmail (about 90 a day at most)')}</fieldset><div><button class="btn btn-ghost btn-sm" type="submit">Save</button></div></form></section>

    <form class="panel form" style="margin-top:16px" data-save="messages"><div class="panel-head"><h3>Reply wording</h3></div>
      <p class="muted small" style="margin:0">These words fill themselves in: {first_name}, {call_time}, {form_link}, {manage_link}, {weeks}.</p>
      <div class="field"><label for="ms-form">Assessment form link</label><input class="input" id="ms-form" name="form_url" type="url" value="${M.form_url || ''}"></div>
      ${[['intro', 'After someone books an intro call'], ['welcome', 'When someone becomes a client']].map(([k, l]) => html`<fieldset class="form"><legend>${l}</legend><div class="field"><label for="ms-${k}-s">Subject</label><input class="input" id="ms-${k}-s" name="${k}_subject" maxlength="150" value="${M[`${k}_subject`] || ''}"></div><div class="field"><label for="ms-${k}-b">Message</label><textarea class="input" id="ms-${k}-b" name="${k}_body" maxlength="6000" style="min-height:240px">${M[`${k}_body`] || ''}</textarea></div><div><button class="btn btn-quiet btn-sm" type="button" data-see="${k}">Preview</button></div><pre class="pre-wrap msg-preview" data-seen="${k}" hidden></pre></fieldset>`)}
      <div><button class="btn btn-primary btn-sm" type="submit">Save wording</button></div></form>

    <form class="panel form" style="margin-top:16px" data-save="daily"><div class="panel-head"><h3>Daily workout and food message</h3>${D.enabled ? statusTag('active', 'On') : statusTag('draft', 'Off')}</div>
      <p class="muted" style="margin:0">Each active client with a published plan gets today's workout and meals by email. They can turn it off in their profile. To send it on WhatsApp instead, open <a href="#today">Today's messages</a> and tap once per client.</p>
      <label class="check"><input type="checkbox" name="enabled" ${D.enabled ? raw('checked') : ''}> <span>Send it every day</span></label>
      <div class="field" style="max-width:220px"><label for="dl-h">Time</label><select class="input" id="dl-h" name="hour">${[5, 6, 7, 8, 9, 20, 21].map((h) => html`<option value="${h}" ${h === (D.hour ?? 6) ? raw('selected') : ''}>${hourName(h)}</option>`)}</select></div>
      ${live || !D.enabled ? '' : html`<p class="notice warn">Emails need the Google link above, or an email service, to go out.</p>`}
      <div><button class="btn btn-primary btn-sm" type="submit">Save</button></div></form>

    <form class="panel form" style="margin-top:16px" data-save="ai"><div class="panel-head"><h3>Food helper and plan drafts</h3>${ai.configured ? statusTag('active', 'Gemini key added') : statusTag('pending', 'Needs your Gemini key')}</div>
      <p class="muted" style="margin:0">Clients can photograph a meal for rough macros and ask food questions. It also writes the first plan from your form.</p>
      ${ai.configured ? '' : html`<ol class="setup-steps"><li>In <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>, turn on billing for your project. On the free tier, Google may use what clients send, and people may read it, so it must not be used for client data.</li><li>Create a key. Never paste it in chat or on the website.</li><li>Open <a href="https://supabase.com/dashboard/project/trerqtscrsrlcfsnfetn/functions/secrets" target="_blank" rel="noopener">Supabase, Edge Function secrets</a>. Add one called <b>GEMINI_API_KEY</b>, paste the key and save.</li><li>Set a monthly budget alert in Google Cloud Billing, then refresh this page.</li></ol>`}
      <label class="check"><input type="checkbox" name="enabled" ${A.enabled !== false ? raw('checked') : ''}> <span>Clients can use the food helper</span></label>
      <div class="form-row four"><div class="field"><label for="ai-p">Photos per client a day</label><input class="input" id="ai-p" name="photos_per_day" type="number" min="0" max="50" value="${A.photos_per_day ?? 8}"></div><div class="field"><label for="ai-c">Questions per client a day</label><input class="input" id="ai-c" name="chats_per_day" type="number" min="0" max="200" value="${A.chats_per_day ?? 30}"></div><div class="field"><label for="ai-m">Total uses a month</label><input class="input" id="ai-m" name="per_month" type="number" min="0" max="100000" value="${A.per_month ?? 3000}"></div>
        <div class="field"><label for="ai-model">Gemini model</label><select class="input" id="ai-model" name="model"><option value="">Latest Flash (recommended)</option>${A.model ? html`<option value="${A.model}" selected>${A.model}</option>` : ''}</select></div></div>
      <p class="small muted" style="margin:0">${fmtNum(used)} use${used === 1 ? '' : 's'} so far this month. When the monthly total is reached, the helper pauses until next month.</p>
      <div><button class="btn btn-primary btn-sm" type="submit">Save</button></div></form>`);

  $$('form[data-save]', view).forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault(); const key = f.dataset.save; const value = { ...(S[key] || {}) };
    for (const el of f.elements) if (el.name) value[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' || el.name === 'hour' ? Number(el.value) : el.value.trim();
    const blank = key === 'ai' && ['photos_per_day', 'chats_per_day', 'per_month'].some((k) => f.elements[k].value === '' || Number(f.elements[k].value) < 0);
    if (blank) { toast('Fill in all three limits. Use 0 to switch one off.', 'error'); touch(f); return; }
    if (key === 'messages' && !/^https:\/\//.test(value.form_url)) { toast('The form link must start with https://', 'error'); return; }
    busy(f.querySelector('[type=submit]'), async () => { try { await q(supa.from('coach_settings').upsert({ key, value, updated_at: new Date().toISOString() })); S[key] = value; toast('Saved.'); if (key === 'daily') go('automation'); } catch (err) { toast(err.message, 'error'); } });
  }));
  view.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.see) { const f = b.closest('form').elements; const p = $(`[data-seen="${b.dataset.see}"]`, view); p.textContent = `${fillIn(f[`${b.dataset.see}_subject`].value)}\n\n${fillIn(f[`${b.dataset.see}_body`].value)}`; p.hidden = false; }
    if ('copyScript' in b.dataset) busy(b, async () => { try { const src = await fetch('/google/Code.gs').then((r) => { if (!r.ok) throw new Error('Could not load the script.'); return r.text(); }); await navigator.clipboard.writeText(src.replace('@@URL@@', SUPABASE_URL).replace('@@ANON@@', SUPABASE_ANON_KEY).replace('@@KEY@@', link.key)); toast('Script copied, with your key in it.'); } catch (err) { toast(err.message, 'error'); } });
    if ('newKey' in b.dataset && await confirmDialog({ title: 'Make a new key?', body: 'The script you have now stops working until you copy and paste it again.', confirm: 'Make a new key' })) { await q(supa.rpc('google_link_info', { p_new_key: true })); toast('New key ready. Copy the script again.'); go('automation'); }
  };
  if (ai.configured) callCoachAI({ action: 'models' }).then((r) => { const sel = $('#ai-model', view); if (!sel) return; (r.models || []).filter((m) => m.id !== A.model).forEach((m) => sel.append(new Option(m.name || m.id, m.id))); if (r.error) toast(`Gemini says: ${r.error}`, 'error'); }).catch(() => {});
});
