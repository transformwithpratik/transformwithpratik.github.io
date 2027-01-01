// Booking, the Google link, plan pages, drafts, the nutrition helper and the daily message.
import { db, as, ok, tryq, rpc, admin, client, done } from './setup.mjs';
const one = async (sql, p) => (await db.query(sql, p)).rows[0];
const anon = (fn) => as('anon', '', fn);
const other = '33333333-3333-3333-3333-333333333333';
await db.exec(`insert into auth.users (id, email) values ('${other}', 'o@x.co'); insert into public.profiles (id, email, full_name, role, status) values ('${other}', 'o@x.co', 'Other', 'client', 'active') on conflict (id) do update set status = 'active';`);
const person = { name: 'Asha Rao', email: 'asha@example.com', whatsapp: '9876543210', age: 30, height_cm: 165, weight_kg: 70, goal: 'fat_loss', consent: true, plan_interest: '6-Month Deep Transformation' };
const ist = (s) => new Date(new Date(s).getTime() + 5.5 * 3600e3);
const booking = () => anon(async () => (await tryq('select public.get_booking() r')).rows[0].r);

// ---------- Free times
let b = await booking();
ok(b.enabled && b.mode === 'intro' && b.title === 'Free intro call' && b.minutes === 30, `public settings: ${JSON.stringify({ ...b, slots: b.slots.length })}`);
ok(b.slots.length >= 9 * 15 && b.slots.length <= 11 * 15, `about two weeks of slots (${b.slots.length})`);
const times = new Set(b.slots.map((s) => ist(s).toISOString().slice(11, 16)));
ok([...times].sort().join() === '07:00,07:30,08:00,12:00,12:30,14:00,14:30,15:00,15:30,20:00,20:30,21:00,21:30,22:00,22:30', `right times: ${[...times].sort()}`);
ok(b.slots.every((s) => { const d = ist(s).getUTCDay(); return d >= 1 && d <= 5; }), 'Monday to Friday only');
ok(b.slots.every((s) => new Date(s) >= Date.now() + 4 * 3600e3 - 5000), 'at least 4 hours away');

// ---------- Booking
const slot = b.slots[20]; const slot2 = b.slots[21];
let r = await anon(() => rpc('book_call', person)); ok(!r.ok && r.errors.slot, 'needs a time');
r = await anon(() => rpc('book_call', { ...person, slot: '2026-01-01T03:00:00Z' })); ok(!r.ok && r.errors.slot, 'made-up time refused');
r = await anon(() => rpc('book_call', { ...person, slot, email: 'bad' })); ok(!r.ok && r.errors.email && !r.errors.slot, `bad details refused: ${JSON.stringify(r)}`);
ok((await one('select count(*)::int n from public.leads')).n === 0, 'nothing saved for a refused booking');
r = await anon(() => rpc('book_call', { ...person, slot, website: 'spam' })); ok(r.ok && !r.key, 'honeypot');
const booked = await anon(() => rpc('book_call', { ...person, slot })); ok(booked.ok && booked.key && /IST$/.test(booked.call.when), `booked: ${JSON.stringify(booked)}`);
b = await booking(); ok(!b.slots.includes(slot) && b.slots.includes(slot2), 'taken time disappears');
r = await anon(() => rpc('book_call', { ...person, email: 'two@example.com', slot })); ok(!r.ok && r.errors.slot, 'cannot double-book');
ok((await one('select count(*)::int n from public.leads')).n === 1, 'refused double booking leaves no lead behind');
r = await anon(() => rpc('book_call', { ...person, slot: slot2 })); ok(!r.ok && /already have a call/.test(r.errors.slot), 'one open call per person');
ok(/overlap|exclu/i.test((await tryq(`insert into public.calls (name, email, title, start_at, end_at) values ('X','x@x.co','T','${slot}'::timestamptz + interval '10 minutes','${slot}'::timestamptz + interval '40 minutes')`)).err || ''), 'database itself refuses overlaps');
const lead = await one('select * from public.leads'); ok(lead.status === 'consult_booked', 'enquiry marked as booked');
const mails = (await db.query(`select template, to_email, subject, data from public.email_outbox where template ~ '^(call|coach_new_call|lead|coach_new_lead)' order by id`)).rows;
ok(mails.map((m) => m.template).sort().join() === 'call_confirmed,coach_new_call', `right emails, no doubles: ${mails.map((m) => m.template)}`);
ok(mails.find((m) => m.template === 'coach_new_call').data.lead.goal === 'fat_loss', 'coach email has their details');
let d = await one('select * from public.message_drafts');
ok(d.kind === 'intro' && d.body.startsWith('Hi Asha,') && d.body.includes('https://forms.gle/MzLFjipn8s8UG4f46') && d.body.includes(booked.key) && !/[{}]/.test(d.subject + d.body), `intro draft filled in: ${d.subject}`);

// ---------- Manage link
const call = (sql, p) => anon(async () => { const x = await tryq(sql, p); return x.rows?.[0]?.r ?? x; });
r = await call('select public.get_call($1::uuid) r', [booked.key]); ok(r.can_change && r.name === 'Asha' && !JSON.stringify(r).includes('asha@'), 'link shows the call without private details');
ok((await call(`select public.get_call('${other}'::uuid) r`)) === null || !(await call(`select public.get_call('${other}'::uuid) r`))?.name, 'unknown link shows nothing');
r = await call('select public.move_call($1::uuid, $2) r', [booked.key, slot2]); ok(r.ok && new Date(r.call.start_at).getTime() === new Date(slot2).getTime(), 'client can move the call');
b = await booking(); ok(b.slots.includes(slot) && !b.slots.includes(slot2), 'old time opens up again');
r = await call('select public.move_call($1::uuid, $2) r', [booked.key, '2020-01-01']); ok(!r.ok, 'cannot move to a closed time');

// ---------- Private things stay private
await anon(async () => {
  for (const t of ['calls', 'busy_times', 'message_drafts', 'assessments', 'coach_settings', 'plan_pages', 'plan_drafts', 'ai_messages', 'ai_usage', 'ai_consents']) ok(/permission denied/.test((await tryq(`select * from public.${t}`)).err || ''), `visitor cannot read ${t}`);
  ok(/Not allowed|denied/.test((await tryq('select public.google_link_info()')).err || ''), 'visitor cannot see the Google key');
  ok(/Not allowed/.test((await tryq(`select public.google_pull('guess')`)).err || ''), 'wrong Google key refused');
  ok(/Not allowed/.test((await tryq('select public.google_sheet(null)')).err || ''), 'missing Google key refused');
  ok(/denied/.test((await tryq(`select public.ai_take('${client}', 'chat')`)).err || ''), 'visitor cannot use the AI counter');
});
await as('authenticated', client, async () => {
  for (const t of ['calls', 'busy_times', 'message_drafts', 'assessments', 'coach_settings', 'plan_drafts']) ok(!(await tryq(`select * from public.${t}`)).rows?.length, `client sees no ${t}`);
  ok(/Not allowed/.test((await tryq('select public.google_link_info()')).err || ''), 'client cannot see the Google key');
  ok(/Not allowed/.test((await tryq('select public.daily_messages()')).err || ''), 'client cannot list daily messages');
  ok(/denied/.test((await tryq(`select public.ai_take('${client}', 'chat')`)).err || ''), 'client cannot reset or use the counter');
  ok((await tryq(`insert into public.ai_messages (client_id, role, body) values ('${client}', 'assistant', 'fake')`)).err, 'client cannot write chat messages directly');
});

// ---------- Google script
const info = await as('authenticated', admin, async () => (await tryq('select public.google_link_info() r')).rows[0].r); ok(info.key.length >= 32 && !info.last_seen, 'admin gets the key');
const g = (fn, p) => anon(async () => { const x = p === undefined ? await tryq(`select public.${fn}($1) r`, [info.key]) : await tryq(`select public.${fn}($1, $2::jsonb) r`, [info.key, JSON.stringify(p)]); return x.rows?.[0]?.r ?? x; });
const busyStart = b.slots[30]; const busyEnd = new Date(new Date(busyStart).getTime() + 45 * 60e3).toISOString();
let pull = await g('google_pull', { account: 'transformwithpratik@gmail.com', busy: [{ start: busyStart, end: busyEnd }, { start: 'nonsense', end: null }] });
ok(pull.calls?.length === 1 && pull.calls[0].name === 'Asha Rao' && pull.calls[0].details.Goal === 'fat_loss' && pull.drafts.length === 1, `script gets the work: ${JSON.stringify(pull).slice(0, 300)}`);
ok(!('Medical' in pull.calls[0].details), 'no medical notes in the calendar');
b = await booking(); ok(!b.slots.includes(busyStart) && !b.slots.includes(new Date(new Date(busyStart).getTime() + 30 * 60e3).toISOString().replace('.000Z', '+00:00')), 'busy times are closed');
await g('google_report', { calls: [{ id: pull.calls[0].id, start_at: pull.calls[0].start_at, event_id: 'ev1', meet_url: 'https://meet.google.com/abc-defg-hij' }], drafts: [pull.drafts[0].id] });
pull = await g('google_pull', {}); ok(!pull.calls.length && !pull.drafts.length, 'nothing is handed out twice');
ok((await one('select meet_url from public.calls where google_event_id is not null')).meet_url.includes('meet.google.com'), 'Meet link saved');
b = await booking(); ok(!b.slots.includes(busyStart), 'busy times stay until the next update');
r = await call('select public.cancel_call($1::uuid) r', [booked.key]); ok(r.ok && r.call.status === 'cancelled', 'client can cancel');
r = await call('select public.cancel_call($1::uuid) r', [booked.key]); ok(!r.ok, 'cannot cancel twice');
pull = await g('google_pull', { busy: [] }); ok(pull.calls[0].status === 'cancelled' && pull.calls[0].event_id === 'ev1', 'cancelled call goes to the calendar');
const sheet = await g('google_sheet'); ok(sheet.length === 6 && sheet[0].rows[0][1] === 'Asha Rao' && sheet[0].rows[0].length === sheet[0].header.length, `sheet rows line up: ${sheet.map((t) => t.name)}`);
for (const t of sheet) for (const row of t.rows) ok(row.length === t.header.length, `${t.name} columns`);

// ---------- Welcome message, once they join
await as('authenticated', admin, () => tryq(`select public.convert_lead('${lead.id}'::uuid, '6-Month Deep Transformation')`));
d = await one(`select * from public.message_drafts where kind = 'welcome'`); ok(d && d.body.includes('24-Week Transformation Plan') && d.body.includes('next 24 weeks') && !/[{}]/.test(d.body), 'welcome message uses their plan length');

// ---------- Paid mode and closing
await db.exec(`update public.site_settings set value = value || '{"mode":"paid","paid":{"title":"Coaching call","price":"₹999"}}' where key = 'booking'`);
b = await booking(); ok(b.mode === 'paid' && b.title === 'Coaching call' && b.price === '₹999', 'switching to paid changes the public page');
r = await anon(() => rpc('book_call', { ...person, email: 'paid@example.com', slot: b.slots[5] })); ok(r.ok && r.call.title === 'Coaching call', 'paid call booked');
ok((await one(`select kind from public.message_drafts where to_email = 'paid@example.com'`)).kind === 'welcome', 'paid booking gets the welcome message');
await db.exec(`update public.site_settings set value = value || '{"enabled":false}' where key = 'booking'`);
b = await booking(); ok(!b.enabled && !b.slots.length, 'booking can be switched off');

// ---------- Assessment to draft
await db.exec(`insert into public.leads (name, email, consent) values ('Dev Mehta', 'dev@example.com', true)`);
r = await g('google_form', { response_id: 'r1', name: 'Dev Mehta', email: '', answers: [{ q: 'Age', a: '29' }] }); ok(r.ok && r.id, 'form saved');
r = await g('google_form', { response_id: 'r1', name: 'Dev Mehta', answers: [{ q: 'Age', a: '29' }] }); ok(r.ok && !r.id, 'same response twice is ignored');
d = await one('select d.*, l.name lname from public.plan_drafts d left join public.leads l on l.id = d.lead_id'); ok(d.status === 'writing' && d.lname === 'Dev Mehta', 'draft started and matched by name');
await db.exec(`update public.plan_drafts set status = 'ready', plan = '{}' where id = '${d.id}'`);
ok((await one(`select count(*)::int n from public.email_outbox where template = 'coach_plan_draft'`)).n === 1, 'coach told when a draft is ready');

// ---------- Plan pages
await as('authenticated', admin, async () => {
  ok(!(await tryq(`insert into public.plan_pages (client_id, title, path) values ('${client}', '12-week plan', '${client}/a.html')`)).err, 'coach adds an uploaded page');
  ok((await tryq(`insert into public.plan_pages (client_id, title) values ('${client}', 'empty')`)).err, 'a page needs content');
  ok(!(await tryq(`insert into storage.objects (bucket_id, name) values ('plan-pages', '${client}/a.html')`)).err, 'coach uploads the file');
});
await as('authenticated', client, async () => {
  ok((await tryq('select * from public.plan_pages')).rows.length === 1, 'client sees their page');
  ok((await tryq(`select * from storage.objects where bucket_id = 'plan-pages'`)).rows.length === 1, 'client can open the file');
  ok((await tryq(`insert into storage.objects (bucket_id, name) values ('plan-pages', '${client}/evil.html')`)).err, 'client cannot upload pages');
});
await as('authenticated', other, async () => {
  ok(!(await tryq('select * from public.plan_pages')).rows.length, 'another client sees nothing');
  ok(!(await tryq(`select * from storage.objects where bucket_id = 'plan-pages'`)).rows.length, 'another client cannot open the file');
});
await db.exec('update public.plan_pages set is_active = false');
await as('authenticated', client, async () => ok(!(await tryq(`select * from storage.objects where bucket_id = 'plan-pages'`)).rows.length, 'archived page is closed'));

// ---------- Limits
await db.exec(`update public.coach_settings set value = value || '{"photos_per_day":2,"per_month":5}' where key = 'ai'`);
const take = (k) => as('service_role', '', async () => (await tryq(`select public.ai_take('${client}', '${k}') r`)).rows[0].r);
ok((await take('photo')).left === 1 && (await take('photo')).left === 0 && (await take('photo')).reason === 'day', 'daily photo limit');
await take('chat'); await take('chat'); await take('chat'); ok((await take('chat')).reason === 'month', 'monthly cap');

// ---------- Daily message
const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(new Date()).toLowerCase();
await db.exec(`insert into public.workout_plans (client_id, title, days) values ('${client}', 'Plan', '[{"name":"Day A","focus":"Upper body","weekday":"${wd}","exercises":[{"name":"Row","sets":"3","reps":"10"}]}]');
insert into public.nutrition_plans (client_id, title, meals) values ('${client}', 'Meals', '[{"name":"Lunch","items":[{"food":"Dal","quantity":"1 katori"}]}]');`);
const sent = async () => (await db.query(`select * from public.email_outbox where template = 'client_daily_plan'`)).rows;
await db.exec('select private.run_daily_message()'); ok((await sent()).length === 0, 'off until switched on');
const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date())) % 24;
await db.exec(`update public.coach_settings set value = '{"enabled":true,"hour":${hour}}' where key = 'daily'`);
await db.exec('select private.run_daily_message(); select private.run_daily_message()');
let m = await sent(); ok(m.length === 1 && m[0].subject === 'Today: Upper body' && m[0].data.session.exercises[0].name === 'Row' && m[0].data.meals[0].name === 'Lunch', `one message a day: ${JSON.stringify(m[0]?.subject)}`);
await as('authenticated', client, () => tryq(`update public.profiles set daily_message = false where id = '${client}'`));
await db.exec(`delete from public.email_outbox where template = 'client_daily_plan'; select private.run_daily_message()`); ok((await sent()).length === 0, 'client can switch it off');
const list = await as('authenticated', admin, async () => (await tryq('select public.daily_messages() r')).rows[0].r); ok(list.length === 2 && list.find((x) => x.id === client).plan.session.focus === 'Upper body' && !list.find((x) => x.id === other).plan, 'coach sees today for every client');
ok((await as('authenticated', admin, async () => (await tryq('select public.coach_counts() r')).rows[0].r)).drafts_ready === 1, 'menu counts');
done();
