import { $, $$, html, setHTML } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { select, rpc } from '../lib/rest.js';
import { transformationCard, reviewCard } from '../lib/render.js';
import { initCompare } from '../lib/motion.js';

initSite();
const list = $('[data-list]');
let items = [];
let cat = new URLSearchParams(location.search).get('goal') || '';

function render() {
  const shown = cat ? items.filter((t) => t.goal_category === cat) : items;
  $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
  $('[data-filter]').hidden = !items.length;
  if (!items.length) {
    setHTML(list, html`<div class="empty" style="grid-column:1/-1"><h3>The first client stories are being collected</h3><p>A story goes up only after the client agrees to share their photos and numbers. Coached with me already? <a href="/review">Share yours</a>. New here? Start with the <a href="/calculator">calorie calculator</a> or the <a href="/science">research I coach by</a>.</p></div>`);
    return;
  }
  setHTML(list, shown.length ? shown.map(transformationCard) : html`<div class="empty" style="grid-column:1/-1"><h3>No stories in this category yet</h3><p>Try another filter.</p></div>`);
  initCompare(list);
}

$$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
  cat = b.dataset.cat;
  const u = new URL(location.href);
  if (cat) u.searchParams.set('goal', cat); else u.searchParams.delete('goal');
  history.replaceState(null, '', u);
  render();
}));

rpc('get_public_reviews', { p_limit: 50 }).then((rows) => {
  if (!rows?.length) return;
  setHTML($('[data-reviews-list]'), rows.map(reviewCard));
  $('[data-reviews]').hidden = false;
}).catch(() => { /* reviews are optional on this page */ });

try {
  items = await select('transformations', 'select=slug,client_display_name,goal_category,duration_weeks,start_weight_kg,end_weight_kg,headline,before_image_url,after_image_url&status=eq.published&order=sort_order.asc,published_at.desc');
} catch (err) {
  items = null;
  setHTML(list, html`<div class="notice danger" style="grid-column:1/-1">Could not load transformations. ${err.message}</div>`);
}
if (Array.isArray(items)) render();
