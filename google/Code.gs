/**
 * Transform with Pratik: Google link.
 * Lives in the transformwithpratik@gmail.com account and connects it to the website. Every 5 minutes it
 *   - tells the website when you are busy (start and end times only, never titles or guests)
 *   - puts new calls in your calendar with a Google Meet link, and moves or removes changed ones
 *   - saves ready-to-send replies in Gmail drafts
 *   - sends the website's notification emails from your Gmail (up to Gmail's daily limit)
 * Once an hour it refreshes a private Google Sheet, and each assessment form reply goes straight to the dashboard.
 *
 * To set it up: Dashboard > Google link shows this script with your key filled in, and the steps.
 */
var CONFIG = {
  url: '@@URL@@',
  anon: '@@ANON@@',
  key: '@@KEY@@',
  account: 'transformwithpratik@gmail.com',
  form: '1FAIpQLSe-ie1TSRHVQP40i6dDQ1R5MntJXaP4mpJ9NLY2mr-3m2JvDw',
  sheet: 'Transform with Pratik: clients and calls',
  brand: 'Transform with Pratik'
};

/** Run this once. Google asks for permission, then everything runs by itself. */
function setup() {
  var me = Session.getEffectiveUser().getEmail();
  if (me && me.toLowerCase() !== CONFIG.account) throw new Error('You are signed in as ' + me + '. Open this script in ' + CONFIG.account + ' instead.');
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('refreshSheet').timeBased().everyHours(1).create();
  var notes = [];
  var form = findForm_();
  if (form) {
    notes = notes.concat(tidyForm_(form));
    ScriptApp.newTrigger('onFormReply').forForm(form).onFormSubmit().create();
    notes.push('Assessment form connected.');
  } else notes.push('Assessment form NOT found in this account, so form replies will not arrive. Check CONFIG.form.');
  if (typeof Calendar === 'undefined') notes.push('Google Calendar API is not added yet (Services, then +), so calls will have no Meet link.');
  refreshSheet();
  sync();
  notes.push('Done. The dashboard shows "Connected" now.');
  console.log(notes.join('\n'));
  return notes;
}

/** Every 5 minutes. */
function sync() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var work = rpc_('google_pull', { account: Session.getEffectiveUser().getEmail(), sheet_url: sheetUrl_(), busy: busyTimes_() });
    var done = { calls: [], drafts: [] };
    (work.calls || []).forEach(function (c) {
      try { var r = putInCalendar_(c); r.id = c.id; r.start_at = c.start_at; done.calls.push(r); } catch (e) { console.error('Calendar, ' + c.when + ': ' + e.message); }
    });
    (work.drafts || []).forEach(function (d) {
      try { GmailApp.createDraft(d.to, d.subject, d.body, { htmlBody: toHtml_(d.body), name: 'Pratik Jain' }); done.drafts.push(d.id); } catch (e) { console.error('Draft: ' + e.message); }
    });
    if (done.calls.length || done.drafts.length) rpc_('google_report', done);
    if (work.settings.emails !== false) sendEmails_();
  } finally { lock.releaseLock(); }
}

/** Busy times for the next 60 days. Skips free, declined and all-day "free" events, and the calls this script made. */
function busyTimes_() {
  var from = new Date(); var to = new Date(from.getTime() + 60 * 864e5);
  // Every calendar ticked in this account counts, so a personal calendar shared with it also blocks times.
  var cals = CalendarApp.getAllCalendars().filter(function (c) { return c.isSelected() && !/holiday|birthday/i.test(c.getName()); });
  var events = cals.reduce(function (all, c) { return all.concat(c.getEvents(from, to)); }, []);
  return events.filter(function (e) {
    if (e.getTag('twp_call')) return false;
    if (e.getMyStatus() === CalendarApp.GuestStatus.NO) return false;
    if (e.getTransparency && e.getTransparency() === CalendarApp.EventTransparency.TRANSPARENT) return false;
    return true;
  }).map(function (e) { return { start: e.getStartTime().toISOString(), end: e.getEndTime().toISOString() }; });
}

function putInCalendar_(c) {
  var cal = CalendarApp.getDefaultCalendar();
  var event = c.event_id ? cal.getEventById(c.event_id) : null;
  if (c.status === 'cancelled') { if (event) event.deleteEvent(); return {}; }
  var start = new Date(c.start_at); var end = new Date(c.end_at);
  if (event) { event.setTime(start, end); return { event_id: c.event_id }; }
  var title = c.title + ': ' + c.name;
  var d = c.details || {};
  // Shown to the client too, because they are invited. Their answers stay out of it and come to you by email.
  var about = 'Call with Pratik Jain, ' + CONFIG.brand + '.\n\nMove or cancel: ' + c.manage_url;
  if (typeof Calendar !== 'undefined') {
    var made = Calendar.Events.insert({
      summary: title, description: about, start: { dateTime: start.toISOString() }, end: { dateTime: end.toISOString() },
      attendees: [{ email: c.email, displayName: c.name }], guestsCanSeeOtherGuests: false,
      extendedProperties: { shared: { twp_call: c.id } }, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] },
      conferenceData: { createRequest: { requestId: c.id, conferenceSolutionKey: { type: 'hangoutsMeet' } } }
    }, 'primary', { conferenceDataVersion: 1, sendUpdates: 'all' });
    if (d.Goal) notesEvent_(cal, c, d, start, end);
    return { event_id: made.iCalUID, meet_url: made.hangoutLink || '' };
  }
  event = cal.createEvent(title, start, end, { description: about, guests: c.email, sendInvites: true });
  event.setTag('twp_call', c.id);
  if (d.Goal) notesEvent_(cal, c, d, start, end);
  return { event_id: event.getId() };
}

/** Your private notes for the call, as a separate 10-minute event just before it, marked free. */
function notesEvent_(cal, c, d, start) {
  var lines = Object.keys(d).map(function (k) { return k + ': ' + String(d[k]).replace(/_/g, ' '); });
  var e = cal.createEvent('Prep: ' + c.name, new Date(start.getTime() - 10 * 60e3), start, { description: lines.join('\n') + (c.whatsapp ? '\nWhatsApp: ' + c.whatsapp : '') + '\n\nOnly you can see this.' });
  e.setTag('twp_call', c.id);
  if (e.setTransparency) e.setTransparency(CalendarApp.EventTransparency.TRANSPARENT);
  e.removeAllReminders();
}

function sendEmails_() {
  var room = MailApp.getRemainingDailyQuota() - 10; // keep a few for you
  if (room < 1) { console.warn('Gmail daily limit reached. The rest go out tomorrow.'); return; }
  var got = post_('/functions/v1/send-email', { action: 'claim', key: CONFIG.key, max: Math.min(20, room) });
  if (!got.emails || !got.emails.length) return;
  var sent = []; var failed = [];
  got.emails.forEach(function (m) {
    try { GmailApp.sendEmail(m.to, m.subject, m.text, { htmlBody: m.html, name: CONFIG.brand }); sent.push(m.id); } catch (e) { failed.push({ id: m.id, error: e.message }); }
  });
  post_('/functions/v1/send-email', { action: 'report', key: CONFIG.key, sent: sent, failed: failed });
}

/** Runs when someone submits the assessment form. */
function onFormReply(e) {
  var res = e.response; var name = ''; var email = res.getRespondentEmail ? res.getRespondentEmail() : '';
  var answers = res.getItemResponses().map(function (x) {
    var q = x.getItem().getTitle(); var a = x.getResponse(); a = Array.isArray(a) ? a.join(', ') : String(a == null ? '' : a);
    if (!name && /name/i.test(q) && !/user ?name/i.test(q)) name = a;
    if (!email && /e-?mail/i.test(q)) email = a;
    return { q: q, a: a };
  }).filter(function (x) { return x.a; });
  rpc_('google_form', { response_id: res.getId(), name: name, email: email, answers: answers });
}

/** Rewrites the private sheet from the website's data. Edit in the dashboard, not here. */
function refreshSheet() {
  var tabs = rpc_('google_sheet');
  var book = openSheet_();
  tabs.forEach(function (t) {
    var s = book.getSheetByName(t.name) || book.insertSheet(t.name);
    var rows = [t.header].concat(t.rows).map(function (r) { return r.map(safeCell_); });
    s.clearContents();
    s.getRange(1, 1, rows.length, t.header.length).setValues(rows);
    s.getRange(1, 1, 1, t.header.length).setFontWeight('bold').setBackground('#FFD400').setFontColor('#0A0A0A');
    s.setFrozenRows(1);
  });
  var blank = book.getSheetByName('Sheet1');
  if (blank && book.getSheets().length > 1 && blank.getLastRow() === 0) book.deleteSheet(blank);
}

// ---------------------------------------------------------------- helpers
/** Text from visitors can never become a formula. */
function safeCell_(v) { return v == null ? '' : typeof v === 'string' && /^[=+\-@\t]/.test(v) ? "'" + v : v; }

function openSheet_() {
  var store = PropertiesService.getScriptProperties(); var id = store.getProperty('sheet');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { console.warn('Sheet was deleted, making a new one.'); } }
  var book = SpreadsheetApp.create(CONFIG.sheet); store.setProperty('sheet', book.getId()); store.setProperty('sheet_url', book.getUrl());
  return book;
}
function sheetUrl_() { return PropertiesService.getScriptProperties().getProperty('sheet_url') || ''; }

function findForm_() {
  var files = DriveApp.getFilesByType(MimeType.GOOGLE_FORMS);
  while (files.hasNext()) {
    var f = files.next();
    try { var form = FormApp.openById(f.getId()); if (form.getPublishedUrl().indexOf(CONFIG.form) > -1) return form; } catch (e) { /* not ours */ }
  }
  return null;
}
/** Old brand name out, an email question in (that is how replies are matched to enquiries), and a line about how answers are used. */
function tidyForm_(form) {
  var notes = []; var old = /get\s*fit\s*with\s*pratik/ig;
  if (old.test(form.getTitle())) { form.setTitle(form.getTitle().replace(old, CONFIG.brand)); notes.push('Form title now says ' + CONFIG.brand + '.'); }
  var about = form.getDescription() || ''; var next = about.replace(old, CONFIG.brand);
  if (next.indexOf('Gemini') === -1) next += '\n\nHow your answers are used: they go to Pratik\'s private client records. Google Gemini, an AI service, helps write a first draft of your plan, and Pratik checks and edits it before you see it. For adults aged 18 and over.';
  if (next !== about) form.setDescription(next);
  var hasEmail = form.getItems().some(function (i) { return /e-?mail/i.test(i.getTitle()); }) || (form.collectsEmail && form.collectsEmail());
  if (!hasEmail) {
    var q = form.addTextItem().setTitle('Email address').setHelpText('Use the same email you booked your call with.').setRequired(true);
    q.setValidation(FormApp.createTextValidation().setHelpText('Enter a valid email address.').requireTextIsEmail().build());
    form.moveItem(q.getIndex(), 0); notes.push('Added an email question at the top of the form.');
  }
  return notes;
}

/** Line breaks, links and emojis that survive every mail app. */
function toHtml_(t) {
  var s = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>');
  var out = '';
  for (var i = 0; i < s.length; i++) { var c = s.codePointAt(i); if (c > 0xffff) i++; out += c > 126 ? '&#' + c + ';' : String.fromCodePoint(c); }
  return '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6">' + out + '</div>';
}

function rpc_(name, p) { return post_('/rest/v1/rpc/' + name, p === undefined ? { p_key: CONFIG.key } : { p_key: CONFIG.key, p: p }); }
function post_(path, body) {
  var r = UrlFetchApp.fetch(CONFIG.url + path, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true, headers: { apikey: CONFIG.anon, Authorization: 'Bearer ' + CONFIG.anon } });
  var text = r.getContentText(); var code = r.getResponseCode();
  if (code >= 300) throw new Error('Website said ' + code + ': ' + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}
