// The words on a client's plan page must agree with its numbers and their diet.   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { starterPlan, syncWords, dietClashes, liftingDays, toStructured } from '../js/lib/plan-page.js';
import { cleanPhone } from '../js/lib/util.js';

const sample = JSON.parse(readFileSync(new URL('../plan-kit/sample-plan.json', import.meta.url)));
const lib = JSON.parse(readFileSync(new URL('../plan-kit/exercises.json', import.meta.url)));

test('a new plan starts with the client\'s own numbers and nothing from the sample client', () => {
  const p = starterPlan(sample, { name: 'Asha Verma', diet: 'vegetarian', targets: { daily_calories: 1700, protein_g: 110, carbs_g: 180, fat_g: 55 } });
  const words = JSON.stringify({ ...p, days: p.days.map((d) => d.checklist), food: { ...p.food, meals: [] } });
  assert.equal(p.title, 'Asha\'s 12-week plan'); assert.match(p.food.heading, /1,700/); assert.ok(p.stats.some(([b]) => b === '110 g'));
  assert.ok(!/160 g|2,150|2,200|[Ee]ggetarian|egg|Maggi/.test(words), words.match(/.{20}(160 g|2,150|egg|Maggi).{20}/)?.[0]);
  assert.deepEqual(dietClashes(p, 'vegetarian'), []);
  assert.equal(sample.food.targets.protein, 160, 'the sample itself is not changed');
});

test('changing targets and days changes the text', () => {
  const p = structuredClone(sample); p.targetKcal = 1850; p.food.targets = { kcal: [1800, 1900], protein: 125, carbs: 200, fat: 55 }; p.days = p.days.slice(0, 3);
  syncWords(p, { protein: 160 });
  assert.equal(p.food.heading, 'Eat about 1,850 calories'); assert.equal(liftingDays(p), 2);
  assert.deepEqual(p.stats.slice(1), [['2 days', 'lifting each week'], ['125 g', 'protein a day']]);
  assert.ok(p.guidance.points.some((x) => /your 125 g/.test(x.p)) && !/160 g/.test(JSON.stringify(p.guidance)));
});

test('foods that do not fit the diet are pointed out', () => {
  const plan = (x) => ({ food: { meals: [{ name: 'Lunch', options: [{ name: 'A', items: x }] }] } });
  assert.equal(dietClashes(plan(['2 boiled eggs']), 'vegetarian').length, 1); assert.equal(dietClashes(plan(['2 boiled eggs']), 'eggetarian').length, 0);
  assert.equal(dietClashes(plan(['100 g paneer']), 'vegan').length, 1); assert.equal(dietClashes(plan(['1 glass soy milk']), 'vegan').length, 0);
  assert.equal(dietClashes(plan(['aloo sabzi']), 'jain').length, 1); assert.equal(dietClashes(plan(['grilled chicken']), 'non_vegetarian').length, 0);
});

test('the food log and daily message get the same plan', () => {
  const { days, meals } = toStructured(sample, lib);
  assert.equal(days.length, sample.days.length); assert.ok(days.every((d) => /^(mon|tue|wed|thu|fri|sat|sun)$/.test(d.weekday) && d.exercises.length)); assert.equal(meals.length, sample.food.meals.length); assert.ok(meals.every((m) => m.calories > 0 && m.items.length));
});

test('phone numbers', () => {
  assert.equal(cleanPhone('98123 45678'), '919812345678'); assert.equal(cleanPhone('+91 98123-45678'), '919812345678'); assert.equal(cleanPhone('+1 415 555 0132'), '14155550132');
  assert.equal(cleanPhone(''), ''); for (const bad of ['12', 'hello', 'call me 9812345678', '98765']) assert.equal(cleanPhone(bad), null, bad);
});

test('a vegetarian draft never opens with an empty meal, and its macros add up', () => {
  const p = starterPlan(sample, { name: 'Asha', diet: 'vegetarian', targets: { daily_calories: 1700, protein_g: 110, carbs_g: 180, fat_g: 55 } });
  for (const m of p.food.meals) { assert.ok(m.options.length, m.name); for (const o of m.options) assert.ok(Math.abs(o.kcal - (4 * o.p + 4 * o.c + 9 * o.f)) <= 20, `${o.name} ${o.kcal}`); }
  assert.equal(dietClashes(p, 'vegetarian').length, 0);
});
