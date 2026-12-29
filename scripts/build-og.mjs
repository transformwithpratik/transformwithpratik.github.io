// Renders assets/og-default.png, the picture shown when a link is shared on WhatsApp, Instagram or LinkedIn.
//   E2E_FONT=/path/to/archivo-latin-standard-normal.woff2 node scripts/build-og.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(fileURLToPath(import.meta.url), '..', '..');
const font = process.env.E2E_FONT ? `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${readFileSync(process.env.E2E_FONT).toString('base64')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}` : '';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>${font}*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#171A18;color:#F5F5F0;font-family:Archivo,sans-serif;position:relative;overflow:hidden}
svg{position:absolute;inset:auto 0 0 0;width:1200px;height:330px}.in{position:absolute;inset:64px 72px}
.b{font-size:34px;font-weight:900;font-variation-settings:'wdth' 112}.b b{color:#B8F36B}
h1{font-size:104px;line-height:.94;letter-spacing:-.03em;font-weight:850;font-variation-settings:'wdth' 118;margin:62px 0 36px}p{font-size:30px;line-height:1.4;color:#D9DCD3;margin:0}</style>
<svg viewBox="0 0 1200 400" preserveAspectRatio="none"><path d="M0,360 C120,352 180,330 260,322 S400,330 470,300 S600,250 680,246 S820,210 900,168 S1060,120 1200,64 L1200,400 L0,400 Z" fill="#B8F36B" opacity=".08"/><path d="M0,360 C120,352 180,330 260,322 S400,330 470,300 S600,250 680,246 S820,210 900,168 S1060,120 1200,64" fill="none" stroke="#B8F36B" stroke-width="5"/></svg>
<div class="in"><div class="b">Transform with <b>Pratik</b></div><h1>Fitness that fits<br>a full&#8209;time job.</h1><p>Online coaching for busy professionals.</p></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'assets', 'og-default.png') });
await browser.close();
