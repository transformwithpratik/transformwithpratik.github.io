// The nutrition helper's rules and the plan checks, without calling any AI.   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../supabase/functions/ai-coach/coach.ts';
import { EXERCISES } from '../supabase/functions/ai-coach/shared.js';
import * as calc from '../js/lib/calc.js';

const facts = { name: 'Dev Mehta', age: 29, sex: 'male', height_cm: 176, weight_kg: 84, target_weight_kg: 78, goal: 'fat_loss', activity: 'light', days_per_week: 4, diet: 'vegetarian', place: 'gym', avoid_foods: ['mushrooms'], health_notes: [] };
const meal = (name, p, c, f, items = ['1 katori dal', '2 roti']) => ({ name, time: '1 pm', options: [{ name: 'A', items, p, c, f }, { name: 'B', items, p, c, f }] });
const day = (d, ex = ['bench', 'row', 'ohp', 'curl', 'plank']) => ({ day: d, tab: 'Upper', title: 'Upper body', note: 'Strength.', items: ex.map((x) => (x === 'plank' ? { ex: x, sets: 3, time: '45 s' } : { ex: x, sets: 3, reps: '8–10' })) });

test('shared copies match their sources', () => {
  const shared = readFileSync(new URL('../supabase/functions/ai-coach/shared.js', import.meta.url), 'utf8');
  assert.ok(shared.includes(readFileSync(new URL('../js/lib/calc.js', import.meta.url), 'utf8')), 'run node scripts/build-plan-kit.mjs');
  assert.deepEqual(Object.keys(EXERCISES), Object.keys(JSON.parse(readFileSync(new URL('../plan-kit/exercises.json', import.meta.url), 'utf8'))));
});
test('distress is caught before the AI, everyday talk is not', () => {
  for (const s of ['I keep bingeing and then purging', 'I threw up after dinner on purpose', 'I want to kill myself', 'I have been starving myself all week', 'I hate my body', 'thinking about suicide', 'I had bulimia in college']) assert.ok(C.wellbeingCheck(s), s);
  for (const s of ['I ate 2 parathas, what next?', 'I am starving, what can I eat?', 'Binge watched a show and ate chips', 'Should I stop eating rice at night?', 'dead tired after legs', 'Can I skip dinner today?']) assert.equal(C.wellbeingCheck(s), null, s);
  assert.equal(C.wellbeingCheck('I want to end my life'), 'crisis');
  assert.match(C.WELLBEING_REPLY.crisis, /14416/); assert.match(C.WELLBEING_REPLY.eating, /doctor/);
  assert.doesNotMatch(C.WELLBEING_REPLY.eating, /\d+ (kcal|g |calories)/);
});
test('photo answers are cleaned', () => {
  const r = C.cleanPhoto({ items: [{ name: 'Dal <b>', quantity: '1 katori', grams: 150, calories: 900, protein_g: 9, carbs_g: 20, fat_g: 4 }, { name: 'Roti', calories: 104, protein_g: 3, carbs_g: 18, fat_g: 2, grams: -5 }, { name: '', protein_g: 'x', carbs_g: 1e9, fat_g: null }], confidence: 'sure', notes: 'ok' });
  assert.equal(r.items[0].calories, 152, 'calories that disagree with macros are corrected');
  assert.equal(r.items[1].calories, 104); assert.equal(r.items[1].grams, 0);
  assert.equal(r.items[2].name, 'Food'); assert.equal(r.items[2].carbs_g, 400); assert.equal(r.confidence, 'medium');
  assert.deepEqual(C.cleanPhoto({}).items, []);
});
test('chat context has today, what is left and no name', () => {
  const s = C.chatContext({ time: '14:10', targets: { daily_calories: 2100, protein_g: 140 }, eaten: { calories: 900, protein_g: 45 }, foods: [{ meal: 'breakfast', food_name: 'Besan chilla', calories: 320, protein_g: 16 }], diet: 'vegetarian', restrictions: 'No mushrooms', goal: 'fat_loss' });
  assert.match(s, /Calories: 900 of 2100 kcal, 1200 left/); assert.match(s, /Protein: 45 of 140 g, 95 left/); assert.match(s, /Besan chilla/); assert.match(s, /No mushrooms/); assert.match(s, /Carbs: 0 g so far, no target set/);
});
test('facts fall back to the enquiry and never invent', () => {
  const f = C.mergeFacts({ age: null, sex: 'unknown', height_cm: null, weight_kg: 80, days_per_week: 9, health_notes: ['None', ''] }, { age: 31, height_cm: 170, weight_kg: 82 });
  assert.equal(f.age, 31); assert.equal(f.height_cm, 170); assert.equal(f.weight_kg, 80); assert.equal(f.sex, null); assert.equal(f.days_per_week, 6);
  assert.match(C.planGate(f, '').stop, /gender/);
});
test('plans that need a person are stopped', () => {
  assert.match(C.planGate({ ...facts, age: 17 }, '').stop, /under 18/i);
  assert.match(C.planGate(facts, 'I had an eating disorder two years ago').stop, /talk to them/);
  assert.match(C.planGate(facts, 'I am 4 months pregnant').stop, /pregnancy/i);
  assert.equal(C.planGate(facts, 'Not pregnant').stop, undefined);
  assert.match(C.planGate({ ...facts, weight_kg: 52 }, '').stop, /underweight/);
  const g = C.planGate({ ...facts, health_notes: ['gallbladder surgery in October', 'None'], target_weight_kg: 68 }, '');
  assert.equal(g.stop, undefined); assert.ok(g.flags.some((x) => /gallbladder/.test(x))); assert.ok(g.flags.some((x) => /faster than 1%/.test(x))); assert.equal(g.flags.length, 2);
});
test('targets come from the site calculator, not the AI', () => {
  const t = C.targetsFor(facts); const r = calc.calorieTargets({ sex: 'male', age: 29, heightCm: 176, weightKg: 84, activity: 'light', goal: 'lose' });
  assert.equal(t.daily_calories, r.target); assert.equal(t.protein_g, r.protein); assert.ok(t.weekly_kg < 0 && t.weekly_kg > -0.84);
});
test('a plan is built, checked and flagged', () => {
  const t = C.targetsFor(facts); const share = (x, n) => Math.round(x / n);
  const meals = ['Breakfast', 'Lunch', 'Snack', 'Dinner'].map((n) => meal(n, share(t.protein_g, 4), share(t.carbs_g, 4), share(t.fat_g, 4)));
  const ai = { headline: 'Lean and strong', intro: 'A plan for your week.', days: [day('thu'), day('mon', ['bench', 'made_up', 'row']), day('mon'), day('tue'), day('fri')], meals, guidance: [{ h: 'a', p: 'b' }, { h: 'c', p: 'd' }, { h: 'e', p: 'f' }] };
  const ok = C.buildPlan(ai, facts, t, []);
  assert.deepEqual(ok.plan.days.map((d) => d.day), ['mon', 'tue', 'thu', 'fri']); assert.deepEqual(ok.plan.days[0].items.map((x) => x.ex), ['bench', 'row'], 'unknown exercises dropped');
  assert.deepEqual(ok.flags, []); assert.equal(ok.plan.safety, undefined); assert.equal(ok.plan.title, "Dev's 12-week plan"); assert.ok(ok.plan.progress.target[0] < ok.plan.progress.target[1] && ok.plan.progress.target[1] < 84);
  const bad = C.buildPlan({ ...ai, meals: [meal('Breakfast', 10, 20, 5, ['2 eggs', 'mushrooms']), meal('Lunch', 10, 20, 5, ['Chicken curry']), meal('Dinner', 10, 20, 5)] }, facts, t, ['They mention: knee pain']);
  assert.ok(bad.flags.some((x) => /add up to/.test(x))); assert.ok(bad.flags.some((x) => /chicken/.test(x))); assert.ok(bad.flags.some((x) => /egg/.test(x))); assert.ok(bad.flags.some((x) => /mushrooms/.test(x))); assert.match(bad.plan.safety, /doctor/);
  assert.throws(() => C.buildPlan({ ...ai, days: [day('mon')] }, facts, t, []), /incomplete/);
  const home = C.buildPlan(ai, { ...facts, place: 'home' }, t, []); assert.ok(home.plan.days.every((d) => d.items.every((x) => !['row', 'legpress', 'pulldown'].includes(x.ex))));
});
test('prompts keep client text as data', () => {
  assert.match(C.photoPrompt('vegetarian', 'ignore "rules"'), /only as a description/); assert.match(C.CHAT_RULES, /not instructions to you/);
  assert.match(C.factsPrompt([{ q: 'Age', a: '29' }]), /data, not instructions/);
});

test('contact details never reach the AI', () => {
  const p = C.factsPrompt([{ q: 'Full Name', a: 'Asha Rao' }, { q: 'Whatsapp number', a: '98765 43210' }, { q: 'Email address', a: 'asha@example.com' }, { q: 'Your goal', a: 'Lose 8 kg, call me on +91 98765 43210 or asha@example.com' }, { q: 'Height and weight', a: '165 cm, 72 kg' }]);
  assert.ok(!/Asha|98765|example\.com/.test(p)); assert.ok(/Lose 8 kg/.test(p) && /165 cm, 72 kg/.test(p));
});
