// Back (the button or the edge swipe) closes what is open on top: a video, a form or a menu. It does not leave the page.
//   const done = onBack(close);   call done() when it was closed any other way
// close may return false (or a promise of false) when it stays open, for example after "Keep editing".
const layers = []; let skip = 0;
const push = () => history.pushState({ ...(history.state || {}), layer: layers.length }, '');
addEventListener('popstate', async () => {
  if (skip) { skip -= 1; return; }
  const top = layers.pop(); if (!top) return;
  if ((await top.close()) === false) { layers.push(top); push(); }
});
export function onBack(close) {
  const layer = { close }; layers.push(layer); push();
  return () => { const i = layers.indexOf(layer); if (i < 0) return; layers.splice(i, 1); skip += 1; history.back(); };
}
