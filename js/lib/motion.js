// Motion that carries information: charts draw when you reach them, coaching steps light up in
// order.
// Everything is visible without this file, and it stays still for people who prefer less motion.
import { $, $$ } from './util.js';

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
