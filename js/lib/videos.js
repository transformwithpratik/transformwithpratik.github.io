// Latest YouTube videos. The list lives in site settings and is updated by YouTube itself:
// see supabase/functions/youtube-push. Videos load from YouTube only after someone taps play.
import { $, $$, html, raw, setHTML, fmtDate, toast } from './util.js';
import { icon } from './icons.js';
import { onBack } from './back.js';
import { FALLBACK_VIDEOS } from '../content/videos.js';

const ID = /^[\w-]{11}$/;

export function latestVideos(settings, n = 3) {
  const saved = (settings.youtube_videos?.items || []).filter((v) => ID.test(v.id) && v.title);
  const list = saved.length ? saved : FALLBACK_VIDEOS;
  return [...list].sort((a, b) => String(b.published).localeCompare(String(a.published))).slice(0, n);
}

export const videoCard = (v) => html`<button class="vid" type="button" data-play="${v.id}" data-title="${v.title}">
  <span class="vid-pic"><img src="https://i.ytimg.com/vi/${v.id}/oardefault.jpg" alt="" loading="lazy" width="270" height="480" data-thumb="${v.id}"><span class="vid-play">${raw(icon('play'))}</span></span>
  <span class="vid-title">${v.title.split(' | ')[0]}</span>
  <span class="vid-date">${fmtDate(v.published, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
</button>`;

// Normal (wide) videos have no tall thumbnail: YouTube answers with a tiny grey placeholder.
export function fixThumbs(root = document) {
  $$('img[data-thumb]', root).forEach((img) => {
    const wide = () => {
      if (img.dataset.wide) return;
      img.dataset.wide = '1';
      img.closest('.vid')?.classList.add('vid-wide');
      img.src = `https://i.ytimg.com/vi/${img.dataset.thumb}/hqdefault.jpg`;
    };
    const check = () => { if (img.naturalWidth && img.naturalWidth <= 120) wide(); };
    img.addEventListener('error', wide);
    img.addEventListener('load', check);
    if (img.complete) { if (img.naturalWidth) check(); else if (img.currentSrc) wide(); }
  });
}

function openPlayer(btn) {
  const id = btn.dataset.play;
  if (!ID.test(id)) return;
  if (!navigator.onLine) { toast('Videos need internet. The written steps work without it.'); return; }
  const tall = !btn.classList.contains('vid-wide');
  const title = btn.dataset.title || 'Video';
  const d = document.createElement('dialog');
  d.className = `player ${tall ? 'tall' : ''}`;
  setHTML(d, html`<div class="player-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0" title="${title}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
    <div class="player-bar"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open on YouTube</a><button class="btn btn-sm btn-ghost" type="button" data-close autofocus>Close</button></div>`);
  document.body.appendChild(d);
  const close = () => { d.close(); d.remove(); btn.focus({ preventScroll: true }); };
  const done = onBack(close); const shut = () => { close(); done(); };
  $('[data-close]', d).addEventListener('click', shut);
  d.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
  d.addEventListener('click', (e) => { if (e.target === d) shut(); });
  d.showModal();
}

export function initPlayers() {
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-play]'); if (b) openPlayer(b); });
}
