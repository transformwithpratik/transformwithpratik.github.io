// Interaction flows: forms submit, data lands in the (fake) database, and the UI reflects it.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export default async function flows(t) {
  const { suite, newContext, watch, settle, checkLayout, fail, BASE, backend, shots, ADMIN, CLIENT } = t;
  const db = backend.db;
  const count = (table, pred = () => true) => db.table(table).filter(pred).length;
  const today = new Date().toISOString().slice(0, 10);
  const expect = (cond, where, msg) => { if (!cond) fail(where, msg); };
  const errorsOf = (page) => page.$$eval('.field-error', (els) => els.map((e) => e.textContent.trim()).filter(Boolean));

  async function page390() {
    const ctx = await newContext(390);
    const page = await ctx.newPage();
    watch(page);
    return { ctx, page };
  }
  const issuesSince = (page, n, where, ok = null) => page.__issues.slice(n).filter((i) => !ok?.test(i)).forEach((i) => fail(where, i));

  await suite('flow: mobile menu', async () => {
    const { ctx, page } = await page390();
    await page.goto(`${BASE}/`); await settle(page);
    await page.click('[data-menu-open]');
    expect(await page.isVisible('#mobile-nav'), 'menu', 'mobile menu did not open');
    const area = await page.$eval('#mobile-nav', (m) => { const b = m.getBoundingClientRect(); const last = [...m.querySelectorAll('a')].at(-1); last.scrollIntoView({ behavior: 'instant', block: 'nearest' }); const l = last.getBoundingClientRect(); return { h: b.height, all: l.bottom <= innerHeight && document.elementFromPoint(l.x + 5, l.y + 5)?.closest('#mobile-nav') !== null }; });
    expect(area.h > 700 && area.all, 'menu', `menu links cannot be reached: ${JSON.stringify(area)}`);
    expect(await page.getAttribute('[data-menu-open]', 'aria-expanded') === 'true', 'menu', 'aria-expanded not set');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    expect(!(await page.isVisible('#mobile-nav')), 'menu', 'Escape did not close the menu');
    await ctx.close();
  });

  await suite('flow: calculator', async () => {
    const { ctx, page } = await page390();
    const where = 'calculator';
    await page.goto(`${BASE}/calculator/`); await settle(page);
    expect(!(await page.isVisible('#panel-calories [data-height-imperial]')), where, 'imperial height fields visible in metric mode');
    await page.click('#calcForm button[type=submit]');
    expect((await errorsOf(page)).length >= 3, where, 'empty submit did not show validation errors');
    await page.check('#calcForm input[name=sex][value=male]', { force: true });
    await page.fill('#c-age', '32');
    await page.fill('#c-weight', '82');
    await page.fill('#c-height', '176');
    await page.selectOption('#c-activity', { index: 2 });
    await page.check('#calcForm input[name=goal][value=lose]', { force: true });
    await page.click('#calcForm button[type=submit]');
    await page.waitForTimeout(300);
    const res = await page.textContent('[data-result]');
    expect(/kcal/i.test(res) && /\d,\d{3}|\d{4}/.test(res), where, `no calorie result: ${res.slice(0, 120)}`);
    expect(/protein/i.test(res), where, 'no protein target in result');
    await page.screenshot({ path: join(shots, 'flow-calculator-result-390.png'), fullPage: true });
    // Switch units: values convert and imperial height fields appear.
    await page.click('[data-units=imperial]');
    await page.waitForTimeout(200);
    expect(await page.isVisible('#panel-calories [data-height-imperial]'), where, 'imperial height fields hidden in imperial mode');
    const lb = Number(await page.inputValue('#c-weight'));
    expect(lb > 175 && lb < 186, where, `82 kg converted to ${lb} lb`);
    for (const tab of ['protein', 'bmi', 'whtr', 'water']) {
      await page.click(`#tab-${tab}`);
      expect(await page.isVisible(`#panel-${tab}`), where, `${tab} tab did not open`);
    }
    await checkLayout(page, where);
    await ctx.close();
  });

  await suite('flow: booking', async () => {
    const { ctx, page } = await page390();
    const where = 'book';
    const n = page.__issues.length;
    await page.goto(`${BASE}/book/`); await settle(page);
    const onStep2 = () => page.isVisible('#l-name');
    expect(!(await onStep2()), where, 'step 2 visible before a time is picked');
    await page.click('[data-next]');
    expect((await errorsOf(page)).some((x) => /Pick a time/.test(x)) && !(await onStep2()), where, 'could continue without a time');
    const days = await page.$$eval('.day-chip', (b) => b.map((x) => x.dataset.day));
    expect(days.length >= 5 && days.every((d) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())), where, `weekend or missing days: ${days}`);
    await page.click('.day-chip:nth-child(2)');
    const times = await page.$$eval('.slots .choice', (x) => x.map((y) => y.textContent.trim()));
    expect(times.length === 15 && /^7:00/.test(times[0]) && /10:30/.test(times.at(-1)), where, `unexpected times: ${times}`);
    await page.screenshot({ path: join(shots, 'flow-book-times-390.png'), fullPage: true });
    await page.click('.slots .choice:nth-child(2)');
    await page.click('[data-next]'); await page.waitForTimeout(250);
    expect(await onStep2(), where, 'did not move to step 2');
    expect(/7:30/.test(await page.textContent('[data-picked]')), where, 'picked time not shown on step 2');
    await page.click('form button[type=submit]'); await page.waitForTimeout(200);
    expect((await errorsOf(page)).length >= 7, where, 'empty details accepted');
    for (const [k, v] of Object.entries({ name: 'Test Booker', email: 'Booker@Example.com', whatsapp: '+91 98765 43210', age: '29', height_cm: '172', weight_kg: '78' })) await page.fill(`#leadForm input[name=${k}]`, v);
    await page.check('input[name=goal][value=fat_loss]', { force: true });
    await page.click('.more-details summary');
    await page.click('.choice:has([name=workout_location][value=gym])');
    await page.fill('textarea[name=biggest_challenge]', 'Late meetings');
    await page.check('input[name=consent]', { force: true });
    await page.screenshot({ path: join(shots, 'flow-book-details-390.png'), fullPage: true });
    await page.click('form button[type=submit]');
    await page.waitForSelector('[data-success-view]:not([hidden])', { timeout: 4000 }).catch(() => {});
    expect(await page.isVisible('[data-success-view]'), where, `success view not shown: ${await errorsOf(page)}`);
    const lead = db.table('leads').find((l) => l.email === 'booker@example.com'); const call = db.table('calls').find((c) => c.email === 'booker@example.com');
    expect(lead?.goal === 'fat_loss' && lead.workout_location === 'gym' && lead.biggest_challenge === 'Late meetings' && lead.status === 'consult_booked', where, `lead not stored correctly: ${JSON.stringify(lead)?.slice(0, 200)}`);
    expect(call?.lead_id === lead?.id && new Date(call.start_at).getUTCHours() === 2, where, `call not stored: ${JSON.stringify(call)}`);
    expect(!!(await page.$('[data-success-view] a[href*="wa.me"]')) && !!(await page.$('[data-success-view] a[href*="calendar.google.com"]')), where, 'WhatsApp or calendar button missing');
    await checkLayout(page, where);
    await page.screenshot({ path: join(shots, 'flow-book-success-390.png'), fullPage: true });

    // The private link: move, then cancel.
    await page.click('[data-success-view] a[href*="?call="]'); await settle(page);
    expect(/Hi Test, here is your call/.test(await page.textContent('[data-manage-view]')), where, 'manage page did not load');
    await page.click('[data-move]');
    expect(!(await page.$(`[data-move-slots] input[value="${call.start_at}"]`)), where, 'own booked time offered again');
    await page.click('.slots .choice:nth-child(1)');
    await page.click('[data-move-form] [type=submit]'); await page.waitForTimeout(400);
    expect(new Date(call.start_at).getUTCMinutes() === 30 && new Date(call.start_at).getUTCHours() === 1 || !/7:30/.test(await page.textContent('.call-when')), where, 'call did not move');
    await page.screenshot({ path: join(shots, 'flow-book-manage-390.png'), fullPage: true });
    await page.click('[data-cancel]'); await page.click('dialog .btn-danger'); await page.waitForTimeout(400);
    expect(call.status === 'cancelled' && /cancelled/.test(await page.textContent('[data-manage-view]')), where, 'call not cancelled');
    await page.goto(`${BASE}/book/?call=99999999-9999-4999-8999-999999999999`); await settle(page);
    expect(/does not work/.test(await page.textContent('[data-manage-view]')), where, 'unknown link not explained');

    // No time suits: a plain enquiry.
    await page.goto(`${BASE}/book/?goal=muscle_gain&age=33`); await settle(page);
    await page.click('[data-no-slot]'); await page.waitForTimeout(200);
    expect((await page.inputValue('#leadForm input[name=age]')) === '33' && await page.isChecked('input[name=goal][value=muscle_gain]'), where, 'calculator values not carried over');
    for (const [k, v] of Object.entries({ name: 'No Slot', email: 'noslot@example.com', whatsapp: '9876500000', height_cm: '180', weight_kg: '70' })) await page.fill(`#leadForm input[name=${k}]`, v);
    await page.check('input[name=consent]', { force: true }); await page.click('form button[type=submit]'); await page.waitForTimeout(500);
    expect(db.table('leads').some((l) => l.email === 'noslot@example.com') && !db.table('calls').some((c) => c.email === 'noslot@example.com'), where, 'enquiry without a time failed');
    // Booking switched off: straight to the enquiry form.
    const b = db.table('site_settings').find((x) => x.key === 'booking').value; b.enabled = false;
    await page.goto(`${BASE}/book/`); await settle(page);
    expect(await onStep2() && !(await page.isVisible('[data-slots]')) && /Start your transformation/.test(await page.textContent('h1')), where, 'closed booking does not fall back to the enquiry form');
    b.enabled = true; b.mode = 'paid';
    await page.goto(`${BASE}/book/`); await settle(page);
    expect(/₹999/.test(await page.textContent('[data-book-note]')) && /coaching call/.test(await page.textContent('h1')), where, 'paid mode does not show the price');
    b.mode = 'intro';
    issuesSince(page, n, where);
    await ctx.close();
  });

  await suite('flow: calls and hours', async () => {
    const ctx = await newContext(1280); const page = await ctx.newPage(); watch(page); const where = 'calls';
    await t.login(page, ADMIN); const n = page.__issues.length;
    const setting = () => db.table('site_settings').find((x) => x.key === 'booking').value;
    await page.goto(`${BASE}/admin/#calls`); await settle(page);
    await page.click('[data-mark=done]'); await page.waitForTimeout(400);
    expect(db.table('calls').find((c) => c.id === 'ca2').status === 'done', where, 'past call not marked done');
    await page.click('[data-add-window]');
    await page.click('[data-w="4"] .choice:nth-child(6)'); // add Saturday
    await page.fill('[data-w="4"] [data-a]', '18:00'); await page.fill('[data-w="4"] [data-b]', '17:00');
    await page.click('[data-hours] [type=submit]'); await page.waitForTimeout(200);
    expect(setting().windows.length === 4 && /end time/.test(await page.textContent('[data-hours-error]')), where, 'backwards hours accepted');
    await page.fill('[data-w="4"] [data-b]', '19:00');
    await page.click('.choice:has([name=mode][value=paid])'); await page.fill('#bk-price', '₹1,499');
    await page.selectOption('#bk-notice', '12'); await page.click('[data-hours] [type=submit]'); await page.waitForTimeout(400);
    const v = setting();
    expect(v.windows.length === 5 && v.windows[4].days.includes(6) && v.mode === 'paid' && v.paid.price === '₹1,499' && v.intro.title === 'Free intro call' && v.notice_hours === 12, where, `hours not saved: ${JSON.stringify(v).slice(0, 400)}`);
    Object.assign(v, { mode: 'intro', notice_hours: 4 }); v.windows.pop();
    const day = backend.rpc.get_booking().slots[0].slice(0, 10); const before = backend.rpc.get_booking().slots.length;
    await page.fill('#bl-day', day); await page.click('[data-block] button'); await page.waitForTimeout(500);
    expect(backend.rpc.get_booking().slots.length < before, where, 'blocked day still bookable');
    await page.click('[data-unblock]'); await page.waitForTimeout(400);
    expect(backend.rpc.get_booking().slots.length === before, where, 'day not opened again');
    await page.click('.draft-row:has([data-dismiss=md1]) summary'); await page.click('[data-dismiss=md1]'); await page.waitForTimeout(400);
    expect(db.table('message_drafts').find((d) => d.id === 'md1').status === 'dismissed', where, 'reply not hidden');
    await page.click('[data-cancel="ca1"]'); await page.click('dialog .btn-danger'); await page.waitForTimeout(400);
    expect(db.table('calls').find((c) => c.id === 'ca1').status === 'cancelled', where, 'coach could not cancel');
    // Google and AI settings
    await page.goto(`${BASE}/admin/#automation`); await settle(page);
    await page.click('[data-see=welcome]');
    expect(/Hi Asha/.test(await page.textContent('[data-seen=welcome]')), where, 'message preview does not fill in the name');
    await page.fill('#ms-welcome-s', 'Welcome to the team'); await page.click('[data-save=messages] [type=submit]'); await page.waitForTimeout(300);
    await page.fill('#ai-p', '5'); await page.click('[data-save=ai] [type=submit]'); await page.waitForTimeout(300);
    await page.check('[data-save=daily] [name=enabled]'); await page.selectOption('#dl-h', '7'); await page.click('[data-save=daily] [type=submit]'); await page.waitForTimeout(500);
    const cs = (k) => db.table('coach_settings').find((x) => x.key === k).value;
    expect(cs('messages').welcome_subject === 'Welcome to the team' && /Welcome aboard!/.test(cs('messages').welcome_body) && cs('ai').photos_per_day === 5 && cs('ai').enabled === true && cs('daily').enabled && cs('daily').hour === 7, where, `settings not saved: ${JSON.stringify(db.table('coach_settings')).slice(0, 300)}`);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('[data-copy-script]'); await page.waitForTimeout(500);
    const script = await page.evaluate(() => navigator.clipboard.readText());
    expect(/test-link-key/.test(script) && !/@@/.test(script) && /function setup/.test(script), where, 'script copied without the key');
    await page.goto(`${BASE}/admin/#today`); await settle(page);
    await page.click('.draft-row summary');
    const wa = await page.getAttribute('.draft-row a[href*="wa.me"]', 'href');
    expect(/Workout/.test(decodeURIComponent(wa)) && /Moong dal chilla/.test(decodeURIComponent(wa)), where, `WhatsApp text is wrong: ${wa?.slice(0, 200)}`);
    issuesSince(page, n, where); await ctx.close();
  });

  await suite('flow: plan drafts', async () => {
    const ctx = await newContext(1280); const page = await ctx.newPage(); watch(page); const where = 'plans';
    await t.login(page, ADMIN); const n = page.__issues.length;
    await page.goto(`${BASE}/admin/#draft/dr2`); await settle(page);
    expect(/under 18/.test(await page.textContent('[data-view], main')) && !(await page.$('[data-editor]')), where, 'stopped draft shows an editor');
    await page.goto(`${BASE}/admin/#draft/dr1`); await settle(page);
    expect(!(await page.$('.dl b')), where, 'form answers are not escaped');
    expect((await page.inputValue('[data-client]')) === CLIENT.id, where, 'client not matched by email');
    await page.fill('#pe-t-kcal', '1900'); await page.fill('#pe-title', 'Lead 12 week plan <script>');
    await page.click('[data-preview]'); await page.waitForSelector('.plan-preview iframe');
    const frame = await (await page.$('.plan-preview iframe')).contentFrame(); await frame.waitForSelector('.cards canvas', { timeout: 5000 }).catch(() => {});
    expect((await frame.$$('.cards canvas')).length >= 4, where, 'preview has no moving exercises');
    expect((await frame.title()) === 'Lead 12 week plan <script>', where, `title not escaped: ${await frame.title()}`);
    expect(await frame.evaluate(() => { try { return !parent.document; } catch { return true; } }), where, 'plan frame can reach the site');
    await page.waitForTimeout(500); await page.screenshot({ path: join(shots, 'flow-plan-preview-1280.png') });
    await page.click('.plan-preview [data-close]');
    const items = await page.$$('[data-day="0"] [data-item]'); await page.click('[data-rm-ex="0:0"]');
    expect((await page.$$('[data-day="0"] [data-item]')).length === items.length - 1, where, 'exercise not removed');
    expect((await page.inputValue('#pe-t-kcal')) === '1900', where, 'edit lost when a row was removed');
    await page.click('[data-act="1"]'); await page.click('dialog .btn-primary'); await page.waitForTimeout(900);
    const pp = db.table('plan_pages').find((x) => x.client_id === CLIENT.id && x.is_active);
    const live = db.table('plans').find((x) => x.client_id === CLIENT.id && x.is_active); const wp = db.table('workout_plans').find((x) => x.client_id === CLIENT.id && x.is_active);
    expect(pp?.plan && live.daily_calories === 1900 && wp.days.every((d) => d.weekday) && wp.days[0].exercises.length === items.length - 1 && db.table('plan_drafts').find((d) => d.id === 'dr1').status === 'published', where, `publish incomplete: ${JSON.stringify({ kcal: live.daily_calories, days: wp.days.map((d) => d.weekday) })}`);
    // Upload a page made elsewhere.
    await page.goto(`${BASE}/admin/#client/${CLIENT.id}/plan`); await settle(page);
    await page.setInputFiles('[data-upload]', { name: 'plan.html', mimeType: 'text/html', buffer: Buffer.from('<!doctype html><html><head><title>Uploaded plan</title></head><body><h1 id="x">Hello</h1><script>try{parent.document.body.innerHTML="hacked"}catch(e){document.getElementById("x").textContent="Sealed"}</script></body></html>') });
    await page.waitForTimeout(700);
    const act = db.table('plan_pages').filter((x) => x.client_id === CLIENT.id && x.is_active);
    expect(act.length === 1 && act[0].title === 'Uploaded plan' && act[0].path.startsWith(`${CLIENT.id}/`), where, `upload wrong: ${JSON.stringify(act).slice(0, 200)}`);
    await page.setInputFiles('[data-upload]', { name: 'x.html', mimeType: 'text/html', buffer: Buffer.from('just words') }); await page.waitForTimeout(300);
    expect(db.table('plan_pages').length === 2, where, 'a non-page file was accepted');
    // The weekday survives an edit in the plan builder.
    const sel = await page.$('[data-dw]'); expect(sel && (await sel.inputValue()) === wp.days[0].weekday, where, 'weekday not shown in the plan builder');
    issuesSince(page, n, where); await ctx.close();

    const { ctx: c2, page: p2 } = await page390(); await t.login(p2, CLIENT); const m = p2.__issues.length;
    await p2.goto(`${BASE}/portal/plan/`); await settle(p2);
    await p2.click('[data-open-plan]'); await p2.waitForSelector('.plan-full iframe');
    const f2 = await (await p2.$('.plan-full iframe')).contentFrame(); await f2.waitForSelector('#x'); await p2.waitForTimeout(200);
    expect((await f2.textContent('#x')) === 'Sealed' && !(await p2.textContent('body')).startsWith('hacked'), where, 'uploaded page is not sealed off');
    await p2.keyboard.press('Escape'); expect(!(await p2.$('.plan-full')), where, 'Escape does not close the plan');
    db.table('plan_pages').forEach((x) => { x.is_active = !!x.plan; });
    await p2.goto(`${BASE}/portal/plan/#animated`); await p2.reload(); await settle(p2); await p2.waitForSelector('.plan-full iframe', { timeout: 4000 }).catch(() => fail(where, 'link to the animated plan did not open it'));
    const f3 = await (await p2.$('.plan-full iframe')).contentFrame(); await f3.waitForSelector('.cards canvas'); await p2.waitForTimeout(600);
    expect((await f3.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, where, 'animated plan is wider than the phone');
    await p2.screenshot({ path: join(shots, 'flow-plan-client-390.png') });
    await f3.evaluate(() => document.querySelector('#train').scrollIntoView()); await p2.waitForTimeout(500); await p2.screenshot({ path: join(shots, 'flow-plan-client-train-390.png') });
    issuesSince(p2, m, where); await c2.close();
  });

  await suite('flow: food helper', async () => {
    const { ctx, page } = await page390(); const where = 'helper';
    await t.login(page, CLIENT); const n = page.__issues.length;
    await page.goto(`${BASE}/portal/ask/`); await settle(page);
    await page.click('[data-agree] button'); expect(/Tick the box/.test(await page.textContent('[data-err]')), where, 'agreement not required');
    await page.screenshot({ path: join(shots, 'flow-ask-agree-390.png'), fullPage: true });
    await page.check('[data-agree] [name=agree]'); await page.click('[data-agree] button'); await settle(page);
    expect(db.table('ai_consents').some((c) => c.client_id === CLIENT.id && c.version), where, 'agreement not saved');
    await page.screenshot({ path: join(shots, 'flow-ask-empty-390.png') });
    await page.click('[data-idea]'); await page.waitForTimeout(600);
    expect((await page.$$('.msg')).length === 2 && !(await page.$('.msg img')) && (await page.$$('.msg li')).length === 2, where, 'answer missing or not escaped');
    await page.fill('[data-ask] textarea', 'What about my blood report?'); await page.click('[data-ask] .send'); await page.waitForTimeout(500);
    await page.fill('[data-ask] textarea', 'fail please'); await page.click('[data-ask] .send'); await page.waitForTimeout(500);
    expect((await page.inputValue('[data-ask] textarea')) === 'fail please' && (await page.$$('.msg')).length === 4, where, 'a failed question is lost');
    await checkLayout(page, where); await page.screenshot({ path: join(shots, 'flow-ask-390.png') });
    // Photo to macros
    await page.goto(`${BASE}/portal/logs/#food`); await settle(page);
    const before = count('food_logs', (r) => r.client_id === CLIENT.id && r.log_date === today);
    await page.click('[data-photo-food]'); await page.click('dialog [data-submit]'); await page.waitForTimeout(200);
    expect(/Choose a photo/.test(await page.textContent('dialog')), where, 'could send without a photo');
    await page.setInputFiles('#ph-file', join(here, 'photo-with-gps.jpg')); await page.waitForSelector('[data-ph-img]:not([hidden])');
    await page.click('dialog [data-submit]'); await page.waitForSelector('[data-pi]');
    expect(backend.log.ai.at(-1).jpeg && !backend.log.ai.at(-1).exif, where, 'photo was sent with its hidden details');
    await page.screenshot({ path: join(shots, 'flow-photo-390.png') });
    await page.fill('[data-pi="0"] [name=calories]', '180'); await page.click('dialog [data-submit]'); await page.waitForTimeout(600);
    const added = db.table('food_logs').filter((r) => r.client_id === CLIENT.id && r.notes === 'Estimated from a photo');
    expect(added.length === 2 && added[0].calories === 180 && count('food_logs', (r) => r.client_id === CLIENT.id && r.log_date === today) === before + 2, where, `photo foods not saved: ${JSON.stringify(added).slice(0, 200)}`);
    // Daily message switch
    await page.goto(`${BASE}/portal/profile/`); await settle(page); await page.uncheck('[data-daily]'); await page.waitForTimeout(300);
    expect(db.table('profiles').find((p) => p.id === CLIENT.id).daily_message === false, where, 'daily message switch not saved');
    issuesSince(page, n + 0, where, /429/); await ctx.close();
    const a = await newContext(1280); const ap = await a.newPage(); watch(ap); await t.login(ap, ADMIN);
    await ap.goto(`${BASE}/admin/#client/${CLIENT.id}/food`); await settle(ap);
    expect(/health question/.test(await ap.textContent('.chat-log')), where, 'coach does not see the flagged question'); await a.close();
  });

  // Everything the two test agents reported, so it cannot come back.
  await suite('flow: reported problems, client side', async () => {
    const { ctx, page } = await page390(); const where = 'reported'; const n = page.__issues.length;
    await page.goto(`${BASE}/book/`); await settle(page);
    await page.click('.slots .choice'); await page.click('[data-next]'); await page.fill('#l-name', 'Back Tester'); await page.goBack(); await page.waitForTimeout(300);
    expect(new URL(page.url()).pathname === '/book/' && await page.isVisible('[data-slots]') && await page.$eval('[name=slot]:checked', () => true).catch(() => false), where, 'Back left the booking page or lost the time');
    await page.click('[data-next]'); expect((await page.inputValue('#l-name')) === 'Back Tester', where, 'typed name lost after Back');
    await page.goto(`${BASE}/calculator/`); await settle(page);
    const fill = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill(`#calcForm input[name=${k}]`, v); };
    await page.check('#calcForm input[name=sex][value=female]', { force: true }); await fill({ age: '17', height: '165', weight: '45' }); await page.selectOption('#c-activity', 'sedentary'); await page.check('#calcForm input[name=goal][value=lose]', { force: true });
    await page.click('#calcForm [type=submit]'); let res = await page.textContent('[data-result]');
    expect(/below the healthy range/.test(res) && /stay at your weight/.test(res) && !/down/.test(res), where, `underweight fat loss: ${res.slice(0, 200)}`);
    await fill({ age: '17', weight: '70' }); res = await page.textContent('[data-result]'); expect(/Under 18/.test(res), where, 'no note for under 18');
    await fill({ age: '29' }); res = await page.textContent('[data-result]'); expect(/Daily target to lose fat/.test(res) && /1,4\d0/.test(res), where, `normal result wrong: ${res.slice(0, 120)}`);
    await fill({ age: '9' }); expect(!(await page.$('[data-result] .big-num')), where, 'old result stays after an impossible age');
    await fill({ age: '29' }); await page.click('[data-tabs] [data-tab=bmi]'); expect((await page.inputValue('#bmiForm input[name=weight]')) === '70', where, 'weight not carried to the BMI tab');
    await page.goto(`${BASE}/nutrition/`); await settle(page); await page.selectOption('[data-diet]', 'eggetarian');
    const egg = Number((await page.textContent('[data-count]')).match(/\d+/)[0]); await page.selectOption('[data-diet]', 'vegetarian'); const veg = Number((await page.textContent('[data-count]')).match(/\d+/)[0]);
    expect(egg >= veg && veg > 5, where, `eggetarian shows ${egg}, vegetarian ${veg}`);
    issuesSince(page, n, where);
    await t.login(page, CLIENT); const m = page.__issues.length;
    await page.goto(`${BASE}/portal/logs/#workouts`); await settle(page); await page.click('[data-from-plan]'); await page.waitForSelector('[data-ps-row]');
    expect(await page.$eval('dialog .modal-body', (b) => b.scrollWidth <= b.clientWidth + 1), where, 'plan session form is wider than the phone');
    await page.uncheck('[data-ps-row]:nth-of-type(2) [name=did]').catch(() => {}); if (!(await page.$('[data-ps-row] [name=did]:checked'))) await page.check('[data-ps-row]:nth-of-type(1) [name=did]'); const total = (await page.$$('[data-ps-row] [name=did]:checked')).length; const before = count('workout_logs'); await page.click('dialog [data-submit]'); await page.waitForTimeout(500);
    expect(count('workout_logs') - before === total, where, `unticked exercise was logged: ${count('workout_logs') - before} of ${total}`);
    await page.goto(`${BASE}/portal/logs/#food`); await settle(page);
    db.table('food_logs').push({ id: 'cp1', client_id: CLIENT.id, log_date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), meal: 'snack', food_name: 'Roasted chana', calories: 120, created_at: new Date().toISOString() });
    await page.click('[data-copy-day]'); await page.waitForTimeout(400); if (await page.isVisible('dialog .btn-primary').catch(() => false)) await page.click('dialog .btn-primary'); await page.waitForTimeout(500);
    const k = count('food_logs', (r) => r.client_id === CLIENT.id && r.food_name === 'Roasted chana'); await page.click('[data-copy-day]'); await page.waitForTimeout(400);
    expect(await page.isVisible('dialog'), where, 'copying yesterday twice does not ask'); await page.click('dialog [value=cancel]'); await page.waitForTimeout(200); expect(count('food_logs', (r) => r.client_id === CLIENT.id && r.food_name === 'Roasted chana') === k, where, 'copied twice');
    expect(await page.isDisabled('[data-day="1"]'), where, 'next day not greyed out on today');
    // A tall pop-up must cover what scrolls under its title.
    await page.click('[data-add-food]'); expect(!/rgba\(0, 0, 0, 0\)/.test(await page.$eval('dialog .modal-head', (h) => getComputedStyle(h).backgroundColor)), where, 'pop-up title is see-through');
    await page.fill('#f-name', 'Half typed'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); expect((await page.$$('dialog[open]')).length === 2, where, 'Escape threw away typed text'); await page.click('dialog:last-of-type [value=ok]'); await page.waitForTimeout(200);
    await page.goto(`${BASE}/portal/plan/`); await settle(page);
    expect(/Sets/.test(await page.$eval('.ex-table td[data-l]', (c) => getComputedStyle(c, '::before').content)), where, 'plan table has no labels on a phone');
    await page.goto(`${BASE}/portal/profile/`); await settle(page); await page.fill('#pf-phone', '12'); await page.click('#pf [type=submit]'); await page.waitForTimeout(300);
    expect(db.table('profiles').find((p) => p.id === CLIENT.id).phone !== '12', where, 'phone number "12" saved');
    issuesSince(page, m, where);
    await page.click('[data-content] [data-signout]'); await page.waitForTimeout(700); expect(/\/portal\/login/.test(page.url()), where, `Sign out in Profile did nothing: ${page.url()}`);
    await ctx.close();
    const small = await newContext(320); const sp = await small.newPage(); watch(sp); await t.login(sp, CLIENT);
    for (const p of ['/portal/logs/#food', '/portal/logs/#workouts', '/portal/plan/', '/portal/ask/', '/portal/dashboard/', '/portal/profile/']) { await sp.goto(BASE + p); await sp.reload(); await settle(sp); await checkLayout(sp, `[320] ${p}`); }
    await small.close();
    const sa = await newContext(320); const ap = await sa.newPage(); watch(ap); await t.login(ap, ADMIN);
    for (const v of ['leads', 'clients', 'calls', 'drafts', 'automation', 'today', `plan-page/${CLIENT.id}`, `client/${CLIENT.id}/plan`, 'settings', 'reviews', 'checkins']) { await ap.goto(`${BASE}/admin/#${v}`); await settle(ap); await checkLayout(ap, `[320] admin #${v}`); }
    await sa.close();
  });

  await suite('flow: reported problems, dashboard', async () => {
    const { ctx, page } = await page390(); const where = 'reported admin';
    await t.login(page, ADMIN); const n = page.__issues.length; const go = async (h) => { await page.goto(`${BASE}/admin/#${h}`); await settle(page); };
    // Published words must match the targets.
    await go(`plan-page/${CLIENT.id}`);
    expect((await page.$$('[data-clash] li')).length === 0, where, 'starter plan does not fit the client\'s diet');
    expect(!/egg/i.test(await page.$eval('[data-w=guide]', (x) => x.value)), where, 'egg advice left in a vegetarian starter');
    await page.fill('#pe-t-kcal', '1700'); await page.fill('#pe-t-protein', '110');
    await page.click('[data-preview]'); const problem = await page.textContent('[data-err]');
    if (/meal/i.test(problem)) { for (const k of [...Array((await page.$$('[data-meal]')).length).keys()]) { const box = `[data-meal="${k}"] [data-opt="0"]`; if (!(await page.inputValue(`${box} [data-o=items]`))) { await page.fill(`${box} [data-o=items]`, '2 moong chilla\n1 katori dahi'); await page.fill(`${box} [data-o=p]`, '25'); await page.fill(`${box} [data-o=c]`, '45'); await page.fill(`${box} [data-o=f]`, '12'); } } await page.click('[data-preview]'); }
    await page.waitForSelector('.plan-preview iframe'); const fr = await (await page.$('.plan-preview iframe')).contentFrame(); await fr.waitForSelector('.cards canvas'); const text = await fr.evaluate(() => document.body.innerText);
    expect(/1,700/.test(text) && /110 g/.test(text) && !/160 g|2,150|2,200/.test(text), where, `page text does not match the targets: ${text.match(/.{20}(160 g|2,150|2,200).{20}/)?.[0]}`);
    expect(/weekly reset/i.test(await fr.evaluate(() => JSON.stringify(PLAN.days))), where, 'weekly checklist lost in the editor');
    await page.click('.plan-preview [data-close]');
    // Leaving with unsaved work asks first.
    await page.click('[data-menu]'); expect(await page.evaluate(() => !!document.activeElement.closest('.more-sheet')), where, 'menu does not take focus'); await page.keyboard.press('Escape'); expect(!(await page.$('.more-sheet')), where, 'Escape does not close the menu');
    await page.evaluate(() => { location.hash = '#leads'; }); await page.waitForTimeout(300); expect(await page.isVisible('dialog'), where, 'left the editor without asking'); await page.click('dialog [value=cancel]'); await page.waitForTimeout(200);
    expect(/plan-page/.test(page.url()) && (await page.inputValue('#pe-t-kcal')) === '1700', where, 'staying lost the edits');
    await page.fill('[data-day="1"] [data-x=sets]', '-5'); await page.click('[data-act="0"]'); await page.waitForTimeout(200); expect(/1 to 10 sets/.test(await page.textContent('[data-err]')), where, '-5 sets accepted');
    await page.fill('[data-day="1"] [data-x=sets]', '3'); await page.click('[data-act="0"]'); await page.click('dialog .btn-primary'); await page.waitForTimeout(800);
    const live = () => db.table('plans').find((p) => p.client_id === CLIENT.id && p.is_active);
    expect(live().daily_calories === 1700 && db.table('nutrition_plans').find((p) => p.client_id === CLIENT.id && p.is_active).notes == null, where, 'publish left old numbers or notes behind');
    // A hidden page can be edited without touching the live plan.
    const pg = db.table('plan_pages').find((x) => x.client_id === CLIENT.id && x.is_active && x.plan); pg.is_active = false;
    await go(`plan-page/${CLIENT.id}/${pg.id}`); await page.fill('#pe-t-kcal', '2500'); await page.click('[data-act="0"]'); await page.waitForTimeout(700);
    expect(live().daily_calories === 1700 && pg.plan.targetKcal === 2500 && !pg.is_active, where, 'editing a hidden page changed the live plan');
    // Plan builder on a phone: readable boxes, and one save keeps the other edits.
    await go(`client/${CLIENT.id}/plan`);
    const widths = await page.$$eval('.builder-row [data-x]', (x) => x.map((i) => i.getBoundingClientRect().width)); expect(Math.min(...widths) > 60, where, `builder boxes only ${Math.min(...widths)}px wide`);
    await page.fill('#w-notes', 'Unsaved training note'); await page.fill('#pt-protein_g', '125'); await page.click('[data-targets] [type=submit]'); await page.waitForTimeout(500);
    expect(live().protein_g === 125 && (await page.inputValue('#w-notes')) === 'Unsaved training note', where, 'saving targets wiped the training notes');
    const rows = await page.$$('[data-day="0"] [data-exrow]'); await page.fill('[data-day="0"] [data-exrow] [data-x=name]', ''); await page.click('[data-rm-ex="0:0"]');
    expect((await page.$$('[data-day="0"] [data-exrow]')).length === rows.length - 1, where, 'removing a blank exercise removed two');
    await page.click('[data-wform] [type=submit]'); await page.waitForTimeout(400);
    // Settings: listeners do not pile up, and bad numbers are refused.
    const plans = () => db.table('site_settings').find((x) => x.key === 'plans').value.length; const had = plans();
    await go('settings'); await go('emails'); await go('settings'); await page.click('[data-rm-plan="0"]'); expect((await page.$$('[data-plan]')).length === had - 1, where, 'one Remove deleted more than one plan');
    await page.fill('#s-wa', 'hello'); await page.click('form[data-key=contact] [type=submit]'); await page.waitForTimeout(300); expect(db.table('site_settings').find((x) => x.key === 'contact').value.whatsapp !== 'hello', where, 'WhatsApp "hello" saved');
    await page.evaluate(() => document.querySelectorAll('[data-unsaved]').forEach((f) => delete f.dataset.unsaved));
    // Calls: typed hours survive another button, and calls must fit.
    await go('calls'); await page.fill('[data-w="0"] [data-b]', '07:15'); await page.click('[data-hours] [type=submit]'); expect(/does not fit/.test(await page.textContent('[data-hours-error]')), where, 'a row too short for a call was saved');
    await page.fill('[data-w="0"] [data-b]', '09:00'); await page.fill('#bl-day', '2027-03-01'); await page.click('[data-block] button'); await page.waitForTimeout(600);
    expect((await page.inputValue('[data-w="0"] [data-b]')) === '09:00' && db.table('busy_times').some((x) => /^2027-0[23]/.test(x.start_at)), where, 'blocking a day lost the typed hours');
    db.table('busy_times').length = 0; await page.evaluate(() => document.querySelectorAll('[data-unsaved]').forEach((f) => delete f.dataset.unsaved));
    // Double tap on Add note.
    await go('lead/ld2'); await page.fill('[data-note] [name=note]', 'Called twice'); await page.evaluate(() => { const f = document.querySelector('[data-note]'); f.requestSubmit(); f.requestSubmit(); }); await page.waitForTimeout(500);
    expect(count('lead_events', (x) => x.note === 'Called twice') === 1, where, 'double tap saved the note twice');
    await go('clients'); await page.fill('[data-q]', 'pending'); await page.waitForTimeout(300); expect(/Pending Fixture/.test(await page.textContent('[data-list]')), where, 'search does not look at every client');
    issuesSince(page, n, where); await ctx.close();
  });

  await suite('flow: review form', async () => {
    const { ctx, page } = await page390();
    const where = 'review';
    const n = page.__issues.length;
    const step = (k) => page.isVisible(`[data-step="${k}"]`);
    const next = async (k) => { await page.click(`[data-step="${k}"] [data-next]`); await page.waitForTimeout(150); };
    await page.goto(`${BASE}/review/`); await settle(page);
    await next(1);
    expect((await errorsOf(page)).length >= 3 && await step(1), where, `empty step 1: ${await errorsOf(page)}`);
    await page.click('.star-in label:nth-child(5)');
    expect((await page.textContent('[data-star-word]')) === 'Excellent', where, 'star word missing');
    await page.fill('textarea[name=feedback]', 'The weekly check-ins kept me consistent.');
    await page.fill('input[name=name]', 'neha kapoor');
    await page.click('.choice:has([value=past_client])');
    await next(1);
    expect(await step(2), where, 'did not reach step 2');
    await page.click('.choice:has([name=has_story][value=true])');
    await page.click('.choice:has([value=fat_loss])');
    await page.fill('#r-start', '820'); await next(2);
    expect(await step(2) && (await errorsOf(page)).some((x) => /30 and 300/.test(x)), where, 'impossible weight accepted');
    await page.fill('#r-start', '82'); await page.fill('#r-end', '74.5'); await page.fill('#r-weeks', '16');
    // A real JPEG carrying location data: the form must redraw it so none of that is uploaded.
    await page.setInputFiles('[data-photo=before] input', join(here, 'photo-with-gps.jpg'));
    await page.waitForSelector('[data-photo=before] canvas');
    const pixel = () => page.$eval('[data-photo=before] canvas', (c) => [...c.getContext('2d').getImageData(c.width / 2, c.height * 0.14, 1, 1).data].join());
    const plain = await pixel();
    await page.click('[data-photo=before] [data-cover]');
    expect(await pixel() !== plain, where, 'cover did not change the photo');
    await page.click('[data-photo=before] [data-undo]');
    expect(await pixel() === plain, where, 'undo did not restore the photo');
    await page.click('[data-photo=before] [data-cover]');
    await page.setInputFiles('[data-photo=after] input', join(here, 'photo-with-gps.jpg'));
    await page.waitForSelector('[data-photo=after] canvas');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: join(shots, 'flow-review-step2-390.png'), fullPage: true });
    await next(2);
    await page.click('[data-step="3"] [type=submit]');
    expect((await errorsOf(page)).some((x) => /who can see/.test(x)), where, 'visibility choice not required');
    await page.click('.pick:has([value=true])');
    expect((await page.textContent('[data-preview] figcaption')).includes('Neha K.'), where, 'preview shows the wrong name');
    await page.click('[data-step="3"] [type=submit]');
    expect((await errorsOf(page)).some((x) => /Tick this/.test(x)), where, 'photo permission not required');
    await page.check('[name=consent_photos]');
    await page.screenshot({ path: join(shots, 'flow-review-step3-390.png'), fullPage: true });
    await page.click('[data-step="3"] [type=submit]');
    await page.waitForSelector('[data-success-view]:not([hidden])', { timeout: 4000 }).catch(() => {});
    expect(await page.isVisible('[data-success-view]'), where, 'success view not shown');
    const row = db.table('feedback').at(-1); const st = db.table('story_submissions').at(-1);
    expect(row.status === 'pending' && row.consent_public && st.feedback_id === row.id && st.has_before && st.has_after && st.end_weight_kg === 74.5, where, `not stored correctly: ${JSON.stringify([row, st]).slice(0, 300)}`);
    const ups = backend.log.storage.filter((x) => x.action === 'anon-upload' && x.path.startsWith(st.upload_key));
    expect(ups.length === 2 && ups.every((u) => u.jpeg && u.bytes > 1000 && !u.exif), where, `photo uploads wrong: ${JSON.stringify(ups)}`);
    await checkLayout(page, where);
    issuesSince(page, n, where);

    // A follower skips the transformation step and keeps it private.
    await page.goto(`${BASE}/review/`); await settle(page);
    await page.click('.star-in label:nth-child(4)');
    await page.fill('textarea[name=feedback]', 'Love the short study videos.');
    await page.check('[name=is_anonymous]');
    await page.click('.choice:has([value=follower])');
    await next(1);
    expect(await step(3), where, 'follower was asked for a transformation');
    await page.click('.pick:has([value=false])');
    await page.click('[data-step="3"] [type=submit]');
    await page.waitForSelector('[data-success-view]:not([hidden])', { timeout: 4000 }).catch(() => {});
    const last = db.table('feedback').at(-1);
    expect(last.is_anonymous && !last.consent_public && !last.name && db.table('story_submissions').at(-1).id === st.id, where, 'private follower feedback stored wrongly');
    await ctx.close();
  });

  await suite('flow: homepage interactions', async () => {
    const { ctx, page } = await page390();
    const where = 'home';
    await page.goto(`${BASE}/`); await settle(page);
    await page.fill('#kg', '60'); await page.waitForTimeout(400);
    expect((await page.textContent('[data-grams]')) === '96', where, `60 kg shows ${await page.textContent('[data-grams]')} g`);
    await page.check('[data-whey]');
    expect((await page.textContent('[data-foods]')).includes('1 scoop whey'), where, 'whey missing from the list');
    const first = await page.textContent('[data-fact] h3');
    await page.click('[data-fact-next]');
    expect(await page.textContent('[data-fact] h3') !== first, where, 'next fact did nothing');
    await page.click('[data-fact-prev]');
    expect(await page.textContent('[data-fact] h3') === first, where, 'previous fact did not go back');
    expect((await page.$$('.vid')).length === 3, where, 'expected 3 videos');
    expect(!(await page.$('iframe')), where, 'YouTube player loaded before play was pressed');
    await page.click('.vid');
    expect(/youtube-nocookie\.com\/embed\/[\w-]{11}\?/.test(await page.getAttribute('dialog.player iframe', 'src')), where, 'player did not open');
    await page.keyboard.press('Escape');
    expect(!(await page.$('dialog.player')), where, 'Escape did not close the player');
    const tabs = await page.$$eval('.app-tabs a', (as) => as.map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim(), Math.round(r.height), r.bottom <= innerHeight + 1, x.getAttribute('aria-current')]; }));
    expect(tabs.length === 5 && tabs.every(([, h, inView]) => h >= 48 && inView) && tabs[0][3] === 'page', where, `tab bar wrong: ${JSON.stringify(tabs)}`);
    for (const [sel, want] of [['.site-footer [data-contact=youtube]', 'youtube.com/channel/UCSYAA21xKuYOWtXsIkpOUsw'], ['.site-footer [data-contact=instagram]', 'instagram.com/transform.withpratik'], ['.follow [data-contact=dm]', 'ig.me/m/transform.withpratik'], ['[data-subscribe]', 'sub_confirmation=1']]) expect((await page.getAttribute(sel, 'href')).includes(want) && !(await page.$eval(sel, (a) => a.hidden)), where, `${sel} link is wrong`);
    await page.$eval('[data-compare] input', (i) => { i.value = 80; i.dispatchEvent(new Event('input')); });
    expect((await page.$eval('[data-compare]', (e) => e.style.getPropertyValue('--pos'))) === '80%', where, 'before and after slider does not move');
    await page.goto(`${BASE}/science/`); await settle(page);
    await page.click('[data-filter-topic=sleep]');
    expect((await page.$$('.fact-row:not([hidden])')).length === 2, where, 'sleep filter wrong');
    await ctx.close();
  });

  await suite('flow: exercise library', async () => {
    const { ctx, page } = await page390(); const where = 'exercise library';
    await page.goto(`${BASE}/workouts/`); await settle(page);
    expect((await page.$$('[data-muscle]')).length === 15, where, 'muscle list wrong');
    for (const k of await page.$$eval('.body-map [data-m]', (gs) => gs.map((g) => g.dataset.m))) expect(!!(await page.$(`[data-muscle="${k}"]`)), where, `the body has ${k} but the list does not`);
    await page.click('.body-map [data-m="chest"]'); await page.waitForURL('**/workouts/chest/'); await settle(page);
    expect((await page.textContent('h1')).includes('Chest'), where, 'tapping the chest did not open the chest page');
    expect((await page.$('#desk-push-up')) !== null, where, 'the coach\'s own exercise is missing');
    await page.click('[data-eq=barbell]'); const shown = await page.$$eval('.ex:not([hidden])', (d) => d.map((x) => x.dataset.eq));
    expect(shown.length >= 2 && shown.every((e) => e === 'barbell'), where, `barbell filter shows ${shown}`);
    await page.click('[data-eq=""]'); await page.click('#push-up summary');
    expect(page.url().endsWith('#push-up') && await page.isVisible('#push-up ol li'), where, 'exercise did not open');
    expect(!(await page.$('iframe')), where, 'a video loaded before play was pressed');
    await page.click('#push-up [data-play]'); expect(/youtube-nocookie\.com\/embed\/[\w-]{11}/.test(await page.getAttribute('dialog.player iframe', 'src')), where, 'video did not open'); await page.keyboard.press('Escape');
    await page.click('#push-up .ex-swaps a >> nth=0'); await page.waitForTimeout(300);
    const slug = new URL(page.url()).hash.slice(1); expect(slug !== 'push-up' && await page.$eval(`#${slug}`, (d) => d.open), where, 'swap link did not open the other exercise');
    await page.goto(`${BASE}/workouts/#goblet-squat`); await page.waitForURL('**/workouts/quads/#goblet-squat'); await settle(page); expect(await page.$eval('#goblet-squat', (d) => d.open), where, 'old links no longer open the exercise');
    await page.goto(`${BASE}/workouts/core/#plank`); await settle(page); expect((await page.textContent('#plank .ex-text p')).includes('My version') && (await page.getAttribute('#plank [data-play]', 'data-play')) === 'iWRdD4RAnfk', where, 'the coach\'s edit is not shown');
    await page.goto(`${BASE}/workouts/`); await settle(page); await page.fill('[data-q]', 'curl'); await page.waitForTimeout(250);
    const hits = await page.$$eval('.ex-hits b', (b) => b.map((x) => x.textContent)); expect(hits.length > 10 && hits.every((h) => /curl/i.test(h)), where, `search for curl shows ${hits.slice(0, 5)}`);
    await page.fill('[data-q]', 'zzz'); await page.waitForTimeout(250); await page.click('[data-clear]'); expect(await page.isVisible('[data-pick]'), where, 'clear did not bring the muscles back');
    await ctx.close();
  });

  await suite('flow: food pairing', async () => {
    const { ctx, page } = await page390(); const where = 'food pairing';
    await page.goto(`${BASE}/food-pairing/`); await settle(page);
    expect(/Sprouts/.test(await page.textContent('.fp-eq')) && /lemon/.test(await page.textContent('.fp-b')), where, 'does not start with sprouts and lemon');
    await page.fill('[data-q]', 'anda'); expect((await page.textContent('[data-sug] b')) === 'Eggs', where, 'anda does not find eggs'); await page.keyboard.press('Enter');
    expect((await page.textContent('.fp-a')) === 'Eggs' && page.url().endsWith('#eggs'), where, 'Enter did not pick eggs');
    await page.click('.fp-more .fp-row summary >> nth=0'); expect(await page.isVisible('.fp-more .fp-row[open] .fp-why'), where, 'reason did not open');
    await page.fill('[data-q]', 'sushi'); expect(/don’t have “sushi”/.test(await page.textContent('[data-sug]')), where, 'unknown food gives no help'); await page.keyboard.press('Escape');
    await page.click('.fp-list [data-food=haldi]'); await page.waitForTimeout(400); expect(/pepper/.test(await page.textContent('.fp-b')), where, 'list row did not open haldi');
    await page.goto(`${BASE}/food-pairing/#chai`); await page.reload(); await settle(page); expect(/Chai/.test(await page.textContent('.fp-a')), where, 'link to one food does not work');
    await ctx.close();
  });

  await suite('flow: phone test round', async () => {
    const { ctx, page } = await page390(); const where = 'phone round'; const n = page.__issues.length;
    // His drawing loads, and the black card hides the cut edge at the waist.
    await page.goto(`${BASE}/`); await settle(page); const fig = await page.$eval('.hero-figure', async (x) => { await x.decode(); const a = x.getBoundingClientRect(); const b = x.nextElementSibling.getBoundingClientRect(); return [x.naturalWidth, a.bottom - b.top, a.left >= 0 && a.right <= innerWidth]; }); expect(fig[0] === 760 && fig[1] > 10 && fig[2], where, `banner picture: ${fig}`);
    // Arrows stay under the thumb.
    await page.goto(`${BASE}/`); await settle(page); const at = async () => (await (await page.$('[data-fact-next]')).boundingBox()).x; const x0 = await at();
    await page.click('[data-fact-next]'); await page.waitForTimeout(150); const x1 = await at(); await page.click('[data-fact-next]'); await page.waitForTimeout(150); expect(Math.abs(x1 - x0) < 1 && Math.abs((await at()) - x1) < 1, where, `fact arrows move: ${x0} ${x1}`);
    // The menu: page stays put, Back closes it, links leave no extra step.
    await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' })); const tap = (q) => page.$eval(q, (b) => b.click()); // page.click scrolls the page itself when a button is in the sticky bar
    await tap('[data-menu-open]'); await page.goBack(); await page.waitForTimeout(250);
    expect(await page.isHidden('[data-menu]') && new URL(page.url()).pathname === '/', where, 'Back with the menu open did not just close it');
    await tap('[data-menu-open]'); await tap('[data-menu-close]'); await page.waitForTimeout(250); expect(Math.abs((await page.evaluate(() => scrollY)) - 1500) < 3, where, `menu moved the page to ${await page.evaluate(() => scrollY)}`);
    await page.click('[data-menu-open]'); await page.click('[data-menu] a[href="/calculator"]'); await page.waitForURL('**/calculator**'); await settle(page); await page.goBack(); await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname === '/' && await page.isHidden('[data-menu]'), where, `Back after a menu link: ${page.url()}`);
    await page.goto(`${BASE}/about/`); await page.goto(`${BASE}/#faq`); await settle(page); await page.waitForTimeout(700); const top = await page.$eval('#faq', (e) => e.getBoundingClientRect().top); expect(top > -60 && top < 220, where, `FAQ link lands ${Math.round(top)} px off`);
    // Calculator: kg with feet, errors and result in view.
    await page.goto(`${BASE}/calculator/`); await settle(page); await page.click('#calcForm [data-height-switch]');
    await page.check('#calcForm input[name=sex][value=male]', { force: true }); await page.fill('#c-age', '30'); await page.fill('#c-weight', '82'); await page.check('#calcForm input[name=goal][value=lose]', { force: true });
    await page.click('#calcForm [type=submit]'); await page.waitForTimeout(500);
    expect(/5 ft 8/.test(await page.textContent('#err-height')) && /activity/i.test(await page.textContent('#err-activity')), where, 'missing height or activity has no message');
    const e = await page.$eval('#err-height', (x) => x.getBoundingClientRect().top); expect(e > 70 && e < 760, where, `height message off screen: ${e}`);
    await page.fill('#calcForm [name=height_ft]', '5'); await page.fill('#calcForm [name=height_in]', '9'); await page.selectOption('#c-activity', 'light'); await page.click('#calcForm [type=submit]'); await page.waitForTimeout(700);
    const num = await page.$eval('[data-result] .big-num', (x) => x.getBoundingClientRect().top); expect(num > 60 && num < 500, where, `result off screen: ${num}`); const cal = await page.textContent('[data-result] .big-num');
    await page.click('[data-result] a[href^="/book"]'); await settle(page); await page.goBack(); await settle(page); expect((await page.textContent('[data-result] .big-num').catch(() => '')) === cal, where, 'result lost after Back');
    // Booking: plan shown, feet, times asked.
    await page.goto(`${BASE}/book/?plan=3-Month%20Standard`); await settle(page); expect(/3-Month Standard/.test(await page.textContent('[data-picked-plan]')), where, 'chosen plan not shown');
    await page.evaluate(() => scrollTo({ top: 9999, behavior: 'instant' })); await page.click('[data-next]'); await page.waitForTimeout(500); const m = await page.$eval('#e-slot', (x) => [x.textContent, x.getBoundingClientRect().top]); expect(/Pick a time/.test(m[0]) && m[1] > 60 && m[1] < 760, where, `time message: ${m}`);
    await page.click('[data-no-slot]'); expect(await page.isVisible('#l-times'), where, 'no question about times');
    // Menu on step 2 must not throw away the step.
    await page.fill('#l-times', 'Saturday morning'); await page.click('[data-menu-open]'); await page.click('[data-menu-close]'); await page.waitForTimeout(300); expect(await page.isVisible('#l-times'), where, 'closing the menu went back a step');
    for (const [k, v] of Object.entries({ name: 'Feet Person', email: 'feet@example.com', whatsapp: '9876500001', age: '33', weight_kg: '80' })) await page.fill(`#leadForm [name=${k}]`, v);
    if (await page.isHidden('[data-ft]')) await page.click('#leadForm [data-height-switch]'); await page.fill('[data-ft]', '5'); await page.fill('[data-inch]', '10'); await page.check('#leadForm [name=goal][value=fat_loss]', { force: true }); await page.check('#l-consent', { force: true }); await page.click('[data-submit-label]'); await page.waitForTimeout(700);
    const lead = db.table('leads').find((r) => r.email === 'feet@example.com'); expect(Math.abs(Number(lead?.height_cm) - 177.8) < 0.1 && /Saturday morning/.test(lead?.message || ''), where, `lead saved wrong: ${JSON.stringify(lead)?.slice(0, 200)}`);
    // Review: Back keeps the form.
    await page.goto(`${BASE}/review/`); await settle(page); await page.check('#storyForm [name=rating][value="5"]', { force: true }); await page.fill('#storyForm [name=feedback]', 'Good plans that fit my week.'); await page.fill('#storyForm [name=name]', 'Asha K');
    await page.click('[data-step="1"] [data-next]'); await page.goBack(); await page.waitForTimeout(300); expect(new URL(page.url()).pathname === '/review/' && await page.isVisible('[data-step="1"]') && /fit my week/.test(await page.inputValue('#storyForm [name=feedback]')), where, 'Back left the review form');
    await page.reload(); await settle(page); expect(/fit my week/.test(await page.inputValue('#storyForm [name=feedback]')), where, 'review text lost on reload');
    await page.goto(`${BASE}/portal/login/`); await settle(page); expect(await page.isVisible('.app-tabs'), where, 'login page has no bar');
    issuesSince(page, n, where); await ctx.close();
    // Coach on a phone: a second copy of a built-in exercise is refused, edits keep the dose, own exercises go to the right page.
    const c2 = await newContext(390); const ap = await c2.newPage(); watch(ap); await t.login(ap, ADMIN); const k = ap.__issues.length;
    await ap.goto(`${BASE}/admin/#exercises`); await settle(ap); await ap.click('[data-new]'); await ap.fill('#x-n', 'Barbell curl'); await ap.click('dialog [data-submit]'); await ap.waitForTimeout(300);
    expect(/already have/.test(await ap.textContent('dialog [data-error-for=form]')), where, 'second Barbell curl was accepted');
    await ap.fill('#x-n', 'Towel curl'); await ap.fill('#x-video_url', 'https://youtu.be/abc'); await ap.click('dialog [data-submit]'); await ap.waitForTimeout(300); expect(/YouTube link/.test(await ap.textContent('dialog [data-error-for=form]')), where, 'broken video link was accepted');
    await ap.fill('#x-video_url', ''); await ap.selectOption('#x-target_muscle', 'forearms'); await ap.click('dialog [data-submit]'); await ap.waitForTimeout(600);
    const row = db.table('exercises').find((r) => r.slug === 'towel-curl'); expect(row?.target_muscle === 'forearms' && row?.muscle_group === 'arms', where, `own exercise saved as ${JSON.stringify(row)?.slice(0, 160)}`);
    await ap.fill('[data-find]', 'hammer curls'); await ap.click('[data-slug="hammer-curl"] [data-edit]'); await ap.waitForSelector('#x-video_url'); await ap.fill('#x-video_url', 'https://youtube.com/shorts/abcdefghijk'); await ap.click('dialog [data-submit]'); await ap.waitForTimeout(700);
    issuesSince(ap, k, where);
    await ap.goto(`${BASE}/workouts/forearms/`); await settle(ap); expect(/Towel curl/.test(await ap.textContent('main')), where, 'own exercise not on the forearms page');
    await ap.goto(`${BASE}/workouts/biceps/`); await settle(ap); const hc = await ap.$eval('#hammer-curl', (e) => [e.querySelector('[data-play]')?.dataset.play, !!e.querySelector('.ex-dose'), !!e.querySelector('.ex-swaps')]); expect(hc[0] === 'abcdefghijk' && hc[1] && hc[2], where, `edited exercise lost something: ${hc}`);
    await c2.close();
  });

  await suite('flow: phone app', async () => {
    const { ctx, page } = await page390(); const where = 'phone app';
    await page.goto(`${BASE}/app/`); await settle(page); expect(await page.isVisible('[data-install-help]') && !(await page.isVisible('[data-hello]')), where, 'browser should show install help');
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await page.goto(`${BASE}/app/?open=1`); await settle(page); expect(!(await page.isVisible('[data-install-help]')) && await page.isVisible('[data-hello]'), where, 'installed app should not show install help');
    expect((await page.getAttribute('.app-tabs a', 'href')) === '/app/', where, 'Home tab leaves the app home');
    await ctx.close();
  });

  await suite('flow: register', async () => {
    const { ctx, page } = await page390();
    const where = 'register';
    await page.goto(`${BASE}/portal/register/`); await settle(page);
    expect(!(await page.$('[data-google]')), where, 'Google button shown while the provider is disabled');
    await page.fill('#full_name', 'New Person');
    await page.fill('#email', 'new.person@example.com');
    await page.fill('#password', 'short');
    await page.fill('#password2', 'different');
    await page.click('#regForm button[type=submit]');
    expect((await errorsOf(page)).length >= 1, where, 'weak/mismatched password accepted');
    await page.fill('#password', 'a-long-password-1');
    await page.fill('#password2', 'a-long-password-1');
    await page.check('#regForm input[name=consent]', { force: true });
    await page.click('#regForm button[type=submit]');
    await page.waitForTimeout(800);
    const prof = db.table('profiles').find((p) => p.email === 'new.person@example.com');
    expect(prof && prof.status === 'pending' && prof.role === 'client', where, 'new account not created as a pending client');
    const text = await page.textContent('main, body');
    expect(/check your email|confirm/i.test(text), where, 'no "confirm your email" message after sign-up');
    await page.screenshot({ path: join(shots, 'flow-register-done-390.png'), fullPage: true });
    await ctx.close();
  });

  await suite('flow: client logging', async () => {
    const { ctx, page } = await page390();
    const where = 'client';
    await t.login(page, CLIENT);
    const n = page.__issues.length;

    // Food
    await page.goto(`${BASE}/portal/logs/`); await settle(page);
    const foodBefore = count('food_logs', (r) => r.client_id === CLIENT.id && r.log_date === today);
    await page.click('[data-add-food]');
    await page.waitForSelector('dialog[open]');
    await page.fill('#f-name', 'Paneer');
    await page.dispatchEvent('#f-name', 'change');
    await page.fill('#f-qty', '100');
    await page.fill('#f-cal', '265');
    await page.fill('#f-p', '18.3');
    await page.click('dialog [data-submit]');
    await page.waitForTimeout(500);
    expect(count('food_logs', (r) => r.client_id === CLIENT.id && r.log_date === today) === foodBefore + 1, where, 'food log not saved');
    expect(!(await page.isVisible('dialog')), where, 'food modal still open after save');
    expect((await page.textContent('[data-food]')).includes('Paneer'), where, 'saved food not shown in the list');
    await page.screenshot({ path: join(shots, 'flow-client-food-390.png'), fullPage: true });

    // Workout
    const tabs = await page.$$('[role=tab]');
    for (const tab of tabs) if (/workout/i.test(await tab.textContent())) await tab.click();
    await page.waitForTimeout(400);
    const wBefore = count('workout_logs', (r) => r.client_id === CLIENT.id);
    if (await page.$('[data-add-ex]')) {
      await page.click('[data-add-ex]');
      await page.waitForSelector('dialog[open]');
      const dlg = await page.$('dialog');
      const ex = await dlg.$('input[name=exercise]');
      if (ex) await ex.fill('Goblet squat');
      const setsEl = await dlg.$('input[name=sets]'); if (setsEl) await setsEl.fill('3');
      const repsEl = await dlg.$('input[name=reps]'); if (repsEl) await repsEl.fill('10');
      const wEl = await dlg.$('input[name=weight_kg]'); if (wEl) await wEl.fill('24');
      await page.click('dialog [data-submit]');
      await page.waitForTimeout(500);
      expect(count('workout_logs', (r) => r.client_id === CLIENT.id) > wBefore, where, 'workout log not saved');
    } else fail(where, 'workouts tab has no Add exercise button');

    // Weight
    await page.goto(`${BASE}/portal/progress/`); await settle(page);
    const pBefore = count('progress_records', (r) => r.client_id === CLIENT.id);
    await page.click('[data-add]');
    await page.waitForSelector('dialog[open]');
    const wInput = await page.$('dialog input[name=weight_kg]');
    if (wInput) await wInput.fill('79.4');
    await page.click('dialog [data-submit]');
    await page.waitForTimeout(500);
    expect(count('progress_records', (r) => r.client_id === CLIENT.id) === pBefore + 1, where, 'progress record not saved');

    // Check-in for this week
    await page.goto(`${BASE}/portal/checkins/`); await settle(page);
    const cBefore = count('weekly_checkins', (r) => r.client_id === CLIENT.id);
    if (await page.$('#ciForm')) {
      await page.fill('#ci-w', '79.4');
      await page.fill('#ci-wins', 'Trained four times');
      for (const name of ['energy', 'hunger', 'stress', 'sleep_quality']) {
        const r = await page.$(`#ciForm input[name=${name}][value="3"]`);
        if (r) await r.check({ force: true });
      }
      await page.click('#ciForm button[type=submit]'); expect(count('weekly_checkins', (r) => r.client_id === CLIENT.id) === cBefore && /Move the slider/.test(await page.textContent('#ciForm')), where, 'untouched sliders were sent as 50%');
      for (const s of ['#ci-workout_adherence', '#ci-nutrition_adherence']) await page.$eval(s, (x) => { x.value = '80'; x.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.click('#ciForm button[type=submit]');
      await page.waitForTimeout(800);
      const after = db.table('weekly_checkins').filter((r) => r.client_id === CLIENT.id);
      expect(after.length === cBefore + 1 && after.some((r) => r.wins === 'Trained four times'), where, 'check-in not saved');
      await page.screenshot({ path: join(shots, 'flow-client-checkin-390.png'), fullPage: true });
    } else fail(where, 'no check-in form on /portal/checkins/');

    // Daily checklist
    await page.goto(`${BASE}/portal/dashboard/`); await settle(page);
    await page.click('[data-quicklog]');
    await page.waitForSelector('dialog[open] input[name=steps]', { timeout: 4000 }).catch(() => {});
    const steps = await page.$('dialog input[name=steps]');
    if (steps) await steps.fill('10234');
    await page.click('dialog [data-submit]');
    await page.waitForTimeout(500);
    const dl = db.table('daily_logs').find((r) => r.client_id === CLIENT.id && r.log_date === today);
    expect(dl?.steps === 10234, where, `daily checklist steps not saved: ${dl?.steps}`);

    // Profile
    await page.goto(`${BASE}/portal/profile/`); await settle(page);
    await page.fill('#pf input[name=full_name]', 'Client Renamed');
    await page.click('#pf button[type=submit]');
    await page.waitForTimeout(500);
    expect(db.table('profiles').find((p) => p.id === CLIENT.id).full_name === 'Client Renamed', where, 'profile name not saved');

    issuesSince(page, n, where);
    await ctx.close();
  });

  await suite('flow: coach actions', async () => {
    const ctx = await newContext(1280);
    const page = await ctx.newPage();
    watch(page);
    const where = 'coach';
    await t.login(page, ADMIN);
    const n = page.__issues.length;

    // Review the pending check-in with feedback and a target change.
    await page.goto(`${BASE}/admin/#checkins`); await settle(page);
    const fbBefore = count('coach_feedback');
    const form = await page.$('form[data-fb]');
    if (form) {
      await (await form.$('textarea[name=body]')).fill('Good week. Add 10 g protein at breakfast.');
      await (await form.$('summary')).click();
      await (await form.$('input[name=protein_g]')).fill('150');
      await (await form.$('button[type=submit]')).click();
      await page.waitForTimeout(800);
      expect(count('coach_feedback') === fbBefore + 1, where, 'coach feedback not saved');
      expect(db.table('weekly_checkins').find((c) => c.id === 'wc2').status === 'reviewed', where, 'check-in not marked reviewed');
      expect(db.table('plans').find((p) => p.id === 'pl1').protein_g === 150, where, 'target change not saved');
    } else fail(where, 'no feedback form on pending check-in');

    // Approve the pending review.
    await page.goto(`${BASE}/admin/#reviews`); await settle(page);
    await page.click('[data-publish="fb2"]').catch(() => fail(where, 'no publish button for pending review'));
    await page.click('dialog [data-submit]'); await page.waitForTimeout(500);
    expect(db.table('feedback').find((f) => f.id === 'fb2').status === 'approved', where, 'review not published');
    expect(!(await page.$('[data-publish="fb4"]')), where, 'private feedback can be published');
    // Publish a review together with its transformation.
    await page.click('[data-publish="fb3"]');
    expect((await page.inputValue('#pb-h')) === '7.5 kg down in 16 weeks', where, `headline suggestion: ${await page.inputValue('#pb-h')}`);
    await page.screenshot({ path: join(shots, 'flow-admin-publish-390.png') });
    await page.click('dialog [data-submit]'); await page.waitForTimeout(700);
    const live = db.table('transformations').find((x) => x.client_display_name === 'Story P.');
    expect(live?.status === 'published' && live.before_image_url && live.after_image_url, where, `transformation not published: ${JSON.stringify(live)?.slice(0, 200)}`);
    // Add a review received on WhatsApp.
    await page.click('[data-add]');
    await page.fill('#ar-t', 'Down two belt holes and sleeping better!'); await page.fill('#ar-n', 'Ravi S.');
    await page.click('dialog [data-submit]'); await page.waitForTimeout(200);
    expect(!db.table('feedback').some((f) => f.display_name === 'Ravi S.'), where, 'manual review saved without permission noted');
    await page.check('dialog [name=ok]'); await page.fill('#ar-c', 'WhatsApp, 20 Dec 2026');
    await page.click('dialog [data-submit]'); await page.waitForTimeout(500);
    expect(db.table('feedback').some((f) => f.display_name === 'Ravi S.' && f.status === 'approved' && f.source === 'whatsapp'), where, 'manual review not saved');
    // Unpublishing takes the transformation down too.
    await page.goto(`${BASE}/admin/#reviews/approved`); await settle(page);
    await page.click('[data-reject="fb3"]'); await page.waitForTimeout(500);
    expect(db.table('transformations').find((x) => x.client_display_name === 'Story P.').status === 'archived', where, 'transformation still live after unpublishing');

    // Lead status and conversion.
    await page.goto(`${BASE}/admin/#lead/ld1`); await settle(page);
    await page.selectOption('#ld-status', 'contacted');
    await page.click('form[data-manage] button[type=submit]');
    await page.waitForTimeout(500);
    expect(db.table('leads').find((l) => l.id === 'ld1').status === 'contacted', where, 'lead status not saved');
    await page.click('[data-convert]');
    await page.waitForTimeout(800);
    expect(db.table('leads').find((l) => l.id === 'ld1').status === 'converted', where, 'lead not converted');
    expect(count('client_invites', (i) => i.email === 'lead@example.com') === 1, where, 'no pre-approval invite created');

    // Plan builder: edit targets.
    await page.goto(`${BASE}/admin/#client/${CLIENT.id}/plan`); await settle(page);
    const tf = await page.$('form[data-targets]');
    if (tf) {
      await (await tf.$('input[name=daily_calories]')).fill('2000');
      await (await tf.$('button[type=submit]')).click();
      await page.waitForTimeout(600);
      expect(db.table('plans').find((p) => p.client_id === CLIENT.id && p.is_active).daily_calories === 2000, where, 'targets not saved from plan builder');
    } else fail(where, 'no targets form in plan builder');

    // Site settings: WhatsApp number.
    await page.goto(`${BASE}/admin/#settings`); await settle(page);
    const cf = await page.$('form[data-key=contact]');
    if (cf) {
      await (await cf.$('input[name=whatsapp]')).fill('919812345678');
      await (await cf.$('button[type=submit]')).click();
      await page.waitForTimeout(600);
      const v = db.table('site_settings').find((s) => s.key === 'contact')?.value;
      expect(v?.whatsapp === '919812345678', where, `contact settings not saved: ${JSON.stringify(v)?.slice(0, 120)}`);
    } else fail(where, 'no contact settings form');

    issuesSince(page, n, where);
    await ctx.close();
  });
}
