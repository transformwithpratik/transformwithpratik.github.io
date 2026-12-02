// Usage: node snap.js out_dir t1 t2 ...  -> writes PNG frames at those times
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const [outDir, ...times] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, 'engine/index.html'));
  await page.evaluate(() => document.fonts.ready);
  for (const ts of times) {
    if (ts === 'cover') { await page.evaluate(() => window.renderCover()); await page.screenshot({ path: path.join(outDir, 'cover.png') }); continue; }
    const t = parseFloat(ts);
    await page.evaluate(tt => window.render(tt), t);
    await page.screenshot({ path: path.join(outDir, `t_${t.toFixed(2)}.png`) });
  }
  const meta = await page.evaluate(() => ({ scenes: window.SCENES, words: window.WORDS }));
  fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 1));
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close();
})();
