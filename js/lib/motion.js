// Motion that carries information: charts draw when you reach them, coaching steps light up in
// order, and the phone action bar appears once the first button has scrolled away.
// Everything is visible without this file, and it stays still for people who prefer less motion.
import { $, $$, html, raw, setHTML } from './util.js';
import { icon } from './icons.js';

export function drawWhenSeen(root = document) {
  const els = $$('[data-viz]:not(.seen), .steps:not(.plain) > li:not(.lit)', root);
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('seen', 'lit')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add(e.target.matches('li') ? 'lit' : 'seen');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -22% 0px', threshold: 0.2 });
  els.forEach((el) => io.observe(el));
}

// Counts from the number shown to the new one.
export function tween(from, to, ms, draw) {
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(to); return () => {}; }
  let id; const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms); draw(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step);
  return () => cancelAnimationFrame(id);
}

// Before and after: drag anywhere on the photos, or use the arrow keys.
export function initCompare(root = document) {
  $$('[data-compare]:not([data-ready])', root).forEach((el) => {
    el.dataset.ready = '1';
    const input = $('input', el);
    const set = () => el.style.setProperty('--pos', `${input.value}%`);
    input.addEventListener('input', set);
    set();
  });
}

const NO_BAR = /^\/(book|review|contact|privacy|portal|admin|calculator)(\/|$)/;
export function initActionBar({ dmUrl }) {
  if (NO_BAR.test(location.pathname) || !('IntersectionObserver' in window)) return;
  const first = $('main .btn[href^="/book"], main h1');
  if (!first) return;
  const bar = document.createElement('div');
  bar.className = 'action-bar no-print';
  setHTML(bar, html`<a class="btn btn-primary" href="/book">Start your transformation</a>${dmUrl ? html`<a class="btn action-dm" href="${dmUrl}" target="_blank" rel="noopener">${raw(icon('instagram'))}<span>DM me</span></a>` : ''}`);
  bar.inert = true;
  document.body.appendChild(bar);
  const state = { past: false, end: false };
  const sync = () => { const on = state.past && !state.end; bar.classList.toggle('on', on); bar.inert = !on; };
  new IntersectionObserver(([e]) => { state.past = !e.isIntersecting && e.boundingClientRect.top < 0; sync(); }).observe(first);
  const seen = new Set();
  const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); state.end = seen.size > 0; sync(); });
  $$('.cta-band, .site-footer').forEach((el) => io.observe(el));
}
