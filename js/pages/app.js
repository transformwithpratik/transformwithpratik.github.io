import { $ } from '../lib/util.js';
import { initSite } from '../lib/site.js';
import { installHelp, isStandalone } from '../lib/app.js';
import { AUTH_STORAGE_KEY } from '../config.js';

let signedIn = false;
try { signedIn = !!JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')?.access_token; } catch { /* ignore */ }
// Opening the app as a client goes straight to the dashboard. The Home tab still shows this page.
if (isStandalone() && signedIn && new URLSearchParams(location.search).has('open')) location.replace('/portal/');
else {
  initSite();
  installHelp($('[data-install-help]'));
  if (signedIn) { const t = $('[data-tile-portal]'); t.href = '/portal/'; $('b', t).textContent = 'My plan'; }
}
