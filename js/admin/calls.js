// Calls: upcoming bookings, replies ready to send, opening hours and blocked times. Plus today's messages for clients.
import { route, go, q, supa, statusTag, refreshCounts, touch } from './shell.js';
import { $, $$, html, raw, setHTML, toast, busy, confirmDialog, waLink, fmtDateTime, ymd, safeUrl } from '../lib/util.js';
import { icon } from '../lib/icons.js';

const IST = { timeZone: 'Asia/Kolkata' };
const when = (s) => `${new Date(s).toLocaleDateString('en-IN', { ...IST, weekday: 'short', day: 'numeric', month: 'short' })}, ${new Date(s).toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`;
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STATE = { booked: ['active', 'Booked'], cancelled: ['rejected', 'Cancelled'], done: ['reviewed', 'Done'], no_show: ['failed', 'Did not join'] };

let kept = null; // hours typed but not saved, while another part of the page is saved
route('calls', async (view) => {
  const [calls, drafts, setting, busyRows] = await Promise.all([
    q(supa.from('calls').select('*').order('start_at', { ascending: false }).limit(200)),
    q(supa.from('message_drafts').select('*').neq('status', 'dismissed').order('created_at', { ascending: false }).limit(12)),
    q(supa.from('site_settings').select('value').eq('key', 'booking').maybeSingle()),
    q(supa.from('busy_times').select('*').eq('source', 'manual').gte('end_at', new Date().toISOString()).order('start_at')),
  ]);
  const now = Date.now(); const draft = kept; kept = null; const B = structuredClone(draft || setting?.value || {}); B.windows ||= [];
  const up = calls.filter((c) => c.status === 'booked' && new Date(c.end_at) > now).reverse();
  const open = calls.filter((c) => c.status === 'booked' && !up.includes(c));
  const past = calls.filter((c) => !up.includes(c) && !open.includes(c)).slice(0, 25);
  const link = `${location.origin}/book/`;
  const row = (c, live) => html`<div class="row call-row"><div class="grow"><b>${when(c.start_at)}</b><span>${c.name} · ${c.title}</span></div><div class="cluster">
    ${live ? html`${safeUrl(c.meet_url) ? html`<a class="btn btn-primary btn-sm" href="${safeUrl(c.meet_url)}" target="_blank" rel="noopener">Join</a>` : ''}${waLink(c.whatsapp) ? html`<a class="btn btn-ghost btn-sm" href="${waLink(c.whatsapp, `Hi ${c.name.split(' ')[0]}, this is Pratik. Looking forward to our call on ${when(c.start_at)}.`)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}` : ''}
    ${c.lead_id ? html`<a class="btn btn-quiet btn-sm" href="#lead/${c.lead_id}">Details</a>` : ''}
    ${live ? html`${c.manage_key ? html`<a class="btn btn-quiet btn-sm" href="/book/?call=${c.manage_key}" target="_blank" rel="noopener">Move</a>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-cancel="${c.id}">Cancel</button>` : c.status === 'booked' ? html`<button class="btn btn-ghost btn-sm" type="button" data-mark="done" data-id="${c.id}">We spoke</button><button class="btn btn-quiet btn-sm" type="button" data-mark="no_show" data-id="${c.id}">Did not join</button>` : html`${statusTag(...STATE[c.status])}${c.status === 'cancelled' ? '' : html`<button class="btn btn-quiet btn-sm" type="button" data-mark="booked" data-id="${c.id}">Undo</button>`}`}</div></div>`;

  setHTML(view, html`<div class="page-intro"><div><h2>Calls</h2><p>${up.length ? `${up.length} coming up` : 'Nothing booked yet'}</p></div><div class="cluster"><button class="btn btn-ghost btn-sm" type="button" data-copy="${link}">${raw(icon('copy'))} Copy booking link</button><a class="btn btn-quiet btn-sm" href="/book/" target="_blank" rel="noopener">See the page</a></div></div>
    <section class="panel"><div class="panel-head"><h3>Coming up</h3></div>${up.length ? html`<div class="rows">${up.map((c) => row(c, true))}</div>` : html`<p class="muted" style="margin:0">Share your booking link in your Instagram bio and DMs. New calls show up here and in your calendar.</p>`}</section>
    ${open.length ? html`<section class="panel" style="margin-top:16px"><div class="panel-head"><h3>How did these go?</h3></div><div class="rows">${open.map((c) => row(c, false))}</div></section>` : ''}
    ${drafts.length ? html`<section class="panel" style="margin-top:16px"><div class="panel-head"><h3>Replies ready to send</h3></div><p class="muted small">These are also saved as drafts in Gmail once the Google link is on. <a href="#automation">Edit the wording</a></p><div class="rows">${drafts.map((d) => html`<details class="row draft-row"><summary><b>${d.subject}</b><span class="small muted">${d.to_email} · ${d.status === 'in_gmail' ? 'in your Gmail drafts' : 'waiting'}</span></summary><pre class="pre-wrap">${d.body}</pre><div class="cluster"><button class="btn btn-ghost btn-sm" type="button" data-copy-draft="${d.id}">Copy text</button><a class="btn btn-ghost btn-sm" href="mailto:${d.to_email}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}">Open in mail</a><button class="btn btn-quiet btn-sm" type="button" data-dismiss="${d.id}">Hide</button></div></details>`)}</div></section>` : ''}

    <form class="panel form" data-hours style="margin-top:16px"><div class="panel-head"><h3>When people can book</h3><label class="check"><input type="checkbox" name="enabled" ${B.enabled !== false ? raw('checked') : ''}> <span>Booking is open</span></label></div>
      <div data-windows class="form"></div><div><button class="btn btn-ghost btn-sm" type="button" data-add-window>${raw(icon('plus'))} Add hours</button></div>
      <div class="form-row three"><div class="field"><label for="bk-min">Call length</label><select class="input" id="bk-min" name="slot_minutes">${[15, 20, 30, 45, 60].map((m) => html`<option value="${m}" ${m === (B.slot_minutes || 30) ? raw('selected') : ''}>${m} minutes</option>`)}</select></div>
        <div class="field"><label for="bk-notice">Notice you need</label><select class="input" id="bk-notice" name="notice_hours">${[[1, '1 hour'], [2, '2 hours'], [4, '4 hours'], [12, '12 hours'], [24, '1 day'], [48, '2 days']].map(([v, l]) => html`<option value="${v}" ${v === (B.notice_hours ?? 4) ? raw('selected') : ''}>${l}</option>`)}</select></div>
        <div class="field"><label for="bk-ahead">How far ahead</label><select class="input" id="bk-ahead" name="days_ahead">${[[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [30, '1 month']].map(([v, l]) => html`<option value="${v}" ${v === (B.days_ahead || 14) ? raw('selected') : ''}>${l}</option>`)}</select></div></div>
      <fieldset><legend>What people are booking</legend><div class="choices"><label class="choice"><input type="radio" name="mode" value="intro" ${B.mode !== 'paid' ? raw('checked') : ''}><span>Free intro call</span></label><label class="choice"><input type="radio" name="mode" value="paid" ${B.mode === 'paid' ? raw('checked') : ''}><span>Paid clients only</span></label></div><p class="hint" data-mode-hint style="margin-top:8px"></p></fieldset>
      <div class="form-row"><div class="field"><label for="bk-title">Name shown to people</label><input class="input" id="bk-title" name="title" maxlength="60"></div><div class="field"><label for="bk-price">Price <span class="muted">(blank if free)</span></label><input class="input" id="bk-price" name="price" maxlength="40" placeholder="₹999"></div></div>
      <div class="field"><label for="bk-note">Short note on the booking page</label><input class="input" id="bk-note" name="note" maxlength="200"></div>
      <p class="field-error" data-hours-error role="alert"></p><div><button class="btn btn-primary btn-sm" type="submit">Save</button></div></form>

    <section class="panel" style="margin-top:16px"><div class="panel-head"><h3>Block a time</h3></div><p class="muted small">For a holiday, a trip or a busy evening. Events in your Google Calendar block times by themselves once the Google link is on.</p>
      <form class="form-row block-form" data-block data-noguard novalidate><div class="field"><label for="bl-day">Day</label><input class="input" id="bl-day" name="day" type="date" min="${ymd()}" required></div><div class="field"><label for="bl-to">Until (day)</label><input class="input" id="bl-to" name="to" type="date" min="${ymd()}"></div><div class="field"><label for="bl-a">From</label><input class="input" id="bl-a" name="a" type="time" value="00:00"></div><div class="field"><label for="bl-b">To</label><input class="input" id="bl-b" name="b" type="time" value="23:59"></div><div class="field"><span class="label" aria-hidden="true">&nbsp;</span><button class="btn btn-ghost" type="submit">Block</button></div></form>
      ${busyRows.length ? html`<div class="rows" style="margin-top:14px">${busyRows.map((b) => html`<div class="row"><div class="grow"><b>${when(b.start_at)}</b><span>until ${when(b.end_at)}</span></div><button class="btn btn-quiet btn-sm" type="button" data-unblock="${b.id}">Open again</button></div>`)}</div>` : ''}</section>
    ${past.length ? html`<details class="panel" style="margin-top:16px"><summary style="cursor:pointer;font-weight:700">Earlier and cancelled</summary><div class="rows" style="margin-top:14px">${past.map((c) => row(c, false))}</div></details>` : ''}`);

  // ---- hours
  const f = $('[data-hours]', view); const E = f.elements;
  const drawWindows = () => setHTML($('[data-windows]', f), B.windows.map((w, i) => html`<fieldset class="ed-block" data-w="${i}"><legend class="sr-only">Hours ${i + 1}</legend><div class="ed-row"><div class="day-toggles">${DAY.map((n, k) => html`<label class="choice mini"><input type="checkbox" value="${k + 1}" ${w.days.map(Number).includes(k + 1) ? raw('checked') : ''}><span>${n}</span></label>`)}</div>
    <input class="input ed-time" type="time" step="900" data-a value="${w.start}" aria-label="From"><span aria-hidden="true">to</span><input class="input ed-time" type="time" step="900" data-b value="${w.end}" aria-label="To"><button class="icon-btn" type="button" data-rm-w="${i}"><span class="sr-only">Remove these hours</span>${raw(icon('trash'))}</button></div></fieldset>`));
  const readWindows = () => { B.windows = $$('[data-w]', f).map((x) => ({ days: $$('input[type=checkbox]:checked', x).map((c) => Number(c.value)), start: $('[data-a]', x).value, end: $('[data-b]', x).value })); };
  let mode = B.mode === 'paid' ? 'paid' : 'intro';
  const defaults = { intro: { title: 'Free intro call', price: '', note: '' }, paid: { title: 'Coaching call', price: '', note: '' } };
  const loadMode = () => { const m = { ...defaults[mode], ...(B[mode] || {}) }; E.title.value = m.title; E.price.value = m.price; E.note.value = m.note; $('[data-mode-hint]', f).textContent = mode === 'paid' ? 'After booking, your "Welcome aboard" message is drafted. The page asks for payment only through the note below, so add how to pay.' : 'After booking, a short note with your form link is drafted. "Welcome aboard" is drafted when you convert them to a client.'; };
  const keepMode = () => { B[mode] = { title: E.title.value.trim() || defaults[mode].title, price: E.price.value.trim(), note: E.note.value.trim() }; };
  drawWindows(); loadMode();
  if (draft) touch(f);
  // Other buttons on this page redraw it, so anything typed here is carried over.
  const keep = () => { if (f.dataset.unsaved) { readWindows(); keepMode(); kept = { ...B, enabled: E.enabled.checked, mode, slot_minutes: Number(E.slot_minutes.value), notice_hours: Number(E.notice_hours.value), days_ahead: Number(E.days_ahead.value) }; delete f.dataset.unsaved; } };
  const again = () => { keep(); go('calls'); };
  $('[data-add-window]', f).addEventListener('click', () => { readWindows(); B.windows.push({ days: [1, 2, 3, 4, 5], start: '18:00', end: '19:00' }); drawWindows(); touch(f); });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-rm-w]'); if (b) { readWindows(); B.windows.splice(b.dataset.rmW, 1); drawWindows(); touch(f); } });
  $$('[name=mode]', f).forEach((r) => r.addEventListener('change', () => { keepMode(); mode = r.value; loadMode(); }));
  f.addEventListener('submit', (e) => {
    e.preventDefault(); readWindows(); keepMode();
    const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); const len = Number(E.slot_minutes.value);
    const bad = B.windows.some((w) => !w.days.length || !w.start || !w.end || w.end <= w.start) ? 'Each row needs at least one day, and an end time after the start.' : B.windows.some((w) => mins(w.end) - mins(w.start) < len) ? `A ${len}-minute call does not fit in one of your rows. Make the row longer or the calls shorter.` : E.enabled.checked && !B.windows.length ? 'Add at least one row of hours, or untick "Booking is open".' : '';
    $('[data-hours-error]', f).textContent = bad; if (bad) { touch(f); return; }
    const value = { ...B, enabled: E.enabled.checked, mode, slot_minutes: Number(E.slot_minutes.value), notice_hours: Number(E.notice_hours.value), days_ahead: Number(E.days_ahead.value) };
    busy(f.querySelector('[type=submit]'), async () => { try { await q(supa.from('site_settings').upsert({ key: 'booking', value, updated_at: new Date().toISOString() })); toast('Saved. The booking page uses these hours now.'); } catch (err) { toast(err.message, 'error'); } });
  });

  // ---- block a time
  $('[data-block]', view).addEventListener('submit', (e) => {
    e.preventDefault(); const x = e.target.elements; if (!x.day.value) { toast('Choose a day.', 'error'); return; }
    const start = new Date(`${x.day.value}T${x.a.value || '00:00'}:00+05:30`); const end = new Date(`${x.to.value || x.day.value}T${x.b.value || '23:59'}:00+05:30`);
    if (!(end > start)) { toast('The end must be after the start.', 'error'); return; }
    busy(e.target.querySelector('button'), async () => { try { await q(supa.from('busy_times').insert({ start_at: start.toISOString(), end_at: end.toISOString(), source: 'manual' })); const hit = up.filter((c) => new Date(c.start_at) < end && new Date(c.end_at) > start); toast(hit.length ? `Blocked. You still have ${hit.length} call${hit.length > 1 ? 's' : ''} booked in that time.` : 'Blocked.'); again(); } catch (err) { toast(err.message, 'error'); } });
  });

  // ---- buttons
  view.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    try {
      if (D.copy) { await navigator.clipboard.writeText(D.copy); toast('Booking link copied.'); }
      if (D.copyDraft) { await navigator.clipboard.writeText(drafts.find((d) => d.id === D.copyDraft).body); toast('Copied.'); }
      if (D.dismiss) { await q(supa.from('message_drafts').update({ status: 'dismissed' }).eq('id', D.dismiss)); again(); }
      if (D.unblock) { await q(supa.from('busy_times').delete().eq('id', D.unblock)); again(); }
      if (D.mark) { await q(supa.from('calls').update({ status: D.mark }).eq('id', D.id)); refreshCounts(); again(); }
      if (D.cancel) { const c = calls.find((x) => x.id === D.cancel); if (!(await confirmDialog({ title: `Cancel the call with ${c.name}?`, body: `${when(c.start_at)}. They get an email and can pick another time.`, confirm: 'Cancel the call', cancel: 'Keep it' }))) return; await q(supa.from('calls').update({ status: 'cancelled', cancelled_by: 'coach' }).eq('id', c.id)); toast('Cancelled.'); refreshCounts(); again(); }
    } catch (err) { toast(err.message, 'error'); }
  };
});

// ------------------------------------------------------------------ Today's messages
export function dailyText(name, p) {
  const first = (name || '').split(' ')[0]; const s = p.session;
  const lines = [`Hi ${first}, here is ${p.day}.`];
  if (s) lines.push('', `*Workout: ${s.focus || s.name}*`, ...(s.exercises || []).map((x) => `• ${x.name}${x.sets ? `, ${x.sets} x ${x.reps}` : x.notes ? `, ${x.notes}` : ''}`));
  else if (p.has_workouts) lines.push('', p.dated ? `*Rest day.* Aim for ${Number(p.steps).toLocaleString('en-IN')} steps.` : 'Do the next session in your training plan.');
  if (p.meals?.length) lines.push('', `*Food${p.calories ? `: about ${p.calories} kcal` : ''}${p.protein_g ? `, ${p.protein_g} g protein` : ''}*`, ...p.meals.map((m) => `• ${m.name}: ${(m.items || []).map((i) => `${i.food}${i.quantity ? ` (${i.quantity})` : ''}`).join(', ')}`));
  lines.push('', `Your full plan: ${location.origin}/portal/plan/`);
  return lines.join('\n');
}
route('today', async (view) => {
  const [list, daily] = await Promise.all([q(supa.rpc('daily_messages')), q(supa.from('coach_settings').select('value').eq('key', 'daily').maybeSingle())]);
  const rows = (list || []); const on = daily?.value?.enabled; const h = daily?.value?.hour ?? 6;
  setHTML(view, html`<div class="page-intro"><div><h2>Today's messages</h2><p>${on ? `Emails go out at ${h % 12 || 12} ${h < 12 ? 'am' : 'pm'} every day.` : 'The daily email is off.'} <a href="#automation">Change</a></p></div></div>
    ${rows.length ? html`<div class="rows">${rows.map((c) => (c.plan ? html`<details class="row draft-row"><summary><b>${c.name || 'Client'}</b><span class="small muted">${c.plan.session ? c.plan.session.focus || c.plan.session.name : c.plan.dated ? 'Rest day' : 'Plan has no weekdays set'}${c.daily_message ? '' : ' · turned the email off'}</span></summary><pre class="pre-wrap">${dailyText(c.name, c.plan)}</pre><div class="cluster">${waLink(c.phone) ? html`<a class="btn btn-primary btn-sm" href="${waLink(c.phone, dailyText(c.name, c.plan))}" target="_blank" rel="noopener">${raw(icon('whatsapp'))} Send on WhatsApp</a>` : html`<a class="btn btn-ghost btn-sm" href="#client/${c.id}/profile">Add a phone number</a>`}<button class="btn btn-ghost btn-sm" type="button" data-copy="${c.id}">Copy text</button></div></details>`
    : html`<div class="row"><div class="grow"><b>${c.name || 'Client'}</b><span>No plan yet, so there is nothing to send.</span></div><a class="btn btn-quiet btn-sm" href="#client/${c.id}/plan">Add a plan</a></div>`))}</div>` : html`<div class="empty"><h3>No active clients</h3><p>Approve a client and publish their plan to see today's message here.</p></div>`}`);
  view.onclick = async (e) => { const b = e.target.closest('[data-copy]'); if (!b) return; const c = rows.find((x) => x.id === b.dataset.copy); await navigator.clipboard.writeText(dailyText(c.name, c.plan)); toast('Copied.'); };
});
