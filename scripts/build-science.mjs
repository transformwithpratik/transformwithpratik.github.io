// Builds /science from js/content/facts.js and puts today's-fact markup into the homepage.
//   node scripts/build-science.mjs && node scripts/sync-partials.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACTS, TOPICS, EVIDENCE } from '../js/content/facts.js';
import { factRow, factSlide } from '../js/lib/facts.js';
import { esc } from '../js/lib/util.js';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const title = 'Fitness facts backed by research | Transform with Pratik';
const description = `${FACTS.length} findings on protein, steps, sleep, coffee, chai and strength training. Each one names who was tested, how sure we can be, and links to the study.`;
const jsonLd = {
  '@context': 'https://schema.org', '@type': 'Article', headline: 'What the research says', description,
  author: { '@type': 'Person', name: 'Pratik Jain' }, publisher: { '@type': 'Organization', name: 'Transform with Pratik' },
  mainEntityOfPage: `${cfg.siteUrl.replace(/\/$/, '')}/science/`,
  citation: FACTS.map((f) => ({ '@type': 'ScholarlyArticle', name: f.source.cite, sameAs: `https://doi.org/${f.source.doi}` })),
};
const page = `<!doctype html>
<html lang="en-IN">
<head>
<!-- @head -->
<!-- /@head -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
<!-- @header -->
<!-- /@header -->

<main id="main">
  <header class="page-head container">
    <h1>What the research says</h1>
    <p class="lead">The findings I coach by, in plain words. Each one says who was tested, how sure we can be, and what to do about it.</p>
  </header>
  <div class="container" style="padding-bottom:96px">
    <dl class="ev-key">
${Object.entries(EVIDENCE).map(([k, v]) => `      <div><dt><span class="ev ev-${k}">${esc(v.label)}</span></dt><dd>${esc(v.note)}</dd></div>`).join('\n')}
    </dl>
    <div class="fact-filter no-print">
      <div class="chip-row" role="group" aria-label="Filter by topic">
        <button class="chip" type="button" data-filter-topic="" aria-pressed="true">All</button>
${Object.entries(TOPICS).map(([k, v]) => `        <button class="chip" type="button" data-filter-topic="${k}" aria-pressed="false">${esc(v)}</button>`).join('\n')}
      </div>
      <span class="small muted" data-count aria-live="polite">${FACTS.length} findings</span>
    </div>
    <div class="fact-rows">
${FACTS.map((f) => String(factRow(f))).join('\n')}
    </div>
    <p class="small muted" style="max-width:72ch;margin-top:32px">Summaries are mine and were checked against each study's abstract on PubMed in December 2026. Studies describe averages, so your result can differ. This is general education, not medical advice: if you have a health condition, are pregnant or take medication, check with your doctor first.</p>
    <div class="cta-band" style="margin-top:48px">
      <div><h2>Want this turned into a plan?</h2><p>Coaching applies these basics to your schedule, food and goal, and adjusts them every week.</p></div>
      <a class="btn" href="/book">Start your transformation</a>
    </div>
  </div>
</main>

<!-- @footer -->
<!-- /@footer -->
<script type="module" src="/js/pages/science.js?v=${cfg.assetVersion}"></script>
</body>
</html>
`;
mkdirSync(join(root, 'science'), { recursive: true });
writeFileSync(join(root, 'science', 'index.html'), page);

const home = join(root, 'index.html');
const block = /<!-- @fact -->[\s\S]*?<!-- \/@fact -->/;
const html = readFileSync(home, 'utf8');
if (!block.test(html)) throw new Error('index.html is missing the @fact markers');
writeFileSync(home, html.replace(block, () => `<!-- @fact -->\n${factSlide(FACTS[0])}\n<!-- /@fact -->`));
console.log(`Wrote /science with ${FACTS.length} facts and updated the homepage`);
