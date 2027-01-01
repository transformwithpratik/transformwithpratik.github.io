// The installed app: service worker, "install" buttons, and small touches that only apply on a phone.
import { $, $$, html, raw, setHTML } from './util.js';

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Links opened inside Instagram, Facebook and similar apps use their own browser, which cannot install anything.
export const inAppBrowser = () => /Instagram|FBAN|FBAV|Line\/|Snapchat|LinkedInApp/i.test(navigator.userAgent);

let prompt = null;
const listeners = new Set();
const tell = () => listeners.forEach((f) => f());
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; tell(); });
addEventListener('appinstalled', () => { prompt = null; tell(); });

export async function install() {
  if (!prompt) return false;
  const p = prompt; prompt = null; p.prompt();
  const { outcome } = await p.userChoice; tell(); return outcome === 'accepted';
}

export const shareIcon = raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5v11h14V10h-2"/></svg>');
export const addIcon = raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>');

// Draws the right install help for this phone into el, and keeps it current.
export function installHelp(el) {
  const draw = () => {
    if (isStandalone()) { setHTML(el, html`<p>You are using the app. Nothing else to do.</p>`); return; }
    if (prompt) { setHTML(el, html`<button class="btn btn-primary btn-lg" type="button" data-install>Install the app</button><p class="small muted" style="margin-top:10px">Takes a few seconds. No Play Store needed.</p>`); $('[data-install]', el).addEventListener('click', install); return; }
    if (inAppBrowser()) { setHTML(el, html`<ol class="steps-big"><li><span>Tap the <b>three dots</b> at the top right</span></li><li><span>Choose <b>Open in ${isIOS() ? 'Safari' : 'Chrome'}</b></span></li><li><span>Come back to this page there and follow the steps</span></li></ol>`); return; }
    if (isIOS()) { setHTML(el, html`<ol class="steps-big"><li><span>Tap the <b>three dots</b> next to the address bar, then ${shareIcon} <b>Share</b>. On older iPhones the Share button is in the bar at the bottom</span></li><li><span>Scroll down and tap ${addIcon} <b>Add to Home Screen</b></span></li><li><span>Leave <b>Open as Web App</b> on and tap <b>Add</b></span></li></ol>`); return; }
    if (/Android/.test(navigator.userAgent)) { setHTML(el, html`<ol class="steps-big"><li><span>Tap the <b>three dots</b> in Chrome</span></li><li><span>Tap <b>Add to Home screen</b> or <b>Install app</b></span></li><li><span>Tap <b>Install</b></span></li></ol>`); return; }
    setHTML(el, html`<p>Open <b>${location.host}/app</b> on your phone to install it there. On a computer, use the install button in Chrome or Edge’s address bar.</p>`);
  };
  listeners.add(draw); draw();
}

function offlineBar() {
  const show = () => { let bar = $('.offline-bar'); if (navigator.onLine) { bar?.remove(); return; } if (!bar) { bar = document.createElement('div'); bar.className = 'offline-bar'; bar.setAttribute('role', 'status'); bar.textContent = 'You are offline. Exercises and food tips still work.'; document.body.appendChild(bar); setTimeout(() => bar.remove(), 6000); } };
  addEventListener('online', show); addEventListener('offline', show); if (!navigator.onLine) show();
}

let started = false;
export function initApp() {
  if (started) return; started = true;
  if (isStandalone()) {
    document.documentElement.classList.add('standalone');
    $$('.app-tabs a[href="/"], .site-header a.brand').forEach((a) => { a.href = '/app/'; });
  }
  offlineBar();
  // http://localhost is for testing; the plain test server on 127.0.0.1 runs without it.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => { /* the site works without it */ });
}
