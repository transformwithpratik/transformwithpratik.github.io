// Food chat: "I ate this, what next?" answered with today's targets and food log.
import { mountPortal, loadPlans } from '../lib/portal.js';
import { supa, q } from '../lib/supabase.js';
import { $, html, raw, setHTML, fmtNum, ymd, toast, confirmDialog, busy } from '../lib/util.js';
import { sumMacros } from '../lib/calc.js';
import { icon } from '../lib/icons.js';
import { targetsOf } from './data.js';
import { askHelper, hasAgreed, helperReady, noticeText, photoLog, NOTICE_VERSION } from './ai.js';

const ctx = await mountPortal({ active: 'ask', title: 'Food helper' });
if (ctx) start(ctx).catch((err) => setHTML(ctx.content, html`<div class="notice danger">Could not load the food helper. ${err.message}</div>`));

const IDEAS = ['What should I eat next to hit my protein?', 'I ate out for lunch. How do I manage the rest of today?', 'Give me a quick high-protein snack.', 'I am still hungry after dinner. What can I have?'];
// Plain text to paragraphs and lists. Everything is escaped by html``.
function bubble(text) {
  const out = []; let list = null;
  for (const line of String(text).split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^[-*•]\s+(.*)/); const clean = (m ? m[1] : line).replace(/\*\*(.+?)\*\*/g, '$1');
    if (m) { if (!list) { list = []; out.push(list); } list.push(clean); } else { list = null; out.push(clean); }
  }
  return out.map((x) => (Array.isArray(x) ? html`<ul>${x.map((i) => html`<li>${i}</li>`)}</ul>` : html`<p>${x}</p>`));
}

async function start({ user, content }) {
  const [ready, agreed] = await Promise.all([helperReady(), hasAgreed(user.id)]);
  if (!ready) { setHTML(content, html`<div class="empty"><h3>The food helper is not on yet</h3><p>You can log food by hand for now, and message Pratik with questions.</p><p><a class="btn btn-primary" href="/portal/logs/#food">Open my food log</a></p></div>`); return; }
  if (!agreed) {
    setHTML(content, html`<section class="panel" style="max-width:640px"><h2 style="font-size:1.5rem">Ask what to eat, any time of day</h2><p class="muted">Tell it what you ate, or send a photo, and it helps you plan the rest of your day around your own targets.</p>${noticeText}
      <form class="form" data-agree style="margin-top:18px"><label class="check"><input type="checkbox" name="agree"> <span>I am 18 or older and I agree to this</span></label><p class="field-error" data-err role="alert"></p><div><button class="btn btn-primary" type="submit">Start</button></div></form></section>`);
    $('[data-agree]').addEventListener('submit', (e) => { e.preventDefault(); if (!e.target.elements.agree.checked) { $('[data-err]').textContent = 'Tick the box to continue.'; return; } busy(e.target.querySelector('button'), async () => { try { await q(supa.from('ai_consents').upsert({ client_id: user.id, version: NOTICE_VERSION })); start({ user, content }); } catch (err) { $('[data-err]').textContent = err.message; } }); });
    return;
  }
  const [plans, past] = await Promise.all([loadPlans(user.id), q(supa.from('ai_messages').select('id,role,body').eq('client_id', user.id).order('id', { ascending: false }).limit(40))]);
  const t = targetsOf(plans.targets); const msgs = past.reverse();
  setHTML(content, html`<div class="chat-wrap"><div class="chat-day" data-day></div>
    <div class="chat-log" data-log role="log" aria-live="polite" aria-label="Chat"></div>
    <form class="chat-box" data-ask><button class="icon-btn" type="button" data-photo><span class="sr-only">Macros from a photo</span>${raw(icon('camera'))}</button><textarea class="input" name="message" rows="1" maxlength="1000" placeholder="I had 2 parathas" aria-label="Your question"></textarea><button class="icon-btn send" type="submit"><span class="sr-only">Send</span>${raw(icon('send'))}</button></form>
    <p class="small muted chat-foot">AI estimates can be wrong. For health questions, ask your doctor. <button class="link-btn small" type="button" data-clear>Delete chat</button></p></div>`);
  const log = $('[data-log]'); const f = $('[data-ask]'); const box = f.elements.message;
  const day = async () => {
    const rows = await q(supa.from('food_logs').select('calories,protein_g,carbs_g,fat_g').eq('client_id', user.id).eq('log_date', ymd())); const s = sumMacros(rows);
    const cell = (v, target, n, u) => html`<div><b>${fmtNum(v)}${u}</b><span>${n}${target ? ` of ${fmtNum(target)}` : ''}</span>${target ? html`<div class="progress ${v > target * 1.1 ? 'warn' : ''}"><span style="width:${Math.min(100, (v / target) * 100)}%"></span></div>` : ''}</div>`;
    setHTML($('[data-day]'), html`${cell(s.calories, t.calories, 'kcal today', '')}${cell(s.protein_g, t.protein, 'protein', ' g')}${cell(s.carbs_g, t.carbs, 'carbs', ' g')}${cell(s.fat_g, t.fat, 'fat', ' g')}`);
  };
  const draw = (waiting) => {
    setHTML(log, html`${msgs.length ? msgs.map((m) => html`<div class="msg ${m.role === 'user' ? 'me' : ''}"><span class="sr-only">${m.role === 'user' ? 'You' : 'Food helper'}:</span>${m.role === 'user' ? html`<p>${m.body}</p>` : bubble(m.body)}</div>`)
      : html`<div class="chat-empty"><h2>What have you eaten so far?</h2><p class="muted">Log it or just tell me, then ask what comes next.</p><div class="chat-ideas">${IDEAS.map((i) => html`<button class="btn btn-ghost btn-sm" type="button" data-idea="${i}">${i}</button>`)}</div></div>`}${waiting ? html`<div class="msg typing"><span class="sr-only">Thinking</span><i></i><i></i><i></i></div>` : ''}`);
    log.scrollTop = log.scrollHeight;
  };
  const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight + 2, 140)}px`; };
  async function send(text) {
    if (f.dataset.busy) return; f.dataset.busy = '1'; $('.send', f).disabled = true;
    msgs.push({ role: 'user', body: text }); draw(true);
    try { const r = await askHelper({ action: 'chat', message: text }); msgs.push({ role: 'assistant', body: r.reply }); if (r.left <= 3) toast(r.left ? `${r.left} question${r.left > 1 ? 's' : ''} left today` : 'That was the last question for today'); } catch (err) { msgs.pop(); box.value = text; grow(); toast(err.message, 'error'); }
    delete f.dataset.busy; $('.send', f).disabled = false; draw(); box.focus();
  }
  draw(); day().catch(() => {});
  box.addEventListener('input', grow);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); f.requestSubmit(); } });
  f.addEventListener('submit', (e) => { e.preventDefault(); const v = box.value.trim(); if (v.length < 2) return; box.value = ''; grow(); send(v); });
  log.addEventListener('click', (e) => { const b = e.target.closest('[data-idea]'); if (b) send(b.dataset.idea); });
  $('[data-photo]').addEventListener('click', () => photoLog({ uid: user.id, onSaved: day }).catch((err) => toast(err.message, 'error')));
  $('[data-clear]').addEventListener('click', async () => {
    if (!msgs.length || !(await confirmDialog({ title: 'Delete this chat?', body: 'Your questions and the answers are removed for you and for Pratik. Your food log stays.' }))) return;
    try { await q(supa.from('ai_messages').delete().eq('client_id', user.id)); msgs.length = 0; draw(); toast('Chat deleted'); } catch (err) { toast(err.message, 'error'); }
  });
}
