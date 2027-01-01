// Back (the button or the edge swipe) closes what is open on top: a video, a form or a menu. It does not leave the page.
//   const done = onBack(close);   call done() when it was closed any other way
// close may return false (or a promise of false) when it stays open, for example after "Keep editing".
const layers = []; let skip = 0;
let after = null;
// The page stays where it is: without "manual" some browsers jump to an older scroll position on the way back.
const push = () => { history.scrollRestoration = 'manual'; history.pushState({ ...(history.state || {}), layer: layers.length }, ''); };
const settled = () => { if (!layers.length) setTimeout(() => { if (!layers.length) history.scrollRestoration = 'auto'; }, 50); };
addEventListener('popstate', async () => {
  if (skip) { skip -= 1; settled(); const f = after; after = null; f?.(); return; }
  const top = layers.pop(); if (!top) return;
  if ((await top.close()) === false) { layers.push(top); push(); } else settled();
});
export function onBack(close) {
  const layer = { close }; layers.push(layer); push();
  // then: what to do once the extra step is gone from the history, for example open a link.
  return (then) => { const i = layers.indexOf(layer); if (i < 0) { then?.(); return; } layers.splice(i, 1); skip += 1; after = then || null; history.back(); };
}
