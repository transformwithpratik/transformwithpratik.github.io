// The nutrition helper and the first-plan writer. Holds the only copy of the Gemini key (secret GEMINI_API_KEY).
//   GET                                  { configured }
//   POST photo  { image, note }          signed-in active client: macros for a meal photo. The photo is not stored.
//   POST chat   { message }              signed-in active client: food questions, using today's targets and log
//   POST draft  { assessment_id }        staff, or the database with x-task-key: write a first plan for the coach to check
//   POST models                          staff: models this key can use
// Deployed with JWT checks on. The rules and checks live in coach.ts.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import * as C from './coach.ts';

const KEY = Deno.env.get('GEMINI_API_KEY') || '';
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const FALLBACKS = ['gemini-flash-latest', 'gemini-3.5-flash', 'gemini-2.5-flash'];
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
class Say extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }

async function settings(): Promise<Record<string, any>> {
  const { data } = await db.from('coach_settings').select('value').eq('key', 'ai').maybeSingle();
  return data?.value || {};
}

async function gemini(parts: unknown[], opts: { schema: unknown; system?: string; history?: unknown[]; tokens?: number; temperature?: number }) {
  const chosen = String((await settings()).model || '').trim();
  const models = [...new Set([/^[\w.-]+$/.test(chosen) ? chosen : '', ...FALLBACKS].filter(Boolean))];
  let last = '';
  for (const model of models) {
    const r = await fetch(`${API}/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, signal: AbortSignal.timeout(100_000),
      body: JSON.stringify({
        ...(opts.system ? { systemInstruction: { parts: [{ text: opts.system }] } } : {}),
        contents: [...(opts.history || []), { role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: opts.schema, temperature: opts.temperature ?? 0.3, maxOutputTokens: opts.tokens || 4096 },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const out = (j.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');
      if (!out) throw new Say('The AI could not answer that one. Please try again.', 502);
      try { return { data: JSON.parse(out), model }; } catch { throw new Say('The AI sent back a broken answer. Please try again.', 502); }
    }
    last = String(j?.error?.message || r.status).slice(0, 200);
    console.error('gemini', model, r.status, last);
    if (r.status === 404) continue; // that model name is not available to this key
    if (r.status === 429) throw new Say('The AI is busy right now. Try again in a minute.', 429);
    if (r.status === 400 && /api key/i.test(last)) throw new Say('The Gemini key is not valid. Pratik needs to check it.', 503);
    if (r.status === 403) throw new Say('Google refused the Gemini key. Pratik needs to check it.', 503);
    if (r.status >= 500) throw new Say('The AI service is down for a moment. Please try again.', 502);
    throw new Say('The AI could not handle that request.', 502);
  }
  throw new Say(`None of the AI models are available to this key. ${last}`, 503);
}

async function whoami(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return null;
  const { data } = await db.from('profiles').select('id, role, status, full_name, goal, diet_preference').eq('id', user.id).maybeSingle();
  return data;
}
type Me = NonNullable<Awaited<ReturnType<typeof whoami>>>;
const isStaff = (p: Me | null) => !!p && ['admin', 'coach'].includes(p.role);

async function clientGate(me: Me | null, kind: 'photo' | 'chat') {
  if (!me) throw new Say('Please log in again.', 401);
  if (!isStaff(me)) {
    if (me.status !== 'active') throw new Say('This is for active coaching clients.', 403);
    const { data: c } = await db.from('ai_consents').select('client_id').eq('client_id', me.id).maybeSingle();
    if (!c) throw new Say('Please agree to the AI notice first.', 403);
  }
  const { data: t, error } = await db.rpc('ai_take', { p_client: me.id, p_kind: kind });
  if (error) throw new Say('Something went wrong. Please try again.', 500);
  if (!t.ok) throw new Say(t.reason === 'off' ? 'The food helper is switched off at the moment.' : t.reason === 'month' ? 'The food helper has reached its limit for this month. You can still log food by hand.' : `That is all ${t.limit} for today. It opens again tomorrow. You can still log food by hand.`, 429);
  return t.left as number;
}

const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3);

async function photo(me: Me | null, b: any) {
  const image = String(b.image || '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(image.slice(0, 200)) || image.length < 500) throw new Say('Please choose a photo.');
  if (image.length > 2_800_000) throw new Say('That photo is too large. Try a smaller one.', 413);
  const left = await clientGate(me, 'photo');
  const { data } = await gemini([{ inlineData: { mimeType: 'image/jpeg', data: image } }, { text: C.photoPrompt(me!.diet_preference || '', String(b.note || '')) }], { schema: C.PHOTO_SCHEMA, temperature: 0.2 });
  return { ...C.cleanPhoto(data), left };
}

async function chat(me: Me | null, b: any) {
  const message = String(b.message || '').trim().slice(0, 1000);
  if (message.length < 2) throw new Say('Type a question first.');
  const left = await clientGate(me, 'chat');
  const id = me!.id;
  const save = (role: string, body: string, flag: string | null = null) => db.from('ai_messages').insert({ client_id: id, role, body: body.slice(0, 4000), flag });

  // Distress is answered with fixed, checked words and a person. It never goes to the model.
  const w = C.wellbeingCheck(message);
  if (w) {
    await save('user', message, 'wellbeing'); await save('assistant', C.WELLBEING_REPLY[w], 'wellbeing');
    if (!isStaff(me)) await db.rpc('ai_flag', { p_client: id, p_flag: 'wellbeing', p_text: 'Please open their chat and check in with them today.' });
    return { reply: C.WELLBEING_REPLY[w], flag: 'wellbeing', left };
  }

  const now = ist(); const today = now.toISOString().slice(0, 10); const week = new Date(now.getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const [plan, nut, foods, past, hist] = await Promise.all([
    db.from('plans').select('daily_calories, protein_g, carbs_g, fat_g').eq('client_id', id).eq('is_active', true).maybeSingle(),
    db.from('nutrition_plans').select('meals, restrictions').eq('client_id', id).eq('is_active', true).maybeSingle(),
    db.from('food_logs').select('meal, food_name, calories, protein_g, carbs_g, fat_g').eq('client_id', id).eq('log_date', today).order('created_at').limit(40),
    db.from('food_logs').select('log_date, calories, protein_g').eq('client_id', id).gte('log_date', week).lt('log_date', today).limit(400),
    db.from('ai_messages').select('role, body, flag').eq('client_id', id).order('id', { ascending: false }).limit(10),
  ]);
  const eaten = (foods.data || []).reduce((s: any, f: any) => ({ calories: s.calories + Number(f.calories || 0), protein_g: s.protein_g + Number(f.protein_g || 0), carbs_g: s.carbs_g + Number(f.carbs_g || 0), fat_g: s.fat_g + Number(f.fat_g || 0) }), { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
  const days = new Set((past.data || []).map((f: any) => f.log_date)).size;
  const total = (k: string) => Math.round((past.data || []).reduce((s: number, f: any) => s + Number(f[k] || 0), 0) / (days || 1));
  const context = C.chatContext({ time: now.toISOString().slice(11, 16), targets: plan.data, eaten, foods: foods.data, meals: nut.data?.meals, restrictions: nut.data?.restrictions, diet: me!.diet_preference, goal: me!.goal, avg: days >= 2 ? `${total('calories')} kcal, ${total('protein_g')} g protein over ${days} days` : '' });
  const history = (hist.data || []).reverse().filter((m: any) => m.flag !== 'wellbeing').map((m: any) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.role === 'user' ? m.body : JSON.stringify({ reply: m.body, flag: m.flag || 'none' }) }] }));
  while (history.length && history[0].role !== 'user') history.shift();
  const { data } = await gemini([{ text: message }], { schema: C.CHAT_SCHEMA, system: `${C.CHAT_RULES}\n\n${context}`, history, tokens: 2048, temperature: 0.5 });
  const reply = String(data.reply || '').trim().slice(0, 1500); if (!reply) throw new Say('The AI could not answer that one. Please try again.', 502);
  const flag = ['medical', 'wellbeing'].includes(data.flag) ? data.flag : null;
  await save('user', message, flag); await save('assistant', reply, flag);
  if (flag && !isStaff(me)) await db.rpc('ai_flag', { p_client: id, p_flag: flag, p_text: flag === 'medical' ? message : 'Please open their chat and check in with them today.' });
  return { reply, flag, left };
}

async function draft(assessmentId: string) {
  const { data: a } = await db.from('assessments').select('*').eq('id', assessmentId).maybeSingle();
  if (!a) throw new Say('Assessment not found', 404);
  const { data: d } = await db.from('plan_drafts').select('id, status').eq('assessment_id', a.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!d || d.status === 'published') throw new Say('This draft is already published.', 409);
  const set = (row: Record<string, unknown>) => db.from('plan_drafts').update(row).eq('id', d.id);
  await set({ status: 'writing', error: null });
  try {
    if (!KEY) throw new Say('Add your Gemini key in Supabase first, then press "Write again".', 503);
    const answers = a.answers as { q: string; a: string }[];
    const raw = answers.map((x) => `${x.q}: ${x.a}`).join('\n');
    // Checked before anything is sent to the AI.
    if (C.wellbeingCheck(answers.map((x) => x.a).join('\n'))) { const g = C.planGate({ health_notes: [] }, answers.map((x) => x.a).join('\n')); await set({ status: 'failed', error: g.stop, flags: g.flags }); return { ok: true, status: 'failed' }; }
    let person: Record<string, unknown> | null = null;
    if (a.client_id) person = (await db.from('profiles').select('height_cm, start_weight, target_weight').eq('id', a.client_id).maybeSingle()).data;
    if (a.lead_id) person = { ...(person || {}), ...((await db.from('leads').select('age, height_cm, weight_kg, target_weight_kg').eq('id', a.lead_id).maybeSingle()).data || {}) };
    const facts = C.mergeFacts((await gemini([{ text: C.factsPrompt(answers) }], { schema: C.FACTS_SCHEMA, temperature: 0 })).data, person);
    facts.name = a.name || facts.name || '';
    const gate = C.planGate(facts, raw.split('\n').map((l) => l.split(': ').slice(1).join(': ')).join('\n'));
    if (gate.stop) { await set({ status: 'failed', error: gate.stop, flags: gate.flags }); return { ok: true, status: 'failed' }; }
    const targets = C.targetsFor(facts);
    const res = await gemini([{ text: C.planPrompt(facts, targets, gate.flags) }], { schema: C.PLAN_SCHEMA, tokens: 16384, temperature: 0.4 });
    const built = C.buildPlan(res.data, facts, targets, gate.flags);
    await set({ status: 'ready', plan: built.plan, targets, flags: built.flags, model: res.model, name: a.name || facts.name || null, error: null });
    return { ok: true, status: 'ready' };
  } catch (e) {
    console.error('draft', (e as Error).message);
    await set({ status: 'failed', error: e instanceof Say ? e.message : `${(e as Error).message || 'Something went wrong.'} Press "Write again".` });
    return { ok: false, status: 'failed' };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method === 'GET') return json({ configured: !!KEY });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'draft') {
      const task = req.headers.get('x-task-key');
      const okTask = task ? (await db.rpc('ai_task_ok', { p_key: task })).data === true : false;
      if (!okTask && !isStaff(await whoami(req))) throw new Say('Not allowed', 403);
      const work = draft(String(b.assessment_id || ''));
      if (okTask) { EdgeRuntime.waitUntil(work.catch((e) => console.error('draft', e.message))); return json({ ok: true, started: true }); }
      return json(await work);
    }
    const me = await whoami(req);
    if (b.action === 'models') {
      if (!isStaff(me)) throw new Say('Not allowed', 403);
      if (!KEY) return json({ configured: false, models: [] });
      const r = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': KEY } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ configured: true, error: String(j?.error?.message || r.status).slice(0, 200), models: [] });
      const models = (j.models || []).filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/(image|tts|audio|live|embedding|robotics|computer)/.test(m.name)).map((m: any) => ({ id: m.name.replace('models/', ''), name: m.displayName }));
      return json({ configured: true, models });
    }
    if (!KEY) throw new Say('The food helper is not set up yet. You can log food by hand for now.', 503);
    if (b.action === 'photo') return json(await photo(me, b));
    if (b.action === 'chat') return json(await chat(me, b));
    throw new Say('Unknown action');
  } catch (e) {
    if (e instanceof Say) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: (e as Error).name === 'TimeoutError' ? 'The AI took too long. Please try again.' : 'Something went wrong. Please try again.' }, 500);
  }
});
