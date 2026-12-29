// "What your protein looks like": drag your weight, the thali fills to your daily target.
// Target is 1.6 g per kg (Morton 2018, see /science#protein). Portions use the same rounded
// protein values as the nutrition guide (/library/nutrition-fundamentals).
import { $, $$, html, setHTML } from './util.js';
import { tween } from './motion.js';

export const PER_KG = 1.6;
const FOODS = {
  paneer: { g: 18, say: (n) => `${n * 100} g paneer` },
  dal: { g: 7, say: (n) => `${n} katori dal` },
  curd: { g: 15, say: (n) => `${n * 150} g hung curd` },
  soya: { g: 16, say: (n) => `${n * 30} g dry soya chunks` },
  chana: { g: 13, say: (n) => `${n} cup${n > 1 ? 's' : ''} boiled chana` },
  tofu: { g: 17, say: (n) => `${n * 100} g tofu` },
};
const ORDER = ['paneer', 'dal', 'curd', 'soya', 'chana', 'dal', 'tofu', 'curd', 'chana', 'soya', 'paneer', 'dal', 'tofu', 'dal', 'curd'];
const WHEY = 23;

// Adds portions in a fixed order until the day is within 4 g of the target, skipping any that would overshoot.
export function fillThali(kg, whey = false) {
  const target = Math.round(kg * PER_KG);
  const count = Object.fromEntries(Object.keys(FOODS).map((k) => [k, 0]));
  let total = whey ? WHEY : 0;
  for (const k of ORDER) {
    if (total >= target - 4) break;
    if (total + FOODS[k].g <= target + 5) { count[k] += 1; total += FOODS[k].g; }
  }
  return { target, total, count };
}

export function initThali(root = $('[data-thali]')) {
  if (!root) return;
  const slider = $('[data-kg]', root); const whey = $('[data-whey]', root);
  let shown = Number($('[data-grams]', root).textContent) || 0; let stop = () => {};
  const update = () => {
    const kg = Number(slider.value);
    const { target, count } = fillThali(kg, whey.checked);
    $('[data-kg-out]', root).textContent = kg;
    slider.style.setProperty('--fill', `${((kg - slider.min) / (slider.max - slider.min)) * 100}%`);
    slider.setAttribute('aria-valuetext', `${kg} kg, ${target} g of protein a day`);
    stop();
    stop = tween(shown, target, 260, (v) => { shown = v; $('[data-grams]', root).textContent = String(Math.round(v)); });
    $$('[data-bowl]', root).forEach((b) => { const n = count[b.dataset.bowl]; b.style.setProperty('--full', String([0, 0.8, 1][Math.min(n, 2)])); b.classList.toggle('empty', !n); b.classList.toggle('many', n > 1); $('.n', b).textContent = `×${n}`; });
    const list = Object.entries(count).filter(([, n]) => n).map(([k, n]) => FOODS[k].say(n));
    if (whey.checked) list.push('1 scoop whey');
    setHTML($('[data-foods]', root), list.map((x) => html`<li>${x}</li>`));
  };
  slider.addEventListener('input', update);
  whey.addEventListener('change', update);
  update();
}
