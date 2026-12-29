// Plan drafts written from the assessment form, and publishing an animated plan to a client.
import { route, go, q, supa, statusTag, refreshCounts } from './shell.js';
import { $, $$, html, raw, setHTML, timeAgo, toast, busy, confirmDialog, fmtDate, ymd, downloadFile } from '../lib/util.js';
import { loadKit, buildPlanPage, toStructured, starterPlan } from '../lib/plan-page.js';
import { planEditor, openPreview } from './planeditor.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

const STATUS = { writing: ['pending', 'Being written'], ready: ['new', 'Ready to check'], failed: ['failed', 'Needs you'], published: ['published', 'Published'], discarded: ['draft', 'Discarded'] };
export async function callCoachAI(body) {
  const { data: { session } } = await supa.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-coach`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session?.access_token || SUPABASE_ANON_KEY}` }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `The AI helper said ${res.status}.`);
  return j;
}

// Saves the page plus the targets, training and meals that the portal and the daily message use.
export async function publishPlan(clientId, plan, lib, { pageId } = {}) {
  const { days, meals } = toStructured(plan, { ...lib, ...(plan.exercises || {}) });
  const t = plan.food.targets; const kcal = plan.targetKcal || Math.round((t.kcal[0] + t.kcal[1]) / 2);
  const save = async (table, row) => { const old = await q(supa.from(table).select('id').eq('client_id', clientId).eq('is_active', true).maybeSingle()); return old ? q(supa.from(table).update(row).eq('id', old.id)) : q(supa.from(table).insert({ client_id: clientId, is_active: true, ...row })); };
  await save('plans', { daily_calories: kcal, protein_g: t.protein, carbs_g: t.carbs, fat_g: t.fat });
  await save('workout_plans', { title: plan.title, days, notes: (plan.rules || []).map((r) => `${r.h}: ${r.p}`).join('\n') || null, starts_on: ymd() });
  await save('nutrition_plans', { title: 'Meals', meals, notes: null });
  await q(supa.from('plan_pages').update({ is_active: false }).eq('client_id', clientId).eq('is_active', true));
  if (pageId) await q(supa.from('plan_pages').update({ title: plan.title, plan, is_active: true }).eq('id', pageId));
  else {
    await q(supa.from('plan_pages').insert({ client_id: clientId, title: plan.title, plan, is_active: true }));
  }
}

route('drafts', async (view) => {
  const [rows, clients] = await Promise.all([
    q(supa.from('plan_drafts').select('id,created_at,name,status,flags,error,client_id').order('created_at', { ascending: false }).limit(60)),
    q(supa.from('profiles').select('id,full_name').eq('role', 'client').in('status', ['active', 'pending']).order('full_name')),
  ]);
  setHTML(view, html`<div class="page-intro"><div><h2>Plan drafts</h2><p>When someone sends the assessment form, a first plan is written here. They see nothing until you publish it.</p></div></div>
    ${rows.length ? html`<div class="rows">${rows.map((d) => html`<a class="row" href="#draft/${d.id}" style="text-decoration:none"><div class="grow"><b>${d.name || 'No name given'}</b><span>${timeAgo(d.created_at)}${d.status === 'ready' && d.flags?.length ? ` · ${d.flags.length} thing${d.flags.length > 1 ? 's' : ''} to check` : ''}${d.status === 'failed' ? ` · ${d.error || ''}` : ''}</span></div>${statusTag(...STATUS[d.status])}</a>`)}</div>`
    : html`<div class="empty"><h3>No drafts yet</h3><p>They arrive once the Google link is connected and someone fills in your form. <a href="#automation">Open Google and AI</a></p></div>`}
    <section class="panel" style="margin-top:16px"><div class="panel-head"><h3>Write one yourself</h3></div><p class="muted">Start from a sample plan, change what you need, and publish it to a client as an animated page.</p>
      <form class="cluster" data-new data-noguard><select class="input" name="client" aria-label="Client" style="width:auto;min-width:220px"><option value="">Choose a client</option>${clients.map((c) => html`<option value="${c.id}">${c.full_name || 'Client'}</option>`)}</select><button class="btn btn-ghost" type="submit">Start a plan</button></form></section>`);
  $('[data-new]', view).addEventListener('submit', (e) => { e.preventDefault(); const id = e.target.client.value; if (!id) { toast('Choose a client first.', 'error'); return; } go(`plan-page/${id}`); });
});

route('draft', async (view, id) => {
  const d = await q(supa.from('plan_drafts').select('*').eq('id', id).maybeSingle());
  if (!d) { setHTML(view, html`<div class="empty"><h3>Draft not found</h3><p><a href="#drafts">Back to drafts</a></p></div>`); return; }
  const [a, clients, lead] = await Promise.all([
    d.assessment_id ? q(supa.from('assessments').select('answers,email,created_at').eq('id', d.assessment_id).maybeSingle()) : null,
    q(supa.from('profiles').select('id,full_name,email,status,diet_preference').eq('role', 'client').in('status', ['active', 'pending']).order('full_name')),
    d.lead_id ? q(supa.from('leads').select('id,email,status').eq('id', d.lead_id).maybeSingle()) : null,
  ]);
  const mail = (a?.email || lead?.email || '').toLowerCase();
  const match = d.client_id || clients.find((c) => c.email && c.email.toLowerCase() === mail)?.id || '';
  setHTML(view, html`<p class="small"><a href="#drafts">Plan drafts</a></p>
    <div class="page-intro"><div><h2>${d.name || 'Plan draft'}</h2><p>${statusTag(...STATUS[d.status])}${d.lead_id ? html` · <a href="#lead/${d.lead_id}">Their enquiry</a>` : ''}</p></div>
      <div class="cluster">${d.assessment_id && d.status !== 'published' ? html`<button class="btn btn-ghost btn-sm" type="button" data-again>Write again</button>` : ''}${['ready', 'failed', 'writing'].includes(d.status) ? html`<button class="btn btn-quiet btn-sm" type="button" data-discard>Discard</button>` : ''}</div></div>
    ${d.status === 'failed' ? html`<div class="notice warn" style="margin-bottom:16px"><span>${d.error || 'The draft could not be written.'}</span></div>` : ''}
    ${d.status === 'writing' ? html`<div class="notice" style="margin-bottom:16px"><span>This usually takes about a minute. The page refreshes by itself. If nothing happens, press "Write again".</span></div>` : ''}
    ${d.flags?.length && d.status !== 'failed' ? html`<div class="notice warn" style="margin-bottom:16px"><div><b>Check before you publish</b><ul style="margin:6px 0 0;padding-left:18px">${d.flags.map((x) => html`<li>${x}</li>`)}</ul></div></div>` : ''}
    ${a ? html`<details class="panel" style="margin-bottom:16px" ${d.status === 'failed' ? raw('open') : ''}><summary style="cursor:pointer;font-weight:700">Their answers</summary><dl class="dl" style="margin-top:14px">${a.answers.map((x) => html`<dt>${x.q}</dt><dd>${x.a}</dd>`)}</dl></details>` : ''}
    ${d.plan && d.status !== 'published' ? html`<section class="panel" style="margin-bottom:16px"><div class="field" style="max-width:420px"><label for="dr-client">Publish to</label><select class="input" id="dr-client" data-client><option value="">Choose the client's account</option>${clients.map((c) => html`<option value="${c.id}" ${c.id === match ? raw('selected') : ''}>${c.full_name || c.email}${c.status === 'pending' ? ' (waiting for approval)' : ''}</option>`)}</select></div>
      ${match ? '' : html`<p class="small muted" style="margin:10px 0 0">No account matches this form yet. ${lead && lead.status !== 'converted' ? html`Open <a href="#lead/${lead.id}">their enquiry</a> and convert it, then they can sign up.` : 'Ask them to create one with the same email.'} You can still edit and save the draft now.</p>`}</section><div data-editor-box></div>` : ''}
    ${d.status === 'published' ? html`<div class="notice ok"><span>Published. Edit it from the client's Plan tab${d.client_id ? html`: <a href="#client/${d.client_id}/plan">open</a>` : ''}.</span></div>` : ''}`);

  $('[data-again]', view)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    if (d.plan && !(await confirmDialog({ title: 'Write this draft again?', body: 'The current draft and your edits to it are replaced.', confirm: 'Write again', danger: false }))) return;
    toast('Writing. This takes about a minute.');
    try { await callCoachAI({ action: 'draft', assessment_id: d.assessment_id }); } catch (err) { toast(err.message, 'error'); }
    go(`draft/${id}`);
  }));
  $('[data-discard]', view)?.addEventListener('click', async () => { if (!(await confirmDialog({ title: 'Discard this draft?', body: 'It moves out of your way. Their answers are kept.', confirm: 'Discard' }))) return; await q(supa.from('plan_drafts').update({ status: 'discarded' }).eq('id', id)); refreshCounts(); go('drafts'); });
  if (d.status === 'writing') setTimeout(() => { if (location.hash === `#draft/${id}`) go(`draft/${id}`); }, 15000);
  const box = $('[data-editor-box]', view);
  if (box) await planEditor(box, d.plan, [
    { label: 'Save draft', run: async (plan) => { await q(supa.from('plan_drafts').update({ plan }).eq('id', id)); toast('Draft saved.'); } },
    { label: 'Publish to client', primary: true, run: async (plan, lib, notes) => {
      const client = $('[data-client]', view).value; if (!client) throw new Error('Choose the client\'s account first.');
      const name = clients.find((c) => c.id === client)?.full_name || 'this client';
      if (!(await confirmDialog({ title: `Publish to ${name}?`, body: `${notes.length ? `Check first: ${notes.join(' ')} ` : ''}They get the animated page, targets, training and meals, and an email. This replaces their current plan.`, confirm: 'Publish', danger: false }))) return false;
      await publishPlan(client, plan, lib);
      await q(supa.from('plan_drafts').update({ plan, status: 'published', client_id: client }).eq('id', id));
      toast(`Published to ${name}.`); refreshCounts(); go(`client/${client}/plan`); return true;
    } }], { diet: () => clients.find((c) => c.id === $('[data-client]', view).value)?.diet_preference });
  $('[data-client]', view)?.addEventListener('change', () => box.refreshDiet?.());
});

// A new or existing animated page for one client: #plan-page/<client>/<page?>
route('plan-page', async (view, clientId, pageId) => {
  const [c, page, targets] = await Promise.all([q(supa.from('profiles').select('id,full_name,diet_preference').eq('id', clientId).maybeSingle()), pageId ? q(supa.from('plan_pages').select('*').eq('id', pageId).maybeSingle()) : null, q(supa.from('plans').select('daily_calories,protein_g,carbs_g,fat_g').eq('client_id', clientId).eq('is_active', true).maybeSingle())]);
  if (!c || (pageId && !page?.plan)) { setHTML(view, html`<div class="empty"><h3>Plan not found</h3><p><a href="#clients">Back to clients</a></p></div>`); return; }
  const plan = page?.plan || starterPlan(await fetch('/plan-kit/sample-plan.json').then((r) => r.json()), { name: c.full_name || '', diet: c.diet_preference, targets });
  const hidden = page && !page.is_active;
  setHTML(view, html`<p class="small"><a href="#client/${clientId}/plan">${c.full_name || 'Client'}</a></p><div class="page-intro"><div><h2>${page ? 'Edit animated plan' : 'New animated plan'}</h2><p>${hidden ? 'This page is hidden. Their current plan stays as it is until you show this one.' : page ? 'Changes go live for them when you save.' : `This starts from a sample week${targets?.daily_calories ? ' and their saved targets' : ''}. Change the days, meals and targets to fit them.`}</p></div></div><div data-editor-box></div>`);
  const publish = async (p, lib, notes) => {
    if ((!page || hidden || notes.length) && !(await confirmDialog({ title: `${page && !hidden ? 'Save' : 'Publish'} to ${c.full_name || 'this client'}?`, body: `${notes.length ? `Check first: ${notes.join(' ')} ` : ''}Their targets, training and meals change to match this page.`, confirm: page && !hidden ? 'Save' : 'Publish', danger: false }))) return false;
    await publishPlan(clientId, p, lib, { pageId }); toast('Saved. They can see it now.'); go(`client/${clientId}/plan`); return true;
  };
  await planEditor($('[data-editor-box]', view), plan, hidden
    ? [{ label: 'Save, keep hidden', run: async (p) => { await q(supa.from('plan_pages').update({ title: p.title, plan: p }).eq('id', pageId)); toast('Saved. It is still hidden.'); go(`client/${clientId}/plan`); return true; } }, { label: 'Save and show', primary: true, run: publish }]
    : [{ label: page ? 'Save changes' : 'Publish to client', primary: true, run: publish }], { diet: c.diet_preference });
});

// The animated pages block at the top of a client's Plan tab.
export async function planPagesPanel(el, c) {
  const pages = await q(supa.from('plan_pages').select('id,title,is_active,path,created_at,plan').eq('client_id', c.id).order('created_at', { ascending: false }));
  const read = async (p) => { if (p.plan) return buildPlanPage(p.plan, await loadKit()); const { data, error } = await supa.storage.from('plan-pages').download(p.path); if (error) throw new Error(error.message); return data.text(); };
  setHTML(el, html`<section class="panel" style="margin-bottom:16px"><div class="panel-head"><h3>Animated plan page</h3><div class="cluster"><a class="btn btn-ghost btn-sm" href="#plan-page/${c.id}">New plan</a><label class="btn btn-primary btn-sm file-btn">Upload a page<input type="file" accept=".html,text/html" data-upload aria-label="Upload a plan page, HTML file"></label></div></div>
    ${pages.length ? html`<div class="rows">${pages.map((p) => html`<div class="row" data-page="${p.id}"><div class="grow"><b>${p.title}</b><span>${p.is_active ? 'Showing in their portal' : 'Hidden'} · ${p.path ? 'uploaded' : 'made'} ${fmtDate(p.created_at)}</span></div>
      <div class="cluster"><button class="btn btn-quiet btn-sm" type="button" data-look="${p.id}">Preview</button>${p.plan ? html`<a class="btn btn-quiet btn-sm" href="#plan-page/${c.id}/${p.id}">Edit</a>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-toggle="${p.id}">${p.is_active ? 'Hide' : 'Show'}</button><button class="btn btn-quiet btn-sm" type="button" data-save="${p.id}">Download</button><button class="btn btn-quiet btn-sm" type="button" data-del="${p.id}">Delete</button></div></div>`)}</div>`
    : html`<p class="muted" style="margin:0">Upload a plan page you made with Claude (the .html file, with its moving images and video links), or press New plan. ${c.full_name || 'The client'} opens it after logging in. Nobody else can.</p>`}</section>`);
  const by = (id) => pages.find((p) => p.id === id);
  const again = () => planPagesPanel(el, c);
  $('[data-upload]', el).addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      if (!/\.html?$/i.test(f.name)) throw new Error('Choose the .html file of the page.');
      if (f.size > 5e6) throw new Error('That file is over 5 MB.');
      const text = await f.text(); if (!/<html|<!doctype/i.test(text)) throw new Error('That does not look like a web page.');
      const title = (new DOMParser().parseFromString(text, 'text/html').title || f.name.replace(/\.html?$/i, '')).trim().slice(0, 120) || 'My plan';
      const path = `${c.id}/${Date.now()}.html`;
      const { error } = await supa.storage.from('plan-pages').upload(path, new Blob([text], { type: 'text/html' }), { contentType: 'text/html' }); if (error) throw new Error(error.message);
      await q(supa.from('plan_pages').update({ is_active: false }).eq('client_id', c.id).eq('is_active', true));
      await q(supa.from('plan_pages').insert({ client_id: c.id, title, path, is_active: true }));
      toast(`"${title}" is in their portal now.`); again();
    } catch (err) { toast(err.message, 'error'); e.target.value = ''; }
  });
  el.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const { look, toggle, save, del } = b.dataset;
    try {
      if (look) openPreview(await read(by(look)), by(look).title);
      if (save) downloadFile(`${by(save).title.replace(/[^\w -]+/g, '').trim() || 'plan'}.html`, await read(by(save)), 'text/html');
      if (toggle) {
        const p = by(toggle);
        if (p.is_active) await q(supa.from('plan_pages').update({ is_active: false }).eq('id', p.id));
        else if (p.plan) { if (!(await confirmDialog({ title: `Show "${p.title}"?`, body: 'It replaces the page they see now, and their targets, training and meals change to match it.', confirm: 'Show it', danger: false }))) return; await publishPlan(c.id, p.plan, (await loadKit()).lib, { pageId: p.id }); go(`client/${c.id}/plan`); return; }
        else { await q(supa.from('plan_pages').update({ is_active: false }).eq('client_id', c.id).eq('is_active', true)); await q(supa.from('plan_pages').update({ is_active: true }).eq('id', p.id)); }
        again();
      }
      if (del && await confirmDialog({ title: 'Delete this page?', body: `"${by(del).title}" is removed for good. Their targets, training and meals stay.`, confirm: 'Delete' })) { if (by(del).path) await supa.storage.from('plan-pages').remove([by(del).path]); await q(supa.from('plan_pages').delete().eq('id', del)); again(); }
    } catch (err) { toast(err.message, 'error'); }
  };
}
