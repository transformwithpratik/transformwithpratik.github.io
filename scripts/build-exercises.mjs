// Builds the exercise library from scripts/content/library/*.txt and videos.json:
//   js/content/exercise-index.js      small list used by search, the portal and the plan builder
//   workouts/<muscle>/index.html      one page per muscle, every exercise written out
//   workouts/index.html               the muscle picker, between the @exercises markers
// Run: node scripts/build-exercises.mjs && node scripts/sync-partials.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXERCISES as OLD } from './content/exercises.mjs';
import { MUSCLES, EQUIP, LEVELS, atHome } from '../js/content/muscles.js';
import { exerciseRow } from '../js/lib/exercises.js';
import { bodyMap } from '../js/lib/body-map.js';
import { esc } from '../js/lib/util.js';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const SITE = cfg.siteUrl.replace(/\/$/, '');
const old = Object.fromEntries(OLD.map((x) => [x.slug, x]));

export function readLibrary() {
  const videos = JSON.parse(readFileSync(join(root, 'scripts/content/library/videos.json'), 'utf8'));
  const list = []; let x = null;
  for (const file of ['upper.txt', 'lower.txt']) {
    for (const [n, line] of readFileSync(join(root, 'scripts/content/library', file), 'utf8').split('\n').entries()) {
      if (!line.trim() || line.startsWith('#')) continue;
      const rest = line.slice(1).trim();
      if (line[0] === '@') {
        const [slug, name, muscle, also, equipment, level, dose] = rest.split('|').map((s) => s.trim());
        x = { slug, name, muscle, also: also ? also.split(',').map((s) => s.trim()) : [], equipment, level, dose, summary: '', steps: [], cues: [], mistakes: [], swaps: [] };
        list.push(x);
      } else if (!x) throw new Error(`${file}:${n + 1} text before the first exercise`);
      else if (line[0] === '1') x.steps.push(rest);
      else if (line[0] === '+') x.cues.push(rest);
      else if (line[0] === '!') x.mistakes.push(rest);
      else if (line[0] === '=') x.swaps = rest.split(',').map((s) => s.trim());
      else x.summary = line.trim();
    }
  }
  const by = Object.fromEntries(list.map((e) => [e.slug, e]));
  for (const e of list) {
    if (!e.steps.length) { const o = old[e.slug]; if (!o) throw new Error(`${e.slug} has no steps`); Object.assign(e, { summary: o.summary, steps: o.steps, cues: o.cues, mistakes: o.mistakes, swaps: SWAPS[e.slug] || [] }); }
    for (const s of e.swaps) if (!by[s]) throw new Error(`${e.slug}: unknown swap ${s}`);
    if (!MUSCLES[e.muscle]) throw new Error(`${e.slug}: unknown muscle ${e.muscle}`);
    if (!EQUIP[e.equipment]) throw new Error(`${e.slug}: unknown equipment ${e.equipment}`);
    if (!LEVELS[e.level]) throw new Error(`${e.slug}: unknown level ${e.level}`);
    const rank = Object.keys(LEVELS); e.swapList = e.swaps.map((s) => ({ slug: s, name: by[s].name, muscle: by[s].muscle, harder: rank.indexOf(by[s].level) > rank.indexOf(e.level) })); e.home = atHome(e);
    const v = videos[e.slug];
    if (v) { if (!/^[\w-]{11}$/.test(v.id)) throw new Error(`${e.slug}: bad video id`); e.video = { id: v.id, title: v.title, by: v.by, short: v.short !== false }; }
  }
  return list;
}

// Swaps for the exercises whose text lives in exercises.mjs.
const SWAPS = {
  'incline-dumbbell-press': ['incline-barbell-press', 'smith-incline-press', 'decline-push-up'], 'push-up': ['incline-push-up', 'knee-push-up', 'machine-chest-press'],
  'lat-pulldown': ['close-grip-pulldown', 'assisted-pull-up', 'band-row'], 'seated-cable-row': ['machine-row', 'one-arm-dumbbell-row', 'band-row'], 'one-arm-dumbbell-row': ['seated-cable-row', 'chest-supported-row', 'band-row'], 'inverted-row': ['band-row', 'seated-cable-row', 'assisted-pull-up'],
  'farmer-carry': ['dumbbell-shrug', 'dead-hang', 'pallof-press'], 'dumbbell-shoulder-press': ['machine-shoulder-press', 'overhead-press', 'landmine-press'], 'lateral-raise': ['cable-lateral-raise', 'machine-lateral-raise'],
  'dumbbell-biceps-curl': ['hammer-curl', 'cable-curl', 'band-curl'], 'triceps-pushdown': ['overhead-cable-extension', 'overhead-dumbbell-extension', 'bench-dip'],
  'barbell-back-squat': ['goblet-squat', 'hack-squat', 'leg-press'], 'goblet-squat': ['bodyweight-squat', 'leg-press', 'barbell-back-squat'], 'bodyweight-squat': ['goblet-squat', 'split-squat', 'wall-sit'], 'bulgarian-split-squat': ['split-squat', 'reverse-lunge', 'step-up'], 'walking-lunge': ['reverse-lunge', 'split-squat', 'step-up'], 'step-up': ['reverse-lunge', 'split-squat', 'bodyweight-squat'],
  'romanian-deadlift': ['single-leg-rdl', 'cable-pull-through', 'seated-leg-curl'], 'hip-thrust': ['glute-bridge', 'cable-pull-through', 'single-leg-glute-bridge'], 'glute-bridge': ['single-leg-glute-bridge', 'hip-thrust', 'clamshell'], 'standing-calf-raise': ['single-leg-calf-raise', 'seated-calf-raise', 'leg-press-calf-raise'],
  plank: ['dead-bug', 'side-plank', 'pallof-press'], 'side-plank': ['pallof-press', 'plank'], 'dead-bug': ['bird-dog', 'reverse-crunch', 'plank'], 'brisk-walk': ['incline-treadmill-walk', 'stationary-bike'], 'hip-flexor-stretch': ['worlds-greatest-stretch', 'figure-four-stretch'],
};

const shell = ({ title, description, body, script, extra = '' }) => `<!doctype html>
<html lang="en-IN">
<head>
<!-- @head -->
<!-- /@head -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${extra}</head>
<body>
<!-- @header -->
<!-- /@header -->
<main id="main">
${body}
</main>
<!-- @footer -->
<!-- /@footer -->
<script type="module" src="${script}?v=${cfg.assetVersion}"></script>
</body>
</html>
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = readLibrary();
  // 1. The small index.
  const rows = list.map((x) => [x.slug, x.name, x.muscle, x.equipment, x.level, x.video?.id || '', x.video && !x.video.short ? 1 : 0, x.also.join(', ')]);
  writeFileSync(join(root, 'js/content/exercise-index.js'), `// Written by scripts/build-exercises.mjs. Do not edit by hand.\n// slug, name, muscle, equipment, level, YouTube id, 1 if the video is wide, also works\nexport const ROWS = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n`);

  // 2. One page per muscle.
  for (const d of readdirSync(join(root, 'workouts'), { withFileTypes: true })) if (d.isDirectory() && existsSync(join(root, 'workouts', d.name, '.generated'))) rmSync(join(root, 'workouts', d.name), { recursive: true });
  const keys = Object.keys(MUSCLES);
  for (const k of keys) {
    const m = MUSCLES[k]; const xs = list.filter((x) => x.muscle === k); const eq = [...new Set(xs.map((x) => x.equipment))];
    const eqRow = eq.length > 1 ? `<div class="chip-row ex-chips" role="group" aria-label="Filter by equipment">
      <button class="chip" type="button" data-eq="" aria-pressed="true">All ${xs.length}</button>
${xs.some(atHome) && !xs.every(atHome) ? '      <button class="chip" type="button" data-eq="home" aria-pressed="false">At home</button>\n' : ''}${Object.keys(EQUIP).filter((e) => eq.includes(e)).map((e) => `      <button class="chip" type="button" data-eq="${e}" aria-pressed="false">${esc(EQUIP[e])}</button>`).join('\n')}
    </div>` : '';
    const i = keys.indexOf(k); const next = keys[(i + 1) % keys.length]; const videos = xs.filter((x) => x.video).length;
    const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: `${m.name} exercises`, numberOfItems: xs.length, itemListElement: xs.map((x, n) => ({ '@type': 'ListItem', position: n + 1, name: x.name, url: `${SITE}/workouts/${m.path}/#${x.slug}` })) };
    const body = `  <div class="container ex-page">
    <a class="ex-back" href="/workouts/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>All muscles</a>
    <header class="ex-head">
      <h1>${esc(m.name)} exercises</h1>
      <p class="lead">${esc(m.intro)}</p>
    </header>
    ${eqRow}
    <p class="sr-only" data-count aria-live="polite">${xs.length} exercises</p>
    <div class="ex-list" data-list>
${xs.map((x) => String(exerciseRow(x))).join('\n')}
    </div>
    <nav class="ex-next" aria-label="Next muscle"><a href="/workouts/${MUSCLES[next].path}/"><span>Next</span><b>${esc(MUSCLES[next].name)}</b></a></nav>
    <p class="small muted">Videos are by the channels named under each one and open on YouTube's player. Stop any exercise that causes sharp pain, and ask a doctor or physiotherapist first if you have an injury or a health condition.</p>
  </div>`;
    const dir = join(root, 'workouts', m.path); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, '.generated'), '');
    writeFileSync(join(dir, 'index.html'), shell({
      title: `${xs.length} ${m.name.toLowerCase()} exercises with form tips${videos > xs.length / 2 ? ' and videos' : ''} | Transform with Pratik`,
      description: `${m.intro} ${xs.slice(0, 4).map((x) => x.name).join(', ')} and more: steps, cues, mistakes to avoid and swaps.`.slice(0, 300),
      body, script: '/js/pages/muscle.js', extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n`,
    }));
  }

  // 3. The picker on /workouts.
  const hub = join(root, 'workouts', 'index.html'); const html = readFileSync(hub, 'utf8'); const block = /<!-- @exercises -->[\s\S]*?<!-- \/@exercises -->/;
  if (!block.test(html)) throw new Error('workouts/index.html is missing the @exercises markers');
  const tiles = `<div class="body-map" data-map aria-hidden="true">${bodyMap}<p><span>Front</span><span>Back</span></p></div>
    <ul class="muscle-list">
${keys.map((k) => `      <li><a href="/workouts/${MUSCLES[k].path}/" data-muscle="${k}"><b>${esc(MUSCLES[k].name)}</b><span>${list.filter((x) => x.muscle === k).length}</span></a></li>`).join('\n')}
    </ul>`;
  writeFileSync(hub, html.replace(block, () => `<!-- @exercises -->\n    ${tiles}\n    <!-- /@exercises -->`).replace(/(<span data-total>)\d+/g, `$1${list.length}`));
  console.log(`${list.length} exercises, ${list.filter((x) => x.video).length} with a video, ${keys.length} muscle pages`);
}
