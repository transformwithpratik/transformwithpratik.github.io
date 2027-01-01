// The tappable body on /workouts: a front and a back figure built from simple shapes.
// Each muscle carries data-m with a key from js/content/muscles.js. Left shapes are mirrored to the right.
const both = (m, left) => `<g data-m="${m}">${left}<g transform="translate(200 0) scale(-1 1)">${left}</g></g>`;
const one = (m, shape) => `<g data-m="${m}">${shape}</g>`;
const skin = `<g class="bm-skin">
  <ellipse cx="100" cy="31" rx="17" ry="21"/>
  <path d="M90 46h20v16c10 7 26 9 36 16 8 6 9 18 5 34l-9 48-4 42c1 10 4 18 4 28l-84 0c0-10 3-18 4-28l-4-42-9-48c-4-16-3-28 5-34 10-7 26-9 36-16z"/>
  <path class="bm-limb" d="M58 92 47 142 35 192M142 92l11 50 12 50" stroke-width="23"/>
  <path class="bm-limb" d="M35 192l-4 22M165 192l4 22" stroke-width="13"/>
  <path class="bm-limb" d="M80 222l1 74M120 222l-1 74" stroke-width="39"/>
  <path class="bm-limb" d="M81 300l-1 72M119 300l1 72" stroke-width="25"/>
  <path class="bm-limb" d="M79 378l-7 8M121 378l7 8" stroke-width="14"/>
</g>`;
const front = skin
  + both('traps', '<path d="M91 58c-6 7-18 11-29 14 10 3 22 4 30 3z"/>')
  + both('shoulders', '<path d="M62 76c-12 2-19 12-18 26 1 6 4 10 7 11 6-8 10-20 15-34z"/>')
  + both('chest', '<path d="M98 80c-11-4-23-4-30 0-5 9-8 18-7 27 8 11 27 13 37 6z"/>')
  + both('biceps', '<path d="M50 117c-6 5-9 15-9 27 1 7 5 9 9 6 6-6 9-17 8-28-1-5-4-7-8-5z"/>')
  + both('forearms', '<path d="M41 155c-6 6-11 20-12 36 1 5 6 6 9 2 7-10 11-23 11-33-1-6-4-8-8-5z"/>')
  + one('core', '<path d="M86 120h13v19H84zM101 120h13l2 19h-15zM84 142h15v19H84zM101 142h15l0 19h-15zM85 164h14v36c-7-3-13-16-14-36zM101 164h14c-1 20-7 33-14 36z"/><path d="M66 117c5 4 10 6 16 6l-2 40-9 22c-2-18-5-44-5-68zM134 117c-5 4-10 6-16 6l2 40 9 22c2-18 5-44 5-68z" opacity=".8"/>')
  + both('quads', '<path d="M66 214c-5 20-5 46 2 72 3 8 10 9 13 3 2 7 9 8 12 1 5-18 6-38 4-56-9-2-22-9-31-20z"/>')
  + both('calves', '<path d="M73 312c-4 12-4 28 1 44 2 4 5 4 6 0 1-15 1-31-1-44-1-5-4-5-6 0zM84 312c4 12 5 28 2 42-1 3-3 3-4 0 0-15 0-30 1-42 0-4 1-4 1 0z"/>');
const back = skin
  + one('traps', '<path d="M92 54h16c5 9 16 14 30 18-10 5-18 10-23 18-4 9-10 20-15 32-5-12-11-23-15-32-5-8-13-13-23-18 14-4 25-9 30-18z"/>')
  + both('shoulders', '<path d="M60 75c-11 3-17 13-16 27 1 6 4 10 7 11 7-5 14-15 20-27-3-5-7-9-11-11z"/>')
  + both('back', '<path d="M78 92c-7 9-14 17-15 24 0 20 4 37 9 50 8-2 17-10 25-22l1-16c-7-9-14-23-20-36z"/>')
  + both('triceps', '<path d="M51 116c-7 5-10 15-10 27 1 8 5 9 9 5 6-6 9-16 9-27-1-6-4-8-8-5z"/>')
  + both('forearms', '<path d="M41 155c-6 6-11 20-12 36 1 5 6 6 9 2 7-10 11-23 11-33-1-6-4-8-8-5z"/>')
  + one('lowerback', '<path d="M98 150c-6 8-14 16-23 20l-2 18c8 1 17 5 25 13zM102 150c6 8 14 16 23 20l2 18c-8 1-17 5-25 13z"/>')
  + both('glutes', '<path d="M69 193c-7 11-9 26-4 38 9 7 25 7 33-3V207c-7-9-18-15-29-14z"/>')
  + both('hamstrings', '<path d="M64 241c-2 17-1 35 6 52 3 5 8 5 10 0 3 5 8 5 11-1 5-16 6-34 5-48-9 6-22 5-32-3z"/>')
  + both('calves', '<path d="M71 306c-5 12-4 26 3 38 2 3 5 2 6-2 1 4 4 5 6 1 6-11 6-25 2-37-5-5-13-5-17 0z"/>');
export const bodyMap = `<svg viewBox="0 0 430 400" class="bm" focusable="false"><g>${front}</g><g transform="translate(230 0)">${back}</g></svg>`;
