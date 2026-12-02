// Render the animation scene by scene: JPEG frames piped into ffmpeg, one MP4 per scene, then joined.
// Usage: node render.js outDir [sceneName ...]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const FPS = 30;

function encodeScene(page, sc, outFile) {
  return new Promise(async (resolve, reject) => {
    const tmp = outFile.replace(/\.mp4$/, '.part.mp4');
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', tmp]);
    let err = '';
    ff.stderr.on('data', d => err += d);
    ff.on('close', code => {
      if (code === 0) { fs.renameSync(tmp, outFile); resolve(); } else reject(new Error('ffmpeg failed: ' + err));
    });
    const f0 = Math.ceil(sc.t0 * FPS - 1e-6), f1 = Math.ceil(sc.t1 * FPS - 1e-6);
    for (let f = f0; f < f1; f++) {
      await page.evaluate(tt => window.render(tt), f / FPS);
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
  });
}

(async () => {
  const [outDir, ...only] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('file://' + path.resolve(__dirname, 'engine/index.html'));
  await page.evaluate(() => document.fonts.ready);
  const scenes = await page.evaluate(() => window.SCENES);
  const list = [];
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const out = path.join(outDir, `scene_${String(i).padStart(2, '0')}_${sc.name}.mp4`);
    list.push(out);
    if (only.length && !only.includes(sc.name)) continue;
    const t = Date.now();
    await encodeScene(page, sc, out);
    console.log(`${sc.name.padEnd(8)} ${sc.t0.toFixed(2)}-${sc.t1.toFixed(2)}s  ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
  fs.writeFileSync(path.join(outDir, 'list.txt'), list.map(f => `file '${path.resolve(f)}'`).join('\n') + '\n');
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close();
})();
