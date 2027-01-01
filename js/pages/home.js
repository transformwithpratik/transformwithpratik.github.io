import { $, $$, html, setHTML } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { select, rpc } from '../lib/rest.js';
import { transformationCard, reviewCard, planCards, faqList, coachStory, coachPhoto } from '../lib/render.js';
import { initThali } from '../lib/thali.js';
import { initCompare, drawWhenSeen } from '../lib/motion.js';
import { latestVideos, videoCard, fixThumbs, initPlayers } from '../lib/videos.js';
import { FACTS, factIndexForDay } from '../content/facts.js';
import { factSlide } from '../lib/facts.js';

initThali();
initPlayers();

// Today's fact, with arrows to browse the rest.
const slot = $('[data-fact]');
let at = factIndexForDay();
function showFact(i, moved = false) {
  at = (i + FACTS.length) % FACTS.length;
  setHTML(slot, factSlide(FACTS[at]));
  $('[data-fact-pos]').textContent = moved ? `Fact ${at + 1} of ${FACTS.length}` : 'Today';
  drawWhenSeen(slot);
}
showFact(at);
$('[data-fact-prev]').addEventListener('click', () => showFact(at - 1, true));
$('[data-fact-next]').addEventListener('click', () => showFact(at + 1, true));

const settings = await initSite();
const coach = settings.coach || {};

setHTML($('[data-coach-name]'), html`${coach.name || 'Pratik Jain'}`);
setHTML($('[data-coach-title]'), html`${coach.title || ''}`);
setHTML($('[data-coach-story]'), coach.story?.length ? coachStory(coach) : html`<p>Coaching built for busy professionals who want sustainable, measurable progress.</p>`);
setHTML($('[data-coach-credentials]'), (coach.credentials || []).map((c) => html`<span class="tag tag-dark">${c}</span>`));
const photo = coachPhoto(coach);
if (photo) {
  const fig = $('[data-coach-photo]');
  setHTML(fig, photo);
  fig.hidden = false;
  $('[data-coach-wrap]').classList.add('split');
}
setHTML($('[data-plans]'), planCards(settings.plans));
setHTML($('[data-faq]'), faqList(settings.faq));
if (settings.booking?.mode === 'paid') $$('[data-free-call]').forEach((x) => { x.hidden = true; });
// Links such as /#faq: plans, results and reviews load above it, so go there again once they are in.
const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
let left = false; if (target) for (const ev of ['touchstart', 'wheel', 'keydown', 'mousedown']) addEventListener(ev, () => { left = true; }, { once: true, passive: true });
const toTarget = () => { if (target && !left) target.scrollIntoView({ behavior: 'instant', block: 'start' }); };
toTarget();

setHTML($('[data-videos]'), latestVideos(settings, 3).map(videoCard));
fixThumbs($('[data-videos]'));

const [tfs, reviews] = await Promise.allSettled([
  select('transformations', 'select=slug,client_display_name,goal_category,duration_weeks,start_weight_kg,end_weight_kg,headline,before_image_url,after_image_url&status=eq.published&order=sort_order.asc,published_at.desc&limit=3'),
  rpc('get_public_reviews', { p_limit: 3 }),
]);
if (tfs.status === 'fulfilled' && tfs.value?.length) {
  setHTML($('[data-results-list]'), tfs.value.map(transformationCard));
  $('[data-results]').hidden = false;
  initCompare($('[data-results-list]'));
}
if (reviews.status === 'fulfilled' && reviews.value?.length) {
  setHTML($('[data-reviews-list]'), reviews.value.map(reviewCard));
  $('[data-reviews]').hidden = false;
}
toTarget();
