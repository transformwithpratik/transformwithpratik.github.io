// Builds /food-pairing from js/content/pairings.js.
//   node scripts/build-pairings.mjs && node scripts/sync-partials.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOODS, GROUPS, PROOF, STUDIES, VITC, WHY } from '../js/content/pairings.js';
import { equation, extras, foodRow, reason } from '../js/lib/pairings.js';
import { esc } from '../js/lib/util.js';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const title = 'What to add to your food to absorb more | Transform with Pratik';
const description = `Type what you are eating and see what to add: lemon on sprouts, fat with salad, pepper with haldi. ${FOODS.length} everyday Indian foods, with the study behind each tip.`;
const first = FOODS[0];
const used = [...new Set(Object.values(WHY).flatMap((w) => w.studies))].map((k) => STUDIES[k]).filter((s) => s.doi);
const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: 'What to add to your food', description, author: { '@type': 'Person', name: 'Pratik Jain' }, publisher: { '@type': 'Organization', name: 'Transform with Pratik' }, mainEntityOfPage: `${cfg.siteUrl.replace(/\/$/, '')}/food-pairing/`, citation: used.map((s) => ({ '@type': 'ScholarlyArticle', name: s.cite, sameAs: `https://doi.org/${s.doi}` })) };
const WRONG = [['“A squeeze of lemon is plenty.”', 'It helps, but a spoon of lemon juice has about 6 mg of vitamin C. A small guava has about 125 mg.', 'vitc'], ['“Dal and rice must be on the same plate.”', 'Eating both on the same day is enough.', 'grainpulse'], ['“Soak your almonds to unlock them.”', 'Tests found no gain.', 'soaknuts'], ['“Palak is good for calcium.”', 'You absorb about 5% of it.', 'spinachca'], ['“Always take vitamin C with an iron tablet.”', 'A trial in 440 patients found it made no difference.', 'irontab']];
const top = Math.max(...VITC.map((v) => v[1]));

const page = `<!doctype html>
<html lang="en-IN">
<head>
<!-- @head -->
<!-- /@head -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<!-- @header -->
<!-- /@header -->
<main id="main" class="fp">
  <nav class="container subnav" aria-label="Food"><a href="/food-pairing/" aria-current="page">What to add</a><a href="/nutrition/">Recipes and guides</a></nav>
  <div class="container fp-top">
    <h1>What to add to your food</h1>
    <p class="lead">Tell me what you are eating. I’ll tell you what to put with it so your body gets more out of it.</p>
    <div class="fp-find">
      <label class="sr-only" for="fp-q">What are you eating?</label>
      <input class="input" id="fp-q" type="search" placeholder="I’m eating: sprouts, dal, eggs" autocomplete="off" enterkeyhint="search" data-q>
      <ul class="fp-sug" data-sug hidden></ul>
    </div>
    <div class="chip-row" role="group" aria-label="Popular foods">
${['sprouts', 'dal', 'palak', 'paneer', 'eggs', 'roti', 'oats', 'rice', 'dahi', 'chai'].map((id) => FOODS.find((f) => f.id === id)).map((f, i) => `      <button class="chip" type="button" data-pick="${f.id}" aria-pressed="${i === 0}">${esc(f.name.split(' and ')[0])}</button>`).join('\n')}
    </div>
  </div>
  <div data-answer aria-live="polite">
    <section class="on-yellow fp-slab"><div class="container">${equation(first)}
      <div class="fp-first">${reason(first.add[0][2])}</div>
      <p class="fp-share no-print"><button class="btn btn-ghost" type="button" data-share hidden>Share this</button></p></div></section>
    <div class="container fp-more">${extras(first)}</div>
  </div>

  <section class="section band"><div class="container">
    <h2>How much vitamin C is that?</h2>
    <p class="muted" style="max-width:60ch">A review puts the useful dose at about 20 mg of vitamin C for every 3 mg of iron, and more when the meal has a lot of dal or whole grain. A bowl of dal has about 3 mg of iron. So use the whole lemon, or have a fruit.</p>
    <div class="fv fp-vitc" data-viz>
${VITC.map(([n, v], i) => `      <div class="fv-row" style="--v:${Math.max(3, Math.round(v / top * 100))}%;--i:${i}"><span>${esc(n)}</span><span class="fv-track"><i></i></span><b>${v} mg</b></div>`).join('\n')}
    </div>
    <p class="fact-source">Amounts: <a href="${STUDIES.usda.url}" target="_blank" rel="noopener">USDA FoodData Central</a>. Dose: <a href="https://doi.org/${STUDIES.vitcdose.doi}" target="_blank" rel="noopener">${esc(STUDIES.vitcdose.cite)}</a>.</p>
  </div></section>

  <section class="section" id="all"><div class="container">
    <h2>Every food on the list</h2>
    <div class="fp-all">
${Object.entries(GROUPS).map(([k, name]) => `      <div><h3>${esc(name)}</h3><ul class="fp-list">${FOODS.filter((f) => f.group === k).map((f) => String(foodRow(f))).join('')}</ul></div>`).join('\n')}
    </div>
  </div></section>

  <section class="section band"><div class="container">
    <h2>Five things people get wrong</h2>
    <dl class="fp-wrong">
${WRONG.map(([q, a, k]) => `      <div><dt>${esc(q)}</dt><dd>${esc(a)} ${WHY[k].studies[0] ? `<a href="${STUDIES[WHY[k].studies[0]].doi ? `https://doi.org/${STUDIES[WHY[k].studies[0]].doi}` : ''}" target="_blank" rel="noopener">See the study</a>` : ''}</dd></div>`).join('\n')}
    </dl>
    <h2 style="margin-top:56px">How sure can we be?</h2>
    <dl class="ev-key">
${Object.entries(PROOF).map(([k, v]) => `      <div><dt><span class="ev ev-${k}">${esc(v.label)}</span></dt><dd>${esc(v.note)}</dd></div>`).join('\n')}
    </dl>
    <p class="small muted" style="max-width:72ch">Most tests measure one meal. Over weeks of mixed meals the gains are smaller, and your own iron level matters more than any pairing. Eat enough protein and vegetables first, then use these to get more from them. Summaries are mine and were checked against each study’s PubMed record in January 2027.</p>
    <div class="notice" style="margin-top:20px;max-width:72ch"><span>Ask your doctor first if you have thalassaemia, haemochromatosis, kidney disease or kidney stones, are pregnant, or take blood thinners, thyroid or other regular medicine. Low iron needs a blood test, not a guess.</span></div>
  </div></section>

  <section class="section-tight"><div class="container"><div class="cta-band">
    <div><h2>Want meals planned like this?</h2><p>Clients get meals built around what they already eat, with the protein worked out.</p></div>
    <a class="btn" href="/book">Start your transformation</a>
  </div></div></section>
</main>
<!-- @footer -->
<!-- /@footer -->
<script type="module" src="/js/pages/food-pairing.js?v=${cfg.assetVersion}"></script>
</body>
</html>
`;
mkdirSync(join(root, 'food-pairing'), { recursive: true });
writeFileSync(join(root, 'food-pairing', 'index.html'), page);
console.log(`Wrote /food-pairing with ${FOODS.length} foods and ${Object.keys(WHY).length} reasons`);
