// Runs google/Code.gs against stand-ins for Google's services.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../google/Code.gs', import.meta.url), 'utf8').replace('@@KEY@@', 'k'.repeat(48)).replace('@@URL@@', 'https://db.test');

function world({ advanced = true, account = 'transformwithpratik@gmail.com', answers = {}, quota = 100 } = {}) {
  const log = { posts: [], events: [], drafts: [], mails: [], triggers: [], sheets: {}, form: null, deleted: [] };
  const ev = (o) => ({ ...o, tags: o.tags || {}, getTag(k) { return this.tags[k]; }, setTag(k, v) { this.tags[k] = v; }, getMyStatus: () => o.status || 'OWNER', getTransparency: () => o.free ? 'TRANSPARENT' : 'OPAQUE', setTransparency(v) { this.free = v === 'TRANSPARENT'; }, getStartTime: () => o.start, getEndTime: () => o.end, getId: () => o.id, deleteEvent() { log.deleted.push(o.id); }, setTime(a, b) { this.start = a; this.end = b; this.moved = true; }, removeAllReminders() {} });
  const cal = { getEvents: () => log.events, getEventById: (id) => log.events.find((e) => e.id === id) || null, createEvent(title, start, end, opt) { const e = ev({ id: `e${log.events.length + 1}`, title, start, end, opt }); log.events.push(e); return e; } };
  const items = [{ title: 'Full Name' }, { title: 'Age' }];
  const form = { title: 'GetFitWithPratik Transformation Plan Details', desc: 'Welcome aboard.', getTitle() { return this.title; }, setTitle(t) { this.title = t; }, getDescription() { return this.desc; }, setDescription(d) { this.desc = d; }, getItems: () => items.map((i) => ({ getTitle: () => i.title })), collectsEmail: () => false, getPublishedUrl: () => 'https://docs.google.com/forms/d/e/1FAIpQLSe-ie1TSRHVQP40i6dDQ1R5MntJXaP4mpJ9NLY2mr-3m2JvDw/viewform',
    addTextItem() { const it = { title: '', setTitle(t) { this.title = t; return this; }, setHelpText() { return this; }, setRequired(r) { this.required = r; return this; }, setValidation() { return this; }, getIndex: () => items.length - 1 }; items.push(it); return it; }, moveItem(a, b) { items.splice(b, 0, items.splice(a, 1)[0]); }, items };
  log.form = form;
  const props = {};
  const book = { getId: () => 'S1', getUrl: () => 'https://docs.google.com/spreadsheets/d/S1', getSheets: () => Object.values(log.sheets), deleteSheet(s) { delete log.sheets[s.name]; }, getSheetByName: (n) => log.sheets[n] || null, insertSheet(n) { const s = { name: n, rows: [], clearContents() { this.rows = []; }, getLastRow() { return this.rows.length; }, setFrozenRows() {}, getRange(r, c, h, w) { return { setValues: (v) => { assert.equal(v.length, h); v.forEach((x) => assert.equal(x.length, w)); s.rows = v; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; } }; } }; log.sheets[n] = s; return s; } };
  const chain = (t) => ({ timeBased: () => chain(t), everyMinutes: (n) => chain({ ...t, every: `${n}m` }), everyHours: (n) => chain({ ...t, every: `${n}h` }), forForm: () => chain({ ...t, form: true }), onFormSubmit: () => chain(t), create: () => log.triggers.push(t) });
  const ctx = { console: { log() {}, warn() {}, error: (m) => { log.error = m; } }, Session: { getEffectiveUser: () => ({ getEmail: () => account }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => [...log.triggers], deleteTrigger: (t) => log.triggers.splice(log.triggers.indexOf(t), 1), newTrigger: (fn) => chain({ fn }) },
    CalendarApp: { getDefaultCalendar: () => cal, getAllCalendars: () => [{ ...cal, isSelected: () => true, getName: () => 'Main' }, { isSelected: () => true, getName: () => 'Holidays in India', getEvents: () => { throw new Error('should not be read'); } }, { isSelected: () => false, getName: () => 'Hidden', getEvents: () => { throw new Error('should not be read'); } }], GuestStatus: { NO: 'NO' }, EventTransparency: { TRANSPARENT: 'TRANSPARENT' } },
    GmailApp: { createDraft: (to, subject, body, o) => log.drafts.push({ to, subject, body, ...o }), sendEmail: (to, subject, text, o) => { if (to === 'bad@x') throw new Error('Invalid email'); log.mails.push({ to, subject, ...o }); } }, MailApp: { getRemainingDailyQuota: () => quota },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) }, SpreadsheetApp: { create: () => { book.insertSheet('Sheet1'); return book; }, openById: () => book },
    DriveApp: { getFilesByType: () => { let n = 0; return { hasNext: () => n < 1, next: () => { n += 1; return { getId: () => 'F1' }; } }; } }, MimeType: { GOOGLE_FORMS: 'x' }, FormApp: { openById: () => form, createTextValidation: () => ({ setHelpText() { return this; }, requireTextIsEmail() { return this; }, build() {} }) },
    UrlFetchApp: { fetch(url, o) { const body = JSON.parse(o.payload); log.posts.push({ url, body, headers: o.headers }); const key = url.split('/').pop() + (body.action ? `:${body.action}` : ''); const out = answers[key] ?? (key === 'google_sheet' ? [{ name: 'Leads', header: ['A', 'B'], rows: [['x', '=IMPORTXML("evil")'], ['+91 98', null]] }] : key === 'google_pull' ? { settings: {}, calls: [], drafts: [] } : key.endsWith(':claim') ? { emails: [] } : null); return { getResponseCode: () => 200, getContentText: () => (out === null ? '' : JSON.stringify(out)) }; } } };
  if (advanced) ctx.Calendar = { Events: { insert(r, id, o) { log.inserted = { r, o }; return { iCalUID: 'ical-1', hangoutLink: 'https://meet.google.com/abc-defg-hij' }; } } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { log, ctx, ev };
}
const call = { id: 'c1', name: 'Asha Rao', email: 'asha@example.com', title: 'Free intro call', when: 'Monday', start_at: '2027-01-04T02:00:00+00:00', end_at: '2027-01-04T02:30:00+00:00', manage_url: 'https://site/book/?call=k', status: 'booked', event_id: null, details: { Goal: 'fat_loss', Age: 30 } };

test('setup connects everything once, renames the form and is safe to repeat', () => {
  const { log, ctx } = world(); ctx.setup(); ctx.setup();
  assert.deepEqual(log.triggers.map((t) => t.fn).sort(), ['onFormReply', 'refreshSheet', 'sync']);
  assert.equal(log.form.title, 'Transform with Pratik Transformation Plan Details'); assert.equal(log.form.items[0].title, 'Email address'); assert.equal(log.form.items.length, 3);
  assert.equal(log.form.desc.match(/Gemini/g).length, 1);
  assert.equal(log.sheets.Leads.rows[1][1], "'=IMPORTXML(\"evil\")"); assert.equal(log.sheets.Leads.rows[2][0], "'+91 98"); assert.equal(log.sheets.Sheet1, undefined);
  assert.throws(() => world({ account: 'pratikjain226@gmail.com' }).ctx.setup(), /signed in as pratikjain226/);
});
test('sends only busy start and end times', () => {
  const w = world(); const d = (h) => new Date(Date.UTC(2027, 0, 4, h));
  w.log.events.push(w.ev({ id: 'a', title: 'Secret meeting', start: d(3), end: d(4) }), w.ev({ id: 'b', start: d(5), end: d(6), free: true }), w.ev({ id: 'c', start: d(7), end: d(8), status: 'NO' }), w.ev({ id: 'd', start: d(9), end: d(10), tags: { twp_call: 'c1' } }));
  w.ctx.sync(); const p = w.log.posts.find((x) => x.url.endsWith('google_pull'));
  assert.deepEqual(p.body.p.busy, [{ start: '2027-01-04T03:00:00.000Z', end: '2027-01-04T04:00:00.000Z' }]); assert.ok(!JSON.stringify(p.body).includes('Secret'));
});
test('a new call gets an invite with Meet, private notes and a draft', () => {
  const w = world({ answers: { google_pull: { settings: {}, calls: [call], drafts: [{ id: 'd1', to: 'asha@example.com', subject: 'Hi', body: 'Hi Asha,\n👉 https://forms.gle/x <b>' }] } } }); w.ctx.sync();
  assert.equal(w.log.inserted.o.sendUpdates, 'all'); assert.equal(w.log.inserted.r.extendedProperties.shared.twp_call, 'c1'); assert.ok(!/fat|Age/.test(w.log.inserted.r.description), 'their answers are not in the shared invite');
  assert.equal(w.log.events[0].title, 'Prep: Asha Rao'); assert.ok(w.log.events[0].free); assert.equal(w.log.events[0].opt.guests, undefined);
  assert.match(w.log.drafts[0].htmlBody, /&#128073; <a href="https:\/\/forms\.gle\/x">/); assert.match(w.log.drafts[0].htmlBody, /&lt;b&gt;/);
  const r = w.log.posts.find((x) => x.url.endsWith('google_report')).body.p; assert.deepEqual(r, { calls: [{ event_id: 'ical-1', meet_url: 'https://meet.google.com/abc-defg-hij', id: 'c1', start_at: call.start_at }], drafts: ['d1'] });
});
test('works without the Calendar service, moves and cancels', () => {
  let w = world({ advanced: false, answers: { google_pull: { settings: {}, calls: [call], drafts: [] } } }); w.ctx.sync(); assert.equal(w.log.events[0].opt.guests, 'asha@example.com'); assert.equal(w.log.events[0].tags.twp_call, 'c1');
  w = world({ answers: { google_pull: { settings: {}, calls: [{ ...call, event_id: 'z' }], drafts: [] } } }); w.log.events.push(w.ev({ id: 'z', start: 1, end: 2, tags: { twp_call: 'c1' } })); w.ctx.sync(); assert.ok(w.log.events[0].moved); assert.equal(w.log.inserted, undefined);
  w = world({ answers: { google_pull: { settings: {}, calls: [{ ...call, event_id: 'z', status: 'cancelled' }], drafts: [] } } }); w.log.events.push(w.ev({ id: 'z', start: 1, end: 2, tags: { twp_call: 'c1' } })); w.ctx.sync(); assert.deepEqual(w.log.deleted, ['z']);
});
test('sends queued emails within the Gmail limit and reports failures', () => {
  const emails = [{ id: 1, to: 'a@x.co', subject: 'S', html: '<p>', text: 't' }, { id: 2, to: 'bad@x', subject: 'S', html: '', text: '' }];
  let w = world({ answers: { 'send-email:claim': { emails } }, quota: 14 }); w.ctx.sync();
  assert.equal(w.log.posts.find((x) => x.body.action === 'claim').body.max, 4); assert.deepEqual(w.log.posts.find((x) => x.body.action === 'report').body.sent, [1]); assert.equal(w.log.posts.find((x) => x.body.action === 'report').body.failed[0].id, 2);
  w = world({ quota: 5 }); w.ctx.sync(); assert.ok(!w.log.posts.some((x) => x.body.action === 'claim'));
  w = world({ answers: { google_pull: { settings: { emails: false }, calls: [], drafts: [] } } }); w.ctx.sync(); assert.ok(!w.log.posts.some((x) => x.body.action === 'claim'));
});
test('form replies carry name, email and answers', () => {
  const w = world(); const item = (q, a) => ({ getItem: () => ({ getTitle: () => q }), getResponse: () => a });
  w.ctx.onFormReply({ response: { getId: () => 'r1', getRespondentEmail: () => '', getItemResponses: () => [item('Email address', 'dev@example.com'), item('Full Name', 'Dev Mehta'), item('Goals', ['Fat loss', 'Strength']), item('Supplements', '')] } });
  assert.deepEqual(w.log.posts[0].body.p, { response_id: 'r1', name: 'Dev Mehta', email: 'dev@example.com', answers: [{ q: 'Email address', a: 'dev@example.com' }, { q: 'Full Name', a: 'Dev Mehta' }, { q: 'Goals', a: 'Fat loss, Strength' }] });
});
