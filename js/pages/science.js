import { $, $$ } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { initPlayers } from '../lib/videos.js';

initSite();
initPlayers();
const rows = $$('[data-topic]');
$$('[data-filter-topic]').forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.filterTopic;
  $$('[data-filter-topic]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  rows.forEach((r) => { r.hidden = !!t && r.dataset.topic !== t; });
  $('[data-count]').textContent = `${rows.filter((r) => !r.hidden).length} findings`;
}));
