// Markup for the food pairing page. Used in the browser and by scripts/build-pairings.mjs.
import { html, raw } from './util.js';
import { WHY, PROOF, STUDIES } from '../content/pairings.js';
import { vizBlock } from './facts.js';

const RESULT = { iron: 'more iron absorbed', protein: 'a complete protein meal', calcium: 'calcium your bones can use', 'vitamin A': 'more vitamin A absorbed', 'vitamin C': 'vitamin C as well', 'vitamin D': 'more vitamin D', 'vitamin K': 'more vitamin K absorbed', fibre: 'more of its plant compounds', lycopene: 'more lycopene absorbed', sulforaphane: 'four times the sulforaphane', curcumin: 'more curcumin in your blood', flavanols: 'flavanols that survive', energy: 'a meal that lasts', 'steady sugar': 'a gentler sugar rise' };
const OWN = { whey: 'absorbed well as it is', chai: 'iron you keep', 'iron-tablet': 'the same result', maggi: 'a proper meal', snacks: 'a snack you can plan for', aloo: 'a meal that keeps you full', gur: 'a better snack', dahi: 'protein, calcium and vitamin C', fruit: 'more iron from the meal', 'calcium-tablet': 'calcium your bones can use' };
export const resultOf = (f) => OWN[f.id] || RESULT[f.add[0][1]] || f.add[0][1];
const href = (s) => (s.url ? s.url : s.doi ? `https://doi.org/${s.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`);

export const studyLine = (w) => (w.studies.length ? html`<p class="fp-src">${w.studies.map((k) => html`<a href="${href(STUDIES[k])}" target="_blank" rel="noopener">${STUDIES[k].cite}</a>`)}</p>` : '');
export const reason = (key, viz = true) => { const w = WHY[key]; return w ? html`<div class="fp-why"><p>${w.text}</p>${viz ? vizBlock(w.viz) : ''}<p class="fact-who"><span class="ev ev-${w.proof}">${PROOF[w.proof].label}</span> ${w.who}.</p>${studyLine(w)}</div>` : ''; };

const fold = (what, key, sub) => (WHY[key] ? html`<details class="fp-row"><summary><span><b>${what}</b>${sub ? html`<small>${sub}</small>` : ''}</span>${raw('<svg class="ex-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>')}</summary>${reason(key)}</details>` : html`<p class="fp-row fp-plain"><b>${what}</b></p>`);

export const equation = (f, tag = 'h2') => html`<div class="fp-eq">
  ${raw(`<${tag}>`)}<span class="fp-a">${f.name}</span><span class="fp-b"><i aria-hidden="true">+</i>${f.add[0][0]}</span><span class="fp-c"><i aria-hidden="true">=</i>${resultOf(f)}</span>${raw(`</${tag}>`)}
</div>`;

export const extras = (f) => html`${f.add.length > 1 ? html`<section><h3>Also good with it</h3>${f.add.slice(1).map(([what, helps, key]) => fold(what, key, WHY[key].short))}</section>` : ''}
  ${f.keep.length ? html`<section><h3>Keep apart</h3>${f.keep.map(([what, key]) => fold(what, key, WHY[key]?.short))}</section>` : ''}
  ${f.prep.length ? html`<section><h3>When you make it</h3>${f.prep.map(([what, key]) => fold(what, key, WHY[key]?.short))}</section>` : ''}`;

// The list further down: one line per food.
export const foodRow = (f) => html`<li><a href="#${f.id}" data-food="${f.id}"><b>${f.name}</b><span>${f.add[0][0]}</span></a></li>`;
