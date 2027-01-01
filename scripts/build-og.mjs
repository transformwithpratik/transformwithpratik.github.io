// Renders assets/og-default.png, the picture shown when a link is shared on WhatsApp, Instagram or LinkedIn,
// and the PNG app icons from assets/favicon.svg.
//   node scripts/build-og.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(fileURLToPath(import.meta.url), '..', '..');
const b64 = (...p) => readFileSync(join(root, 'assets', ...p)).toString('base64');
const font = `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${b64('fonts', 'archivo.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>${font}*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#FFD400;color:#0A0A0A;font-family:Archivo,sans-serif;position:relative;overflow:hidden}
svg{position:absolute;inset:auto 0 0 0;width:1200px;height:330px}.in{position:absolute;inset:64px 72px}
.b{font-size:34px;font-weight:900;font-variation-settings:'wdth' 112}.b{display:inline-flex;align-items:center;gap:16px}.b svg{position:static;width:56px;height:56px}
h1{font-size:88px;line-height:.96;letter-spacing:-.03em;font-weight:850;font-variation-settings:'wdth' 118;margin:58px 0 32px}.me{position:absolute;right:28px;bottom:-60px;width:520px}p{font-size:30px;line-height:1.4;font-weight:600;margin:0}</style>
<svg viewBox="0 0 1200 400" preserveAspectRatio="none"><path d="M0,360 C120,352 180,330 260,322 S400,330 470,300 S600,250 680,246 S820,210 900,168 S1060,120 1200,64 L1200,400 L0,400 Z" fill="#0A0A0A" opacity=".08"/><path d="M0,360 C120,352 180,330 260,322 S400,330 470,300 S600,250 680,246 S820,210 900,168 S1060,120 1200,64" fill="none" stroke="#0A0A0A" stroke-width="6"/></svg>
<img class="me" src="data:image/webp;base64,${b64('pratik', 'hero.webp')}"><div class="in"><div class="b"><svg viewBox="0 0 34 34"><rect width="34" height="34" rx="9" fill="#0A0A0A"/><path d="M7 23.5l6-6.5 4.5 3.5L27 10" fill="none" stroke="#FFD400" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Transform with Pratik</span></div><h1>Fitness<br>that fits a<br>full&#8209;time job.</h1><p>Online coaching for busy professionals.</p></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'assets', 'og-default.png') });
const mark = readFileSync(join(root, 'assets', 'favicon.svg'), 'utf8');
for (const [file, size, bleed] of [['favicon-32.png', 32], ['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180, true]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0;background:${bleed ? '#FFD400' : 'transparent'}}svg{display:block;width:${size}px;height:${size}px}</style>${mark}`);
  await page.screenshot({ path: join(root, 'assets', file), omitBackground: true });
}
await browser.close();
