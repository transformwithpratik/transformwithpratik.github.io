// Shared behaviour for public pages: header, mobile menu, current-page link,
// contact links from settings, and a "My portal" link when signed in.
import { onBack } from './back.js';
import { $, $$, safeUrl, waLink } from './util.js';
import { getSettings } from './settings.js';
import { drawWhenSeen } from './motion.js';
import { initApp } from './app.js';
import { AUTH_STORAGE_KEY } from '../config.js';

function initHeader() {
  const header = $('[data-header]');
  if (!header) return;
  if (document.body.dataset.headerTheme === 'dark') header.classList.add('on-dark');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menu = $('[data-menu]');
  const openBtn = $('[data-menu-open]');
  const closeBtn = $('[data-menu-close]');
  // preventScroll: without it the page behind jumps a little every time the menu opens or closes.
  let done = () => {};
  const shut = () => { menu.hidden = true; openBtn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  const open = () => { menu.hidden = false; openBtn.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; closeBtn.focus({ preventScroll: true }); done = onBack(shut); };
  const close = () => { shut(); done(); openBtn.focus({ preventScroll: true }); };
  openBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  menu?.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  // A link in the menu first takes the menu out of the history, so Back from the next page comes straight here.
  $$('a', menu).forEach((a) => a.addEventListener('click', (e) => { shut(); if (e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank') { done(); return; } e.preventDefault(); done(() => { location.href = a.href; }); }));

  const path = location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1');
  $$('.nav-list a, .mobile-nav ul a').forEach((a) => {
    const href = a.getAttribute('href');
    if (href === path || (href !== '/' && path.startsWith(`${href}/`))) a.setAttribute('aria-current', 'page');
  });

  let signedIn = false;
  try { signedIn = !!JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')?.access_token; } catch { /* ignore */ }
  if (signedIn) { $$('[data-portal-link]').forEach((a) => { a.textContent = 'My portal'; a.href = '/portal/'; }); const t = $('[data-tab-portal]'); if (t) { t.href = '/portal/'; $('span', t).textContent = 'My plan'; } }
  $$('[data-tab]').forEach((a) => { if (new RegExp(a.dataset.tab).test(location.pathname)) a.setAttribute('aria-current', 'page'); });
}

// Instagram opens a chat for https://ig.me/m/<handle>.
export function dmLink(contact = {}) {
  const handle = String(contact.instagram_handle || '').replace(/^@/, '');
  return /^[\w.]{1,30}$/.test(handle) ? `https://ig.me/m/${handle}` : '';
}

async function initContact() {
  const s = await getSettings();
  const c = s.contact || {};
  const links = {
    instagram: safeUrl(c.instagram),
    dm: dmLink(c),
    youtube: safeUrl(c.youtube),
    whatsapp: waLink(c.whatsapp, 'Hi Pratik, I found you through your website.'),
    email: c.email ? `mailto:${c.email}` : '',
  };
  $$('[data-contact]').forEach((a) => {
    const href = links[a.dataset.contact];
    if (href) { a.href = href; a.hidden = false; if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } }
    else a.hidden = true;
  });
  $$('[data-subscribe]').forEach((a) => { if (links.youtube) a.href = `${links.youtube}${links.youtube.includes('?') ? '&' : '?'}sub_confirmation=1`; });
  $$('[data-contact-text="email"]').forEach((el) => { el.textContent = c.email || ''; });
  $$('[data-contact-text="instagram_handle"]').forEach((el) => { el.textContent = c.instagram_handle || ''; });
  $$('[data-contact-text="response_time"]').forEach((el) => { el.textContent = c.response_time || ''; });
  return s;
}

export function initSite() {
  initApp();
  initHeader();
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  drawWhenSeen();
  return initContact();
}
