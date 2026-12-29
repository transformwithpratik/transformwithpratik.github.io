// Static server that behaves like GitHub Pages (folder index pages, trailing-slash redirects,
// 404.html), plus the fake Supabase endpoints used by tests/e2e/fake-supabase.js.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createDB, parseOr, parseRestQuery } from './fake-db.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon' };

export function createFakeBackend(seed) {
  const state = structuredClone(seed);
  const db = createDB(state);
  const log = { storage: [], rpc: [], auth: [], ai: [] }; const files = {};
  const shortName = (n) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p.at(-1)[0]}.` : p[0] || 'Client'; };

  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function freeSlots(b) {
    const out = []; const taken = [...db.table('calls').filter((c) => c.status === 'booked'), ...db.table('busy_times')];
    for (let d = 0; d <= b.days_ahead; d += 1) {
      const day = new Date(Date.now() + 5.5 * 36e5 + d * 864e5).toISOString().slice(0, 10); const iso = DAYS.indexOf(DAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]) || 7;
      for (const w of b.windows) if (w.days.includes(iso)) for (let t = +new Date(`${day}T${w.start}:00+05:30`); t + b.slot_minutes * 6e4 <= +new Date(`${day}T${w.end}:00+05:30`); t += b.slot_minutes * 6e4) if (t >= Date.now() + b.notice_hours * 36e5 && !taken.some((c) => t < +new Date(c.end_at) && t + b.slot_minutes * 6e4 > +new Date(c.start_at))) out.push(new Date(t).toISOString());
    }
    return out.sort();
  }
  const callJson = (c) => ({ name: c.name.split(' ')[0], title: c.title, status: c.status, start_at: c.start_at, end_at: c.end_at, when: `${new Date(c.start_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true })} IST`, meet_url: c.meet_url || null, can_change: c.status === 'booked' && new Date(c.start_at) > new Date(), manage_url: `/book/?call=${c.manage_key}` });

  // Food helper stand-in: fixed answers, same shapes and limits as the real function.
  const ai = (body, uid) => {
    const me = db.table('profiles').find((p) => p.id === uid);
    if (body.action === 'models') return { configured: true, models: [{ id: 'gemini-flash-latest', name: 'Gemini Flash Latest' }] };
    if (body.action === 'draft') { const d = db.table('plan_drafts').find((x) => x.assessment_id === body.assessment_id); Object.assign(d, { status: 'ready', error: null }); return { ok: true, status: 'ready' }; }
    if (!me) return { __status: 401, error: 'Please log in again.' };
    if (me.role === 'client' && !db.table('ai_consents').some((c) => c.client_id === uid)) return { __status: 403, error: 'Please agree to the AI notice first.' };
    if (body.action === 'photo') { log.ai.push({ kind: 'photo', jpeg: Buffer.from(body.image, 'base64').subarray(0, 2).toString('hex') === 'ffd8', exif: Buffer.from(body.image, 'base64').includes('Exif') }); return { items: [{ name: 'Roti', quantity: '2 rotis', grams: 80, calories: 200, protein_g: 6, carbs_g: 36, fat_g: 3, fiber_g: 5 }, { name: 'Paneer sabzi', quantity: '1 katori', grams: 150, calories: 290, protein_g: 15, carbs_g: 8, fat_g: 22, fiber_g: 2 }], confidence: 'medium', notes: 'The oil is a guess.', left: 7 }; }
    if (/fail/.test(body.message)) return { __status: 429, error: 'The AI is busy right now. Try again in a minute.' };
    const flag = /blood report/.test(body.message) ? 'medical' : null; const reply = flag ? 'A doctor should answer that one. Pratik has been told.' : 'You have about 60 g protein left.\n- 150 g paneer bhurji with 2 rotis\n- 1 katori dal and a bowl of dahi\n<img src=x onerror=alert(1)>';
    db.insert('ai_messages', { client_id: uid, role: 'user', body: body.message, flag }); db.insert('ai_messages', { client_id: uid, role: 'assistant', body: reply, flag });
    return { reply, flag, left: 20 };
  };

  const rpc = {
    submit_lead({ p }) {
      if (p.website) return { ok: true };
      const e = {};
      if (!p.name || p.name.trim().length < 2) e.name = 'Enter your full name.';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email || '')) e.email = 'Enter a valid email address.';
      const digits = String(p.whatsapp || '').replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) e.whatsapp = 'Enter a WhatsApp number with 10 to 15 digits, including country code if outside India.';
      if (!(p.age >= 16 && p.age <= 90)) e.age = 'Age must be between 16 and 90.';
      if (!(p.height_cm >= 120 && p.height_cm <= 230)) e.height_cm = 'Height must be between 120 and 230 cm.';
      if (!(p.weight_kg >= 30 && p.weight_kg <= 300)) e.weight_kg = 'Weight must be between 30 and 300 kg.';
      if (!['fat_loss', 'muscle_gain', 'recomposition', 'strength', 'general_fitness'].includes(p.goal)) e.goal = 'Choose a goal.';
      if (p.consent !== true) e.consent = 'Please agree so I can contact you about coaching.';
      if (Object.keys(e).length) return { ok: false, errors: e };
      const [row] = db.insert('leads', { ...p, email: p.email.toLowerCase(), source: 'website', status: 'new', updated_at: new Date().toISOString() });
      db.insert('email_outbox', { to_email: 'transformwithpratik@gmail.com', template: 'coach_new_lead', subject: `New enquiry: ${row.name}`, status: 'queued', attempts: 0, data: {} });
      return { ok: true, id: row.id };
    },
    submit_feedback({ p }, uid) {
      if (p.website) return { ok: true };
      const e = {};
      if (!(p.rating >= 1 && p.rating <= 5)) e.rating = 'Choose a rating from 1 to 5.';
      if ((p.feedback || '').trim().length < 10) e.feedback = 'Write at least a sentence (10 characters).';
      if (Object.keys(e).length) return { ok: false, errors: e };
      db.insert('feedback', { name: p.is_anonymous ? null : p.name || null, email: p.email || null, rating: p.rating, relationship: p.relationship || null, feedback: p.feedback.trim(), is_anonymous: !!p.is_anonymous, consent_public: !!p.consent_public, status: 'pending', featured: false, client_id: uid });
      return { ok: true };
    },
    submit_story({ p }) {
      if (p.website) return { ok: true };
      const e = {};
      if (!(Number(p.rating) >= 1 && Number(p.rating) <= 5)) e.rating = 'Tap a star to rate your experience.';
      if ((p.feedback || '').trim().length < 10) e.feedback = 'Write at least a sentence.';
      if (p.has_story && p.consent_public === 'true' && !p.consent_photos) e.consent_photos = 'Tick this.';
      if (Object.keys(e).length) return { ok: false, errors: e };
      const pub = p.consent_public === 'true';
      const [f] = db.insert('feedback', { name: p.is_anonymous ? null : p.name, email: p.email || null, rating: Number(p.rating), relationship: p.relationship || null, feedback: p.feedback.trim(), is_anonymous: !!p.is_anonymous, consent_public: pub, status: 'pending', featured: false, source: 'website', client_id: null });
      if (!p.has_story) return { ok: true, upload_key: null };
      const [s] = db.insert('story_submissions', { feedback_id: f.id, goal_category: p.goal_category, duration_weeks: Number(p.duration_weeks) || null, start_weight_kg: Number(p.start_weight_kg) || null, end_weight_kg: Number(p.end_weight_kg) || null, goal: p.goal || null, what_changed: p.what_changed || null, has_before: !!p.has_before, has_after: !!p.has_after, upload_key: crypto.randomUUID(), consent_photos: pub && !!p.consent_photos, consent_social: pub && !!p.consent_social, consent_version: p.consent_version, transformation_id: null });
      return { ok: true, upload_key: s.upload_key };
    },
    publish_story({ p_feedback, p }) {
      const f = db.table('feedback').find((x) => x.id === p_feedback);
      const s = db.table('story_submissions').find((x) => x.feedback_id === p_feedback);
      if (!f.consent_public) throw new Error('This person did not agree to be published.');
      if (p.with_transformation) {
        const [t] = db.insert('transformations', { slug: `${p.display_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}-x`, client_display_name: p.display_name, goal_category: s.goal_category, duration_weeks: Number(p.duration_weeks) || null, start_weight_kg: Number(p.start_weight_kg) || null, end_weight_kg: Number(p.end_weight_kg) || null, headline: p.headline, summary: p.summary, testimonial: f.feedback, before_image_url: p.before_image_url || null, after_image_url: p.after_image_url || null, consent_confirmed: true, status: 'published', published_at: new Date().toISOString(), sort_order: 0 });
        s.transformation_id = t.id;
      }
      Object.assign(f, { status: 'approved', display_name: p.display_name });
      return { ok: true };
    },
    get_public_reviews({ p_limit = 12 }) {
      return db.select({ table: 'feedback', filters: [{ col: 'status', op: 'eq', val: 'approved' }, { col: 'consent_public', op: 'eq', val: true }], order: [{ col: 'featured', ascending: false }, { col: 'created_at', ascending: false }], limit: p_limit }).rows
        .map((f) => ({ id: f.id, display_name: f.is_anonymous ? 'Anonymous' : f.display_name || shortName(f.name), rating: f.rating, relationship: f.relationship, body: f.feedback, created_at: f.created_at, featured: f.featured }));
    },
    // Booking: the same rules as private.free_slots, in a few lines.
    get_booking() {
      const b = db.table('site_settings').find((s) => s.key === 'booking')?.value || {}; const m = b[b.mode] || {};
      return { enabled: b.enabled, mode: b.mode, minutes: b.slot_minutes, title: m.title, price: m.price || null, note: m.note || null, slots: b.enabled ? freeSlots(b) : [] };
    },
    book_call({ p }) {
      const b = rpc.get_booking(); if (!b.slots.includes(p.slot)) return { ok: false, errors: { slot: 'Someone just took that time. Please pick another.' } };
      const r = rpc.submit_lead({ p }); if (!r.ok) return r;
      const start = new Date(p.slot); const [c] = db.insert('calls', { lead_id: r.id, name: p.name.trim(), email: p.email.toLowerCase(), whatsapp: p.whatsapp, kind: b.mode, title: b.title, start_at: start.toISOString(), end_at: new Date(+start + b.minutes * 6e4).toISOString(), status: 'booked', manage_key: crypto.randomUUID(), meet_url: null });
      db.table('leads').find((l) => l.id === r.id).status = 'consult_booked';
      db.insert('message_drafts', { lead_id: r.id, kind: 'intro', to_email: c.email, subject: 'Your call with me', body: `Hi ${c.name.split(' ')[0]},\n\nForm: https://forms.gle/x`, status: 'queued' });
      return { ok: true, call: callJson(c), key: c.manage_key };
    },
    get_call({ p_key }) { const c = db.table('calls').find((x) => x.manage_key === p_key); return c ? callJson(c) : null; },
    move_call({ p_key, p_slot }) { const c = db.table('calls').find((x) => x.manage_key === p_key); const b = rpc.get_booking(); if (!b.slots.includes(p_slot)) return { ok: false, error: 'That time has just been taken. Pick another.' }; Object.assign(c, { start_at: new Date(p_slot).toISOString(), end_at: new Date(+new Date(p_slot) + b.minutes * 6e4).toISOString() }); return { ok: true, call: callJson(c) }; },
    cancel_call({ p_key }) { const c = db.table('calls').find((x) => x.manage_key === p_key); Object.assign(c, { status: 'cancelled', cancelled_by: 'client' }); return { ok: true, call: callJson(c) }; },
    coach_counts() { return { calls_upcoming: db.table('calls').filter((c) => c.status === 'booked' && new Date(c.end_at) > new Date()).length, drafts_ready: db.table('plan_drafts').filter((d) => d.status === 'ready').length }; },
    google_link_info() { return { key: 'test-link-key', last_seen: null, account: null, sheet_url: null }; },
    daily_messages() {
      return db.table('profiles').filter((p) => p.role === 'client' && p.status === 'active').map((p) => {
        const w = db.table('workout_plans').find((x) => x.client_id === p.id && x.is_active); const n = db.table('nutrition_plans').find((x) => x.client_id === p.id && x.is_active); const t = db.table('plans').find((x) => x.client_id === p.id && x.is_active);
        return { id: p.id, name: p.full_name, phone: p.phone || null, daily_message: p.daily_message !== false, plan: w || n ? { day: 'Tuesday 29 December', has_workouts: !!w, dated: true, session: w?.days[0], meals: n?.meals || [], calories: t?.daily_calories, protein_g: t?.protein_g, steps: t?.steps_target || 8000 } : null };
      });
    },
    admin_overview() {
      const prof = db.table('profiles').filter((p) => p.role === 'client');
      const leads = db.table('leads');
      return { leads_total: leads.length, leads_new: leads.filter((l) => l.status === 'new').length, leads_open: leads.filter((l) => ['new', 'contacted', 'consult_booked'].includes(l.status)).length, leads_this_month: leads.length, clients_active: prof.filter((p) => p.status === 'active').length, clients_pending: prof.filter((p) => p.status === 'pending').length, clients_completed: prof.filter((p) => p.status === 'completed').length, clients_inactive: prof.filter((p) => p.status === 'inactive').length, renewals_due: 1, plans_expired: 0, checkins_pending: db.table('weekly_checkins').filter((c) => c.status === 'pending_review').length, reviews_pending: db.table('feedback').filter((f) => f.status === 'pending').length, emails_queued: db.table('email_outbox').filter((m) => m.status === 'queued').length, emails_failed: db.table('email_outbox').filter((m) => m.status === 'failed').length, revenue_this_month: 0, revenue_last_month: 9999 };
    },
    convert_lead({ p_lead, p_plan }) {
      const l = db.table('leads').find((x) => x.id === p_lead);
      if (!l) throw new Error('Lead not found');
      l.status = 'converted';
      const existing = db.table('profiles').find((p) => p.email === l.email);
      if (existing) { existing.status = 'active'; existing.plan_name = p_plan; return { mode: 'activated', profile_id: existing.id, email: l.email }; }
      db.insert('client_invites', { email: l.email, full_name: l.name, plan_name: p_plan, lead_id: l.id });
      return { mode: 'invited', profile_id: null, email: l.email };
    },
    notify_client({ p_client, p_title, p_link }) { db.insert('notifications', { user_id: p_client, kind: 'coach', title: p_title, link: p_link }); return null; },
    admin_send_test_email() { db.insert('email_outbox', { to_email: 'transformwithpratik@gmail.com', template: 'test', subject: 'Test email', status: 'queued', attempts: 0, data: {} }); return null; },
  };

  function runQuery(b) {
    const filters = b.filters.map((f) => (f.op === 'or_raw' ? { op: 'or', val: parseOr(f.val) } : f));
    let rows;
    if (b.op === 'select') {
      const r = db.select({ table: b.table, filters, select: b.cols, order: b.order, limit: b.limit, offset: b.offset });
      if (b.countOpt?.head) return { data: null, count: r.total, error: null };
      rows = r.rows;
      if (b.mode === 'single') return rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: { message: `JSON object requested, multiple (or no) rows returned`, code: 'PGRST116' } };
      if (b.mode === 'maybe') return rows.length > 1 ? { data: null, error: { message: 'multiple rows' } } : { data: rows[0] || null, error: null };
      return { data: rows, error: null, count: b.countOpt?.count ? r.total : null };
    }
    if (b.op === 'insert') rows = db.insert(b.table, b.payload, b.uid);
    else if (b.op === 'update') rows = db.update(b.table, filters, b.payload);
    else if (b.op === 'upsert') rows = db.upsert(b.table, b.payload, b.onConflict, b.uid);
    else if (b.op === 'delete') rows = db.remove(b.table, filters);
    if (!b.want) return { data: null, error: null };
    const sel = b.retCols || '*';
    rows = rows.map((r) => db.select({ table: b.table, filters: [{ col: 'id', op: 'eq', val: r.id }], select: sel }).rows[0] || r);
    if (b.mode === 'single') return rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
    if (b.mode === 'maybe') return { data: rows[0] || null, error: null };
    return { data: rows, error: null };
  }

  function auth(b) {
    log.auth.push(b);
    if (b.action === 'signin') {
      const u = state.users.find((x) => x.email === b.email && x.password === b.password);
      if (!u) return { error: { message: 'Invalid login credentials' } };
      return { user: { id: u.id, email: u.email, app_metadata: { providers: ['email'] }, user_metadata: {}, created_at: '2026-07-01T00:00:00Z' } };
    }
    if (b.action === 'signup') {
      if (state.users.some((u) => u.email === b.email)) return { user: { id: 'x', email: b.email, identities: [] } };
      const id = crypto.randomUUID();
      state.users.push({ id, email: b.email, password: b.password });
      const invite = db.table('client_invites').find((i) => i.email === b.email && !i.used_at);
      db.insert('profiles', { id, email: b.email, full_name: b.full_name || null, role: 'client', status: invite ? 'active' : 'pending', plan_name: invite?.plan_name || null, checkin_day: 0, email_notifications: true });
      return { user: { id, email: b.email, identities: [{ id }] } };
    }
    return {};
  }

  return {
    state, db, log, rpc, ai,
    handle(kind, body) {
      try {
        if (kind === 'db') return runQuery(body);
        if (kind === 'rpc') {
          log.rpc.push(body);
          const fn = rpc[body.name];
          return fn ? { data: fn(body.args || {}, body.uid), error: null } : { data: null, error: { message: `Could not find the function public.${body.name}` } };
        }
        if (kind === 'auth') return auth(body);
        if (kind === 'storage') { if (body.action === 'download') return { text: files[body.path] }; if (body.text) files[body.path] = body.text; if (body.action === 'remove') body.paths.forEach((x) => delete files[x]); log.storage.push({ ...body, text: undefined }); return { ok: true }; }
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
      return { error: { message: 'unknown' } };
    },
    rest(method, path, search, body) {
      if (path.startsWith('rpc/')) {
        const fn = rpc[path.slice(4)];
        return fn ? fn(body || {}, null) : null;
      }
      const qy = parseRestQuery(path, search);
      // Mirror the anonymous-role row level security for the public tables we read over REST.
      const anon = { recipes: (r) => r.is_published, exercises: (r) => r.is_published, resources: (r) => r.is_published && r.access === 'public', transformations: (r) => r.status === 'published' && r.consent_confirmed, site_settings: (r) => r.key !== 'notifications' };
      if (!anon[path]) return [];
      const pk = path === 'site_settings' ? 'key' : 'id';
      const visible = db.table(path).filter(anon[path]).map((r) => r[pk]);
      return db.select({ ...qy, filters: [...qy.filters, { col: pk, op: 'in', val: visible }] }).rows;
    },
  };
}

export function startServer(root, backend, port = 0) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/__fake/')) {
      let raw = '';
      for await (const c of req) raw += c;
      const out = backend.handle(url.pathname.slice(8), JSON.parse(raw || '{}'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
      return;
    }
    let p = decodeURIComponent(url.pathname);
    if (p === '/tests/e2e/pixel.png') p = '/assets/og-default.png';
    const file = normalize(join(root, p));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    const send = async (f, status = 200) => {
      const body = await readFile(f);
      res.writeHead(status, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    };
    try {
      const s = await stat(file);
      if (s.isDirectory()) {
        if (!p.endsWith('/')) { res.writeHead(301, { Location: `${p}/${url.search}` }); res.end(); return; }
        await send(join(file, 'index.html'));
        return;
      }
      await send(file);
    } catch {
      try { const s = await stat(`${file}.html`); if (s.isFile()) { await send(`${file}.html`); return; } } catch { /* fall through */ }
      await send(join(root, '404.html'), 404);
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}
