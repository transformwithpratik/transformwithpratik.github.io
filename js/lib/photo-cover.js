// Photo picker that resizes in the browser, strips location data (by redrawing the picture)
// and lets the person cover faces before anything leaves their device.
import { $, html, setHTML, confirmDialog } from './util.js';

const MAX_SIDE = 1400;
const TYPES = 'image/jpeg,image/png,image/webp';

async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new Error('This photo could not be opened. Choose a JPG or PNG.');
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

export function photoPicker(root, { label, name }) {
  let canvas = null; let clean = null; let covers = [];

  function empty(message = '') {
    canvas = null; clean = null; covers = [];
    setHTML(root, html`<label class="photo-empty"><input type="file" accept="${TYPES}" aria-label="Choose your ${label.toLowerCase()} photo"><b>${label}</b><span>Choose a photo</span></label><p class="field-error" role="alert">${message}</p>`);
    $('input', root).addEventListener('change', (e) => { const f = e.target.files[0]; if (f) load(f); });
  }

  async function load(file) {
    try {
      const img = await decode(file);
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      clean = document.createElement('canvas');
      clean.width = Math.round(img.naturalWidth * k); clean.height = Math.round(img.naturalHeight * k);
      clean.getContext('2d').drawImage(img, 0, 0, clean.width, clean.height);
      covers = [];
      setHTML(root, html`<div class="photo-stage"><canvas role="img" aria-label="Your ${label.toLowerCase()} photo. Tap to cover a face."></canvas><span class="compare-tag l">${label}</span></div>
        <div class="photo-tools"><button class="btn btn-quiet btn-sm" type="button" data-cover>Cover face</button><button class="btn btn-quiet btn-sm" type="button" data-undo hidden>Undo</button><button class="btn btn-quiet btn-sm" type="button" data-remove>Remove</button></div>`);
      canvas = $('canvas', root);
      canvas.width = clean.width; canvas.height = clean.height;
      canvas.addEventListener('click', (e) => { const b = canvas.getBoundingClientRect(); add((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); });
      $('[data-cover]', root).addEventListener('click', () => add(0.5, 0.14 + 0.16 * (covers.length % 3)));
      $('[data-undo]', root).addEventListener('click', () => { covers.pop(); draw(); });
      $('[data-remove]', root).addEventListener('click', async () => { if (!(await confirmDialog({ title: 'Remove this photo?', body: 'You can add it again from your phone.', confirm: 'Remove', cancel: 'Keep it' }))) return; empty(); $('input', root).focus(); });
      draw();
    } catch (err) { empty(err.message); }
  }

  function add(x, y) { covers.push([x, y]); draw(); }

  // Each cover is a coarse mosaic, then a solid tint, so the face cannot be recovered.
  function draw() {
    const { width: w, height: h } = canvas;
    const c = canvas.getContext('2d');
    c.drawImage(clean, 0, 0);
    const r = Math.round(Math.min(w, h) * 0.15);
    for (const [x, y] of covers) {
      const cx = x * w; const cy = y * h;
      const tiny = document.createElement('canvas'); tiny.width = 4; tiny.height = 4;
      tiny.getContext('2d').drawImage(clean, cx - r, cy - r, r * 2, r * 2, 0, 0, 4, 4);
      c.save();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
      c.imageSmoothingEnabled = false;
      c.drawImage(tiny, 0, 0, 4, 4, cx - r, cy - r, r * 2, r * 2);
      c.fillStyle = 'rgba(10,10,10,.6)'; c.fillRect(cx - r, cy - r, r * 2, r * 2);
      c.restore();
    }
    $('[data-undo]', root).hidden = !covers.length;
  }

  empty();
  return {
    name,
    has: () => !!canvas,
    blob: () => new Promise((resolve, reject) => { canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo.'))), 'image/jpeg', 0.84); }),
  };
}
