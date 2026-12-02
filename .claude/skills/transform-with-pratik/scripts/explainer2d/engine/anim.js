// Transform with Pratik — animated explainer engine (Video 01: push-ups)
// render(t) draws the frame at time t (seconds). Everything is deterministic.

const W = 1080, H = 1920, FLOOR = 1330, TOTAL = 44.0;
const FONT = "'Inter Display','Inter',sans-serif";
const C = {
  wall: '#F5F0E9', dot: '#E7DED2', floor: '#EADFCF', floorTop: '#D8C8B3',
  ink: '#15181D', muted: '#8B9099', grey: '#B3B8BF', light: '#D6DBE2',
  orange: '#FF6B1A', orangeD: '#D9530B', orangeL: '#FFE2D0',
  green: '#17A46B', greenL: '#D8F2E5', blue: '#2F6FED', blueL: '#DDE7FD',
  red: '#E5484D', redL: '#FFDCDD', yellow: '#F8C83D',
  skin: '#C88A5C', skinD: '#A86E44', hair: '#22170F',
  shorts: '#29323F', shortsD: '#1B222C',
  panel: '#14181D', lcdOn: '#5CF29E', lcdOff: '#1A2C21', lcdBg: '#0B1510',
  track: '#EFE8DF', mat: '#3E5C8A', matTop: '#5277AE', wood: '#C99460', woodD: '#A8774A',
};

// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const easeOut = u => 1 - Math.pow(1 - u, 3);
const backOut = u => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const prog = (t, a, b) => clamp((t - a) / (b - a));
const P = (x, y) => ({ x, y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (v, s) => ({ x: v.x * s, y: v.y * s });
const lerpP = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });
const dirv = deg => { const a = deg * Math.PI / 180; return { x: Math.cos(a), y: Math.sin(a) }; };
const f1 = v => (+v).toFixed(1);

// ---------- timing (from the voiceover) ----------
const LINES = [
  { s: 0.000000, d: 4.754286, chunks: ['If you weigh', '*70 *kilos,', 'every push-up', 'is a *45-kilo lift.'] },
  { s: 4.754286, d: 4.754286, chunks: ['On a *force *plate,', 'a normal push-up', 'is about *64%', 'of your body weight.'] },
  { s: 9.508571, d: 3.004082, chunks: ['Knees down?', 'About *49%.'] },
  { s: 12.512653, d: 3.631020, chunks: ['Feet on a', 'one-foot box?', 'About *70%.'] },
  { s: 16.143673, d: 2.768980, chunks: ['But can it', 'build muscle', 'like *bench *press?'] },
  { s: 18.912653, d: 6.608980, chunks: ['In one study,', '*18 young men', 'did either push-ups', 'or light bench press,', 'twice a week', 'for *8 *weeks.'] },
  { s: 25.521633, d: 2.586122, chunks: ['Chest and triceps', 'grew about the *same.'] },
  { s: 28.107755, d: 5.799184, chunks: ['Add a resistance *band,', 'and trained lifters', 'made *similar', 'strength gains', 'to bench press', 'in *5 *weeks.'] },
  { s: 33.906939, d: 3.317551, chunks: ['So pick', 'the version', 'where the last', 'few reps', 'are a *fight.'] },
  { s: 37.224490, d: 2.925714, chunks: ['Too easy?', '*Feet *up,', 'or add a *band.'] },
  { s: 40.150204, d: 2.925714, chunks: ['*Save this.', "What's your *max", 'in one set?'] },
];
const SPECIAL = { '70': 3, '45-kilo': 5, '64%': 5, '49%': 5, '70%': 4, '18': 2, '8': 1, '5': 1, 'one-foot': 2, "what's": 1,
  'push-up': 2, 'push-ups': 2, 'triceps': 2, 'resistance': 3, 'version': 2, 'similar': 3, 'either': 2, 'every': 3,
  'muscle': 2, 'weigh': 1, 'kilos': 2, 'force': 1, 'plate': 1, 'normal': 2, 'about': 2, 'body': 2, 'weight': 1,
  'knees': 1, 'easy': 2, 'lifters': 2, 'trained': 1, 'strength': 1, 'gains': 1, 'twice': 1, 'young': 1, 'study': 2,
  'grew': 1, 'same': 1, 'pick': 1, 'where': 1, 'fight': 1, 'save': 1, 'bench': 1, 'press': 1, 'light': 1, 'build': 1,
  'feet': 1, 'box': 1, 'made': 1, 'reps': 1, 'week': 1, 'weeks': 1, 'lift': 1, 'chest': 1 };
function syl(raw) {
  const w = raw.toLowerCase().replace(/[^a-z0-9%'\-]/g, '');
  if (SPECIAL[w] != null) return SPECIAL[w];
  const s = w.replace(/[^a-z]/g, ''); if (!s) return 1;
  const m = s.match(/[aeiouy]+/g); let n = m ? m.length : 1;
  if (s.length > 2 && s.endsWith('e') && !s.endsWith('le') && n > 1) n--;
  return Math.max(1, n);
}
const CHUNKS = [];
for (const L of LINES) {
  L.words = []; L.chunkObjs = [];
  for (const c of L.chunks) {
    const co = { words: [] };
    for (const tk of c.split(' ')) {
      const key = tk.startsWith('*'); const raw = key ? tk.slice(1) : tk;
      const w = { raw, key }; L.words.push(w); co.words.push(w);
    }
    L.chunkObjs.push(co);
  }
  const lead = 0.12, tail = 0.34, span = L.d - lead - tail;
  let units = 0;
  L.words.forEach((w, i) => {
    w.u = syl(w.raw) + 0.35; units += w.u;
    w.pause = i === L.words.length - 1 ? 0 : (/,$/.test(w.raw) ? 0.16 : (/[.?]$/.test(w.raw) ? 0.22 : 0));
  });
  const pauseTot = L.words.reduce((a, w) => a + w.pause, 0);
  const per = (span - pauseTot) / units;
  let tt = L.s + lead;
  for (const w of L.words) { w.t0 = tt; tt += w.u * per; w.t1 = tt; tt += w.pause; }
  for (const co of L.chunkObjs) { co.t0 = co.words[0].t0; CHUNKS.push(co); }
}
// exact word starts from the transcript of the real voiceover (same order), clamped into each line
if (window.REAL_STARTS) {
  let k = 0;
  const all = []; LINES.forEach(L => L.words.forEach(w => all.push([L, w])));
  if (all.length === window.REAL_STARTS.length) {
    all.forEach(([L, w]) => { w.t0 = Math.max(window.REAL_STARTS[k++], L.s + 0.05); });
    for (const L of LINES) for (const co of L.chunkObjs) co.t0 = co.words[0].t0;
  }
}
for (let i = 0; i < CHUNKS.length; i++) CHUNKS[i].t1 = i + 1 < CHUNKS.length ? CHUNKS[i + 1].t0 : TOTAL + 1;
const wt = (li, wi) => LINES[li].words[wi].t0;

// ---------- svg helpers ----------
const line = (a, b, w, col, extra = '') => `<line x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const circ = (x, y, r, fill, extra = '') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" ${extra}/>`;
const rrect = (x, y, w, h, r, fill, extra = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${f1(r)}" fill="${fill}" ${extra}/>`;
const txt = (x, y, s, size, weight, fill, anchor = 'middle', extra = '') =>
  `<text x="${f1(x)}" y="${f1(y)}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${extra}>${s}</text>`;
const mctx = document.createElement('canvas').getContext('2d');
const MEAS = {};
function measure(s, size, weight, spacing = 0) {
  const k = s + '|' + size + '|' + weight + '|' + spacing;
  if (MEAS[k] == null) { mctx.font = `${weight} ${size}px 'Inter Display'`; MEAS[k] = mctx.measureText(s).width + spacing * s.length; }
  return MEAS[k];
}
function popScale(t, t0, dur = 0.32) { if (t < t0) return 0; return backOut(clamp((t - t0) / dur)); }
function fadeIn(t, t0, dur = 0.15) { return clamp((t - t0) / dur); }

// tag pill: centered at (cx, cy)
function tag(t, t0, cx, cy, label, color, size = 34, t1 = 1e9) {
  if (t < t0 || t > t1) return '';
  const sc = 0.55 + 0.45 * popScale(t, t0), op = fadeIn(t, t0, 0.1) * (1 - fadeIn(t, t1 - 0.15, 0.15));
  const tw = measure(label, size, 800, 1.5) + size * 1.4, th = size * 1.8;
  return `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})" opacity="${op.toFixed(3)}">` +
    rrect(-tw / 2, -th / 2, tw, th, th / 2, color) +
    txt(0, size * 0.36, label, size, 800, '#FFFFFF', 'middle', 'letter-spacing="1.5"') + '</g>';
}

// ---------- 7-segment display ----------
const SEGS = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', ' ': '' };
function digit7(ch, x0, y0, h, on, off) {
  const w = h * 0.52, th = h * 0.13, hw = th * 0.92;
  const S = {
    a: [P(x0 + th, y0 + th / 2), P(x0 + w - th, y0 + th / 2)],
    b: [P(x0 + w - th / 2, y0 + th), P(x0 + w - th / 2, y0 + h / 2 - th / 2)],
    c: [P(x0 + w - th / 2, y0 + h / 2 + th / 2), P(x0 + w - th / 2, y0 + h - th)],
    d: [P(x0 + th, y0 + h - th / 2), P(x0 + w - th, y0 + h - th / 2)],
    e: [P(x0 + th / 2, y0 + h / 2 + th / 2), P(x0 + th / 2, y0 + h - th)],
    f: [P(x0 + th / 2, y0 + th), P(x0 + th / 2, y0 + h / 2 - th / 2)],
    g: [P(x0 + th, y0 + h / 2), P(x0 + w - th, y0 + h / 2)],
  };
  const lit = SEGS[ch] || '';
  let s = '';
  for (const k of 'abcdefg') s += line(S[k][0], S[k][1], hw, lit.includes(k) ? on : off);
  return s;
}
function lcdNumber(v, xRight, y0, h) {
  // formats like " 44.8" with ghost 8s
  const str = v.toFixed(1); const [ip, dp] = str.split('.');
  const ints = ip.padStart(2, ' ');
  const w = h * 0.52, gap = h * 0.16, dotW = h * 0.22;
  let x = xRight - (3 * w + 2 * gap + dotW + gap);
  let s = `<g transform="skewX(-6)" >`;
  const chars = [ints[0], ints[1]];
  for (const ch of chars) { s += digit7(ch, x, y0, h, C.lcdOn, C.lcdOff); x += w + gap; }
  s += circ(x + dotW * 0.35, y0 + h - h * 0.07, h * 0.075, C.lcdOn); x += dotW;
  s += digit7(dp, x, y0, h, C.lcdOn, C.lcdOff);
  s += '</g>';
  return s;
}
function lcdPanel(x, y, w, h, value, caption) {
  let s = `<g filter="url(#shadow)">` + rrect(x, y, w, h, 30, C.panel) + `</g>`;
  s += rrect(x + 20, y + 20, w - 40, h - 74, 18, C.lcdBg);
  s += lcdNumber(value, x + w - 112, y + 40, h - 118);
  s += txt(x + w - 52, y + h - 74 - 18, 'kg', 40, 800, C.lcdOn, 'middle');
  s += txt(x + w / 2, y + h - 22, caption, 22, 800, '#7E8792', 'middle', 'letter-spacing="3"');
  return s;
}

// ---------- character rig ----------
const LEN = { shin: 150, thigh: 160, torso: 205, upper: 118, fore: 112, neck: 64 };
function ikElbow(S, Wp, l1, l2, sign) {
  const dx = Wp.x - S.x, dy = Wp.y - S.y;
  let d = Math.hypot(dx, dy); d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const a = Math.atan2(dy, dx);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const g = a + sign * A;
  return { x: S.x + l1 * Math.cos(g), y: S.y + l1 * Math.sin(g) };
}
function headFrom(shoulder, d, back, extraAng, faceSign = 1) {
  const headC = add(add(shoulder, mul(d, LEN.neck)), mul(back, 8));
  const ang = Math.atan2(d.y, d.x) * 180 / Math.PI;
  return { headC, headAng: ang + 90 * faceSign + extraAng };
}
// prone push-up poses. kind: 'toes' | 'knees'. pivot: toe point (toes) or knee point (knees)
function prone(kind, pivot, theta, wrist) {
  const d = { x: Math.cos(theta * Math.PI / 180), y: -Math.sin(theta * Math.PI / 180) };
  const back = { x: d.y, y: -d.x };
  let toe, ankle, knee;
  if (kind === 'knees') { knee = pivot; ankle = add(knee, mul(dirv(194), LEN.shin)); toe = add(ankle, mul(dirv(250), 50)); }
  else { toe = pivot; ankle = add(toe, P(-10, -50)); knee = add(ankle, mul(d, LEN.shin)); }
  const hip = add(knee, mul(d, LEN.thigh));
  const shoulder = add(hip, mul(d, LEN.torso));
  const elbow = ikElbow(shoulder, wrist, LEN.upper, LEN.fore, 1);
  const hd = headFrom(shoulder, d, back, -34);
  return { kind, toe, ankle, knee, hip, shoulder, elbow, wrist, d, back, ...hd, far: P(-12, -8) };
}
// solve theta so that shoulder height (y) is reached; for planning
function thetaFor(kind, pivot, shoulderY) {
  const len = kind === 'knees' ? LEN.thigh + LEN.torso : LEN.shin + LEN.thigh + LEN.torso;
  const base = kind === 'knees' ? pivot : add(pivot, P(-10, -50));
  return Math.asin(clamp((base.y - shoulderY) / len, -1, 1)) * 180 / Math.PI;
}
function pushupPose(kind, wristX, surfaceY, pivotY, p, opts = {}) {
  // p: 1 top, 0 bottom. wrist is fixed at (wristX, surfaceY - 14)
  const wrist = P(wristX, surfaceY - 14);
  const topY = wrist.y - (LEN.upper + LEN.fore - 6), botY = surfaceY - (opts.bottomGap || 66);
  // pivot x so that at top the shoulder is above the wrist
  const len = kind === 'knees' ? LEN.thigh + LEN.torso : LEN.shin + LEN.thigh + LEN.torso;
  const baseYOff = kind === 'knees' ? 0 : -50, baseXOff = kind === 'knees' ? 0 : -10;
  const baseY = pivotY + baseYOff;
  const thTop = Math.asin(clamp((baseY - topY) / len, -1, 1)) * 180 / Math.PI;
  const thBot = Math.asin(clamp((baseY - botY) / len, -1, 1)) * 180 / Math.PI;
  const baseX = wristX - len * Math.cos(thTop * Math.PI / 180);
  const pivot = P(baseX - baseXOff, pivotY);
  const theta = lerp(thBot, thTop, p);
  return prone(kind, pivot, theta, wrist);
}
function standing(footX, floorY, mode = 'down', wave = 0) {
  const ankle = P(footX, floorY - 36), heel = P(footX - 14, floorY - 16), toe = P(footX + 46, floorY - 16);
  const knee = P(footX + 3, ankle.y - LEN.shin), hip = P(footX - 2, knee.y - LEN.thigh), shoulder = P(footX + 6, hip.y - LEN.torso);
  let elbow, wrist;
  if (mode === 'wave') { elbow = add(shoulder, mul(dirv(-38), LEN.upper)); wrist = add(elbow, mul(dirv(-96 + wave), LEN.fore)); }
  else { elbow = add(shoulder, mul(dirv(97), LEN.upper)); wrist = add(elbow, mul(dirv(80), LEN.fore)); }
  const farElbow = add(shoulder, mul(dirv(101), LEN.upper)), farWrist = add(farElbow, mul(dirv(86), LEN.fore));
  const d = P(0, -1), back = P(-1, 0);
  const hd = headFrom(shoulder, d, back, 0);
  return { kind: 'stand', toe, heel, ankle, knee, hip, shoulder, elbow, wrist, farElbow, farWrist, d, back, ...hd, far: P(-14, -6) };
}
function supine(hip, armP) {
  const shoulder = add(hip, P(LEN.torso, -4));
  const knee = add(hip, mul(dirv(176), LEN.thigh));
  const ankle = add(knee, mul(dirv(93), LEN.shin));
  const heel = add(ankle, P(-16, 20)), toe = add(ankle, P(44, 20));
  const alpha = lerp(150, 270, armP);
  const elbow = add(shoulder, mul(dirv(alpha), LEN.upper));
  const wrist = add(elbow, P(0, -LEN.fore));
  const d = P(1, 0), back = P(0, 1);
  const hd = headFrom(shoulder, d, back, 0, -1);
  hd.headC = add(shoulder, P(LEN.neck - 2, 6));
  return { kind: 'supine', toe, heel, ankle, knee, hip, shoulder, elbow, wrist, d, back, ...hd, far: P(-10, -12) };
}

function drawShoe(a, b, far) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  let nx = -dy / L, ny = dx / L; if (ny < 0) { nx = -nx; ny = -ny; }
  const col = far ? '#D5DAE1' : '#FFFFFF', sole = far ? '#A3ABB6' : '#BDC4CE';
  return line(P(a.x + nx * 8, a.y + ny * 8), P(b.x + nx * 8, b.y + ny * 8), 18, sole) + line(a, b, 32, col) +
    circ(lerp(a.x, b.x, .55), lerp(a.y, b.y, .55), 5.5, far ? '#E7A07A' : C.orange);
}
function drawHead(c, ang, face, sc = 1) {
  let s = `<g transform="translate(${f1(c.x)},${f1(c.y)}) rotate(${ang.toFixed(1)}) scale(${sc})">`;
  s += circ(0, 0, 56, C.skin);
  s += `<path d="M -58 8 C -64 -38 -26 -72 14 -66 C 46 -62 63 -40 60 -15 C 46 -30 28 -32 10 -28 C -6 -24 -14 -10 -20 4 C -34 2 -46 3 -58 8 Z" fill="${C.hair}"/>`;
  s += circ(-13, 10, 12, C.skinD);
  if (face === 'fight') {
    s += line(P(18, -26), P(46, -14), 6, C.hair);
    s += circ(34, -4, 6, C.ink);
    s += rrect(19, 13, 31, 16, 6, '#FFFFFF', `stroke="${C.ink}" stroke-width="4"`);
    s += line(P(29, 15), P(29, 27), 2.5, C.ink) + line(P(39, 15), P(39, 27), 2.5, C.ink);
  } else if (face === 'wow') {
    s += `<path d="M 20 -29 Q 33 -36 47 -28" stroke="${C.hair}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += circ(34, -6, 7, C.ink) + `<ellipse cx="37" cy="22" rx="7" ry="9" fill="${C.ink}"/>`;
  } else {
    s += line(P(20, -24), P(44, -22), 5, C.hair);
    s += circ(34, -5, 6.5, C.ink);
    s += `<path d="M 22 17 Q 35 29 48 15" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>`;
  }
  return s + '</g>';
}
function muscleChest(p, a) {
  if (a <= 0) return '';
  const front = mul(p.back, -1);
  const c = add(add(p.shoulder, mul(p.d, -50)), mul(front, 24));
  const ang = Math.atan2(p.d.y, p.d.x) * 180 / Math.PI;
  return `<g opacity="${a.toFixed(3)}" transform="translate(${f1(c.x)},${f1(c.y)}) rotate(${ang.toFixed(1)})" filter="url(#glow)">` +
    `<ellipse rx="56" ry="25" fill="${C.red}"/><path d="M -38 -9 Q 0 -15 38 -7 M -42 4 Q 0 -1 42 5" stroke="#FFA2A5" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`;
}
function muscleTriceps(p, a) {
  if (a <= 0) return '';
  const S = p.shoulder, E = p.elbow, v = P(E.x - S.x, E.y - S.y), L = Math.hypot(v.x, v.y), u = P(v.x / L, v.y / L);
  let n = P(-u.y, u.x); if (n.x * p.back.x + n.y * p.back.y < 0) n = mul(n, -1);
  const c = add(lerpP(S, E, 0.56), mul(n, 12));
  const ang = Math.atan2(u.y, u.x) * 180 / Math.PI;
  return `<g opacity="${a.toFixed(3)}" transform="translate(${f1(c.x)},${f1(c.y)}) rotate(${ang.toFixed(1)})" filter="url(#glow)">` +
    `<ellipse rx="44" ry="15" fill="${C.red}"/><path d="M -28 -3 Q 0 -8 28 -2" stroke="#FFA2A5" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
}
function bandPath(p, draw = 1) {
  if (draw <= 0) return '';
  // from the hand on the floor, up in front of the arm, over the upper back
  const B = add(add(p.shoulder, mul(p.d, -70)), mul(p.back, 58));
  const B2 = add(add(p.shoulder, mul(p.d, -150)), mul(p.back, 52));
  const ctrl1 = add(p.wrist, P(26, -120)), ctrl2 = add(B, add(mul(p.d, 70), mul(p.back, 30)));
  const dpath = `M ${f1(p.wrist.x + 6)} ${f1(p.wrist.y + 4)} C ${f1(ctrl1.x)} ${f1(ctrl1.y)} ${f1(ctrl2.x)} ${f1(ctrl2.y)} ${f1(B.x)} ${f1(B.y)} L ${f1(B2.x)} ${f1(B2.y)}`;
  const len = 520, off = f1(len * (1 - draw));
  return `<path d="${dpath}" fill="none" stroke="#B8262C" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${len}" stroke-dashoffset="${off}"/>` +
    `<path d="${dpath}" fill="none" stroke="${C.red}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${len}" stroke-dashoffset="${off}"/>`;
}
function drawChar(p, o = {}) {
  const far = p.far, F = q => add(q, far);
  let s = '';
  // far leg
  s += line(F(p.hip), F(p.knee), 50, C.skinD) + line(F(p.knee), F(p.ankle), 42, C.skinD);
  s += circ(F(p.ankle).x, F(p.ankle).y, 22, '#E3E6EA');
  s += drawShoe(F(p.heel || p.ankle), F(p.toe), true);
  s += line(F(p.hip), lerpP(F(p.hip), F(p.knee), 0.62), 62, C.shortsD);
  // far arm
  if (!o.noFarArm) {
    const fe = F(p.farElbow || p.elbow), fw = F(p.farWrist || p.wrist);
    s += line(F(p.shoulder), fe, 40, C.skinD) + line(fe, fw, 36, C.skinD) + circ(fw.x, fw.y, 19, C.skinD);
  }
  // near leg
  s += line(p.hip, p.knee, 50, C.skin) + line(p.knee, p.ankle, 44, C.skin);
  s += circ(p.ankle.x, p.ankle.y, 23, '#FFFFFF');
  s += drawShoe(p.heel || p.ankle, p.toe, false);
  s += line(p.hip, lerpP(p.hip, p.knee, 0.62), 64, C.shorts);
  // torso
  s += line(lerpP(p.hip, p.shoulder, 0.05), p.shoulder, 100, C.orange);
  s += circ(p.hip.x, p.hip.y, 40, C.shorts);
  s += line(lerpP(p.hip, p.shoulder, 0.2), lerpP(p.hip, p.shoulder, 0.75), 6, C.orangeD, 'opacity=".35"');
  // neck + head
  s += line(p.shoulder, lerpP(p.shoulder, p.headC, 0.72), 34, C.skinD);
  s += muscleChest(p, o.chest || 0);
  s += drawHead(p.headC, p.headAng, o.face || 'smile');
  if (o.sweat) s += o.sweat;
  // near arm
  s += line(p.shoulder, p.elbow, 42, C.skin) + line(p.elbow, p.wrist, 38, C.skin);
  s += line(p.shoulder, lerpP(p.shoulder, p.elbow, 0.47), 58, C.orange);
  s += muscleTriceps(p, o.triceps || 0);
  s += circ(p.wrist.x, p.wrist.y, 21, C.skin);
  if (o.band != null) s += bandPath(p, o.band);
  return s;
}
function sweatDrops(p, t, t0) {
  if (t < t0) return '';
  let s = '';
  for (let i = 0; i < 3; i++) {
    const ph = ((t - t0) * 1.4 + i * 0.33) % 1;
    const base = add(p.headC, add(mul(p.back, 40 + i * 14), mul(p.d, -10 + i * 22)));
    const y = base.y + ph * 60, op = 1 - ph;
    s += `<path d="M ${f1(base.x)} ${f1(y - 14)} C ${f1(base.x + 9)} ${f1(y - 2)} ${f1(base.x + 9)} ${f1(y + 8)} ${f1(base.x)} ${f1(y + 8)} C ${f1(base.x - 9)} ${f1(y + 8)} ${f1(base.x - 9)} ${f1(y - 2)} ${f1(base.x)} ${f1(y - 14)} Z" fill="#6CC4FF" opacity="${op.toFixed(2)}"/>`;
  }
  return s;
}

// ---------- props ----------
function forcePlate(cx, floorY) {
  return rrect(cx - 135, floorY - 22, 270, 22, 8, '#C3CCD6') + rrect(cx - 135, floorY - 22, 270, 9, 5, '#E7ECF1') + circ(cx + 112, floorY - 11, 4.5, C.lcdOn);
}
function cable(x1, y1, x2, y2) {
  return `<path d="M ${x1} ${y1} C ${x1 + 60} ${y1} ${x2} ${y2 + 160} ${x2} ${y2}" fill="none" stroke="#3B434E" stroke-width="7" stroke-linecap="round"/>`;
}
function plyoBox(x, w, h) {
  return rrect(x, FLOOR - h, w, h, 10, C.wood) + rrect(x, FLOOR - h, w, 14, 7, '#DDB07E') + rrect(x + w * 0.3, FLOOR - h * 0.62, w * 0.4, 18, 9, C.woodD);
}
function mat(x1, x2) { return rrect(x1, FLOOR - 14, x2 - x1, 16, 8, C.mat) + rrect(x1, FLOOR - 14, x2 - x1, 6, 3, C.matTop); }
function bench(hip, shoulder) {
  const x1 = hip.x - 70, x2 = shoulder.x + 125, top = hip.y + 40;
  let s = '';
  s += line(P(x1 + 40, top + 20), P(x1 + 40, FLOOR - 4), 18, '#3B434E') + line(P(x2 - 40, top + 20), P(x2 - 40, FLOOR - 4), 18, '#3B434E');
  s += rrect(x1, top, x2 - x1, 34, 14, '#2D3540') + rrect(x1, top, x2 - x1, 10, 5, '#46505E');
  return s;
}
function rack(shoulder) {
  const x = shoulder.x + 40;
  return line(P(x, FLOOR - 4), P(x, FLOOR - 470), 16, '#4B5562') + line(P(x, FLOOR - 410), P(x - 34, FLOOR - 410), 10, '#4B5562') + rrect(x - 40, FLOOR - 10, 80, 12, 6, '#4B5562');
}
function plate(c) {
  return circ(c.x, c.y, 64, C.red) + circ(c.x, c.y, 46, '#C73A3F') + circ(c.x, c.y, 15, '#F2F2F2') + circ(c.x, c.y, 6, '#9AA2AD');
}
function personIcon(cx, cy, col, sc = 1) {
  return `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` + circ(0, -30, 20, col) +
    `<path d="M -32 26 C -32 -2 -16 -8 0 -8 C 16 -8 32 -2 32 26 Z" fill="${col}"/></g>`;
}
function bookmark(cx, cy, sc, col) {
  return `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})"><path d="M -70 -95 Q -70 -110 -55 -110 L 55 -110 Q 70 -110 70 -95 L 70 105 L 0 55 L -70 105 Z" fill="${col}"/></g>`;
}

// ---------- background ----------
function background(floorY = FLOOR) {
  return `<rect width="1080" height="1920" fill="${C.wall}"/><rect width="1080" height="1920" fill="url(#dots)"/>` +
    rrect(0, floorY, 1080, 1920 - floorY, 0, C.floor) + rrect(0, floorY, 1080, 8, 0, C.floorTop);
}
function watermark(t) {
  return txt(540, 1606, '@transform.withpratik', 30, 800, '#B9AE9F', 'middle', 'letter-spacing="1"');
}
const DEFS = `<defs>
  <pattern id="dots" width="54" height="54" patternUnits="userSpaceOnUse"><circle cx="27" cy="27" r="3" fill="${C.dot}"/></pattern>
  <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#5A4026" flood-opacity=".13"/></filter>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;

// ---------- repetition ----------
function rep(t, t0, period = 1.5) {
  if (t < t0) return 1;
  const u = ((t - t0) / period) % 1;
  if (u < 0.42) return 1 - easeInOut(u / 0.42);
  if (u < 0.52) return 0;
  if (u < 0.9) return easeInOut((u - 0.52) / 0.38);
  return 1;
}
function camera(t, t0, inner, cx = 540, cy = 1000) {
  const bump = 1 + 0.05 * (1 - easeOut(clamp((t - t0) / 0.35)));
  const drift = 1 + 0.025 * clamp((t - t0) / 6);
  const s = bump * drift;
  return `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${s.toFixed(4)}) translate(${f1(-cx)},${f1(-cy)})">${inner}</g>`;
}

// ---------- cards ----------
function loadCard(t) {
  // three rows: knees 49, floor 64, feet up 70
  const t0 = wt(1, 8) - 0.1; if (t < t0) return '';
  const x = 60, y = 556, w = 470, h = 350;
  const sc = 0.7 + 0.3 * popScale(t, t0, 0.35), op = fadeIn(t, t0, 0.12);
  let s = `<g opacity="${op.toFixed(3)}" transform="translate(${x + w / 2},${y + h / 2}) scale(${sc.toFixed(3)}) translate(${-(x + w / 2)},${-(y + h / 2)})">`;
  s += `<g filter="url(#shadow)">` + rrect(x, y, w, h, 30, '#FFFFFF') + `</g>`;
  s += txt(x + 32, y + 56, 'LOAD ON YOUR HANDS', 25, 800, C.muted, 'start', 'letter-spacing="2.5"');
  const rows = [
    { label: 'Knees', val: 49, col: C.blue, tf: wt(2, 3) - 0.05, tl: wt(2, 0) - 0.05 },
    { label: 'Floor', val: 64, col: C.orange, tf: wt(1, 9) - 0.05, tl: t0 },
    { label: 'Feet up', val: 70, col: C.green, tf: wt(3, 6) - 0.05, tl: wt(3, 0) - 0.05 },
  ];
  rows.forEach((r, i) => {
    const ry = y + 110 + i * 82;
    const active = t >= r.tl;
    const fill = easeOut(prog(t, r.tf, r.tf + 0.6));
    s += txt(x + 32, ry + 12, r.label, 33, 800, active ? C.ink : C.grey, 'start');
    s += rrect(x + 32, ry + 28, 262, 20, 10, C.track);
    if (t >= r.tf) s += rrect(x + 32, ry + 28, 262 * r.val / 100 * fill, 20, 10, r.col);
    const vtxt = t >= r.tf ? Math.round(r.val * fill) + '%' : '?';
    s += txt(x + w - 32, ry + 44, vtxt, 50, 900, t >= r.tf ? r.col : C.grey, 'end');
  });
  return s + '</g>';
}
function strengthCard(t) {
  const t0 = wt(7, 5) - 0.1; if (t < t0) return '';
  const x = 60, y = 556, w = 960, h = 330;
  const sc = 0.7 + 0.3 * popScale(t, t0, 0.35), op = fadeIn(t, t0, 0.12);
  let s = `<g opacity="${op.toFixed(3)}" transform="translate(${x + w / 2},${y + h / 2}) scale(${sc.toFixed(3)}) translate(${-(x + w / 2)},${-(y + h / 2)})">`;
  s += `<g filter="url(#shadow)">` + rrect(x, y, w, h, 30, '#FFFFFF') + `</g>`;
  s += txt(x + 36, y + 62, 'TRAINED LIFTERS', 30, 900, C.ink, 'start', 'letter-spacing="2"');
  s += txt(x + 36, y + 100, 'STRENGTH GAIN', 24, 800, C.muted, 'start', 'letter-spacing="2.5"');
  if (t >= wt(7, 15) - 0.05) s += tag(t, wt(7, 15) - 0.05, x + w - 120, y + 70, '5 WEEKS', C.ink, 30);
  const rows = [{ label: 'Band push-ups', col: C.orange }, { label: 'Bench press', col: C.blue }];
  const tf = wt(7, 8) - 0.1;
  const fill = easeOut(prog(t, tf, tf + 0.9));
  rows.forEach((r, i) => {
    const ry = y + 168 + i * 82;
    s += txt(x + 36, ry + 16, r.label, 34, 800, C.ink, 'start');
    s += rrect(x + 330, ry - 10, 560, 34, 17, C.track);
    if (t >= tf) s += rrect(x + 330, ry - 10, 560 * 0.8 * fill, 34, 17, r.col);
  });
  if (t >= tf + 0.5) s += tag(t, tf + 0.5, x + 330 + 560 * 0.8 + 70, y + 210, '≈', C.green, 44);
  return s + '</g>';
}

// ---------- scenes ----------
const T = LINES.map(L => L.s);
const CUT1 = wt(0, 5) - 0.12;      // standing -> push-up
const CUT2 = wt(2, 0) - 0.12;      // knees
const CUT3 = wt(3, 0) - 0.12;      // feet up
const SC = [
  { name: 'stand', t0: 0, t1: CUT1 },
  { name: 'floor', t0: CUT1, t1: CUT2 },
  { name: 'knees', t0: CUT2, t1: CUT3 },
  { name: 'decline', t0: CUT3, t1: T[4] + 0.02 },
  { name: 'vs', t0: T[4] + 0.02, t1: T[5] + 0.02 },
  { name: 'study', t0: T[5] + 0.02, t1: T[6] + 0.02 },
  { name: 'growth', t0: T[6] + 0.02, t1: T[7] + 0.02 },
  { name: 'band', t0: T[7] + 0.02, t1: T[8] + 0.02 },
  { name: 'fight', t0: T[8] + 0.02, t1: T[9] + 0.02 },
  { name: 'ladder', t0: T[9] + 0.02, t1: T[10] + 0.02 },
  { name: 'end', t0: T[10] + 0.02, t1: TOTAL },
];
const PLATE_X = 700, SURF = FLOOR - 22;
function displayValue(t) {
  // 0 -> 70 (standing), 70 -> 44.8 (floor), -> 34.3 (knees), -> 49.0 (feet up)
  if (t < CUT1) return 70 * easeOut(prog(t, 0.15, wt(0, 3) + 0.25));
  if (t < CUT2) return lerp(70, 44.8, easeInOut(prog(t, CUT1 + 0.2, wt(0, 9) + 0.2)));
  if (t < CUT3) return lerp(44.8, 34.3, easeInOut(prog(t, CUT2 + 0.15, wt(2, 3) + 0.1)));
  return lerp(34.3, 49.0, easeInOut(prog(t, CUT3 + 0.15, wt(3, 6) + 0.1)));
}
function sceneStand(t, sc) {
  let s = background();
  s += forcePlate(400, FLOOR);
  s += cable(535, FLOOR - 11, 948, 806);
  const p = standing(386, FLOOR - 22);
  s += drawChar(p);
  s += lcdPanel(590, 600, 400, 210, displayValue(t), 'FORCE PLATE');
  s += tag(t, wt(0, 3), 400, 1410, 'BODY WEIGHT', C.ink);
  return camera(t, sc.t0, s);
}
function scenePush(t, sc, kind) {
  let s = background();
  if (kind === 'decline') s += plyoBox(108, 200, 100);
  s += forcePlate(PLATE_X, FLOOR);
  s += cable(PLATE_X + 135, FLOOR - 11, 948, 806);
  const pivotY = kind === 'decline' ? FLOOR - 100 : (kind === 'knees' ? FLOOR - 24 : FLOOR);
  const pp = rep(t, sc.t0 + 0.35, 1.55);
  const p = pushupPose(kind === 'knees' ? 'knees' : 'toes', PLATE_X, SURF, pivotY, pp, { bottomGap: kind === 'decline' ? 62 : 70 });
  s += drawChar(p);
  s += lcdPanel(590, 600, 400, 210, displayValue(t), 'FORCE PLATE');
  s += loadCard(t);
  if (kind === 'floor') {
    s += tag(t, wt(0, 9), 540, 1410, 'PUSH-UP = 45 KG LIFT', C.orange);
    if (t >= wt(1, 2) - 0.05 && t < wt(1, 2) + 1.6) {
      const g = fadeIn(t, wt(1, 2) - 0.05, 0.12) * (1 - fadeIn(t, wt(1, 2) + 1.35, 0.25));
      const pul = 1 + 0.06 * Math.sin((t - wt(1, 2)) * 12);
      s += `<ellipse cx="${PLATE_X}" cy="${FLOOR - 12}" rx="${f1(165 * pul)}" ry="${f1(34 * pul)}" fill="none" stroke="${C.yellow}" stroke-width="8" opacity="${g.toFixed(3)}"/>`;
    }
  }
  if (kind === 'knees') s += tag(t, wt(2, 0), 540, 1410, 'KNEES DOWN · 49%', C.blue);
  if (kind === 'decline') {
    s += tag(t, wt(3, 3) - 0.05, 208, 1290, '1 FT', C.woodD, 26);
    s += tag(t, wt(3, 0), 540, 1410, 'FEET UP · 70%', C.green);
  }
  return camera(t, sc.t0, s);
}
function panelBox(y, h) { return `<g filter="url(#shadow)">` + rrect(60, y, 960, h, 34, '#FFFDFB') + `</g>`; }
function splitScene(t, sc, growth) {
  let s = `<rect width="1080" height="1920" fill="${C.wall}"/><rect width="1080" height="1920" fill="url(#dots)"/>`;
  const P1 = { y: 470, h: 440 }, P2 = { y: 950, h: 440 };
  s += panelBox(P1.y, P1.h) + panelBox(P2.y, P2.h);
  const mA = growth ? (t >= wt(6, 0) ? 0.78 + 0.22 * Math.sin((t - wt(6, 0)) * 7) : 0) : 0;
  const tA = growth ? (t >= wt(6, 2) ? 0.78 + 0.22 * Math.sin((t - wt(6, 2)) * 7) : 0) : 0;
  const chestA = growth ? mA * fadeIn(t, wt(6, 0), 0.2) : 0, triA = growth ? tA * fadeIn(t, wt(6, 2), 0.2) : 0;
  // top: push-up (floor) scaled
  const k = 0.74;
  const pp = rep(t, sc.t0 + 0.2, 1.5);
  const p = pushupPose('toes', 700, FLOOR - 14, FLOOR - 14, pp, { bottomGap: 70 });
  let inner = `<rect x="-400" y="${FLOOR}" width="2000" height="14" rx="7" fill="${C.floorTop}"/>` + mat(170, 910) + drawChar(p, { chest: chestA, triceps: triA });
  s += `<g clip-path="url(#clipTop)"><g transform="translate(${f1(540 - 560 * k)},${f1(P1.y + P1.h - 34 - FLOOR * k)}) scale(${k})">${inner}</g></g>`;
  // bottom: bench press
  const bp = 1 - rep(t, sc.t0 + 0.5, 1.6);
  const hip = P(440, 1140);
  const q = supine(hip, 1 - bp);
  let inner2 = `<rect x="-400" y="${FLOOR}" width="2000" height="14" rx="7" fill="${C.floorTop}"/>` + rack(q.shoulder) + bench(q.hip, q.shoulder) +
    drawChar(q, { chest: chestA, triceps: triA, noFarArm: true }) + plate(q.wrist);
  s += `<g clip-path="url(#clipBot)"><g transform="translate(${f1(540 - 515 * k)},${f1(P2.y + P2.h - 30 - FLOOR * k)}) scale(${k})">${inner2}</g></g>`;
  s += `<defs><clipPath id="clipTop"><rect x="60" y="${P1.y}" width="960" height="${P1.h}" rx="34"/></clipPath><clipPath id="clipBot"><rect x="60" y="${P2.y}" width="960" height="${P2.h}" rx="34"/></clipPath></defs>`;
  // labels
  const lbl = (x, y, label, col) => { const tw = measure(label, 30, 800, 2) + 44; return rrect(x, y, tw, 54, 27, col) + txt(x + tw / 2, y + 38, label, 30, 800, '#fff', 'middle', 'letter-spacing="2"'); };
  s += lbl(96, P1.y + 30, 'PUSH-UPS', C.orange) + lbl(96, P2.y + 30, 'BENCH PRESS', C.blue);
  if (!growth) {
    const sc2 = popScale(t, wt(4, 6) - 0.05);
    if (sc2 > 0) s += `<g transform="translate(540,930) scale(${sc2.toFixed(3)})">` + circ(0, 0, 62, C.ink) + txt(0, 15, 'VS', 44, 900, '#fff') + '</g>';
  } else {
    // growth meters
    const tf = wt(6, 3) - 0.05, fill = easeOut(prog(t, tf, tf + 0.8));
    const meter = (y) => {
      let m = txt(850, y + 74, 'GROWTH', 20, 800, C.muted, 'middle', 'letter-spacing="2"');
      m += rrect(824, y + 92, 52, 290, 26, C.track);
      if (t >= tf) m += rrect(824, y + 92 + 290 * (1 - 0.82 * fill), 52, 290 * 0.82 * fill, 26, C.red);
      return m;
    };
    s += meter(P1.y) + meter(P2.y);
    const sc3 = popScale(t, wt(6, 6) - 0.05);
    if (sc3 > 0) s += `<g transform="translate(540,930) scale(${sc3.toFixed(3)})">` + rrect(-130, -44, 260, 88, 44, C.green) + txt(0, 15, '≈ SAME', 40, 900, '#fff', 'middle', 'letter-spacing="1"') + '</g>';
    s += tag(t, wt(6, 0) - 0.02, 300, 1460, 'CHEST', C.red, 30) + tag(t, wt(6, 2) - 0.02, 540, 1460, 'TRICEPS', C.red, 30);
  }
  return camera(t, sc.t0, s);
}
function studyScene(t, sc) {
  let s = `<rect width="1080" height="1920" fill="${C.wall}"/><rect width="1080" height="1920" fill="url(#dots)"/>`;
  const op = fadeIn(t, sc.t0, 0.12), scl = 0.92 + 0.08 * easeOut(prog(t, sc.t0, sc.t0 + 0.35));
  let c = `<g filter="url(#shadow)">` + rrect(80, 490, 920, 900, 44, '#FFFFFF') + `</g>`;
  c += rrect(126, 536, 196, 56, 28, C.ink) + txt(224, 574, 'ONE STUDY', 28, 800, '#fff', 'middle', 'letter-spacing="2"');
  // 18 young men
  const t18 = wt(5, 3) - 0.08;
  const n = Math.round(18 * easeOut(prog(t, t18, t18 + 0.45)));
  if (t >= t18) {
    c += txt(126, 730, String(n), 150, 900, C.orange, 'start', 'letter-spacing="-4"');
    c += txt(126 + measure(String(n), 150, 900, -4) + 18, 716, 'young men', 58, 800, C.ink, 'start');
  }
  // people grid: two 3x3 blocks
  const tPU = wt(5, 8) - 0.05, tBP = wt(5, 11) - 0.05;
  c += txt(954, 574, 'J Exerc Sci Fit · 2017', 24, 800, C.muted, 'end', 'letter-spacing="1"');
  for (let g = 0; g < 2; g++) {
    for (let i = 0; i < 9; i++) {
      const idx = g * 9 + i; const ti = sc.t0 + 0.25 + idx * 0.03;
      if (t < ti) continue;
      const col = g === 0 ? (t >= tPU ? C.orange : C.light) : (t >= tBP ? C.blue : C.light);
      const cx = (g === 0 ? 210 : 640) + (i % 3) * 115, cy = 838 + Math.floor(i / 3) * 112;
      c += personIcon(cx, cy, col, 0.4 + 0.6 * popScale(t, ti, 0.3));
    }
  }
  const glab = (x, label, col, t0) => {
    if (t < t0) return '';
    const sc3 = 0.6 + 0.4 * popScale(t, t0), tw = measure(label, 28, 800, 2) + 40;
    return `<g transform="translate(${x},1146) scale(${sc3.toFixed(3)})">` + rrect(-tw / 2, -28, tw, 56, 28, col) + txt(0, 10, label, 28, 800, '#fff', 'middle', 'letter-spacing="2"') + '</g>';
  };
  c += glab(325, 'PUSH-UPS', C.orange, tPU) + glab(755, 'LIGHT BENCH', C.blue, tBP);
  // sessions: 8 weeks x 2
  const tTw = wt(5, 13) - 0.05, t8 = wt(5, 17) - 0.05;
  if (t >= tTw) {
    c += tag(t, tTw, 260, 1236, '2× A WEEK', C.green, 30);
    c += tag(t, t8, 500, 1236, '8 WEEKS', C.ink, 30);
    const tEnd = Math.min(t8 + 0.9, sc.t1 - 0.1);
    const filled = Math.floor(16 * prog(t, tTw + 0.1, tEnd) + 0.0001);
    for (let wk = 0; wk < 8; wk++) for (let j = 0; j < 2; j++) {
      const k = wk * 2 + j, x = 160 + wk * 104, y = 1300 + j * 44;
      c += circ(x + j * 34, 1316, 15, k < filled ? C.green : C.track);
    }
  }
  s += `<g opacity="${op.toFixed(3)}" transform="translate(540,940) scale(${scl.toFixed(4)}) translate(-540,-940)">${c}</g>`;
  return s;
}
function sceneBand(t, sc) {
  let s = background() + mat(170, 910);
  const pp = rep(t, sc.t0 + 0.4, 1.6);
  const p = pushupPose('toes', 700, FLOOR - 14, FLOOR - 14, pp, { bottomGap: 70 });
  const draw = easeInOut(prog(t, wt(7, 2) - 0.1, wt(7, 3) + 0.25));
  s += drawChar(p, { band: draw });
  s += strengthCard(t);
  s += tag(t, wt(7, 3), 540, 1410, '+ RESISTANCE BAND', C.red);
  return camera(t, sc.t0, s);
}
function sceneFight(t, sc) {
  let s = background() + mat(170, 910);
  const period = 1.08, start = sc.t0 + 0.05;
  const pp = rep(t, start, period);
  const p = pushupPose('toes', 700, FLOOR - 14, FLOOR - 14, pp, { bottomGap: 70 });
  const shake = t > wt(8, 6) ? 2.6 * Math.sin(t * 95) : 0;
  const face = t > wt(8, 5) ? 'fight' : 'smile';
  s += `<g transform="translate(${f1(shake)},0)">` + drawChar(p, { face, sweat: sweatDrops(p, t, wt(8, 8)) }) + '</g>';
  // rep counter card
  const x = 60, y = 556, w = 440, h = 330;
  const reps = 9 + Math.floor(Math.max(0, (t - start - period * 0.9) / period) + (t > start + period * 0.9 ? 1 : 0));
  s += `<g filter="url(#shadow)">` + rrect(x, y, w, h, 30, '#FFFFFF') + `</g>`;
  s += txt(x + 34, y + 58, 'REPS', 26, 800, C.muted, 'start', 'letter-spacing="3"');
  s += txt(x + 34, y + 210, String(reps), 160, 900, C.ink, 'start', 'letter-spacing="-4"');
  const eff = lerp(0.5, 1, easeInOut(prog(t, sc.t0, wt(8, 11) + 0.2)));
  s += txt(x + 34, y + 262, 'EFFORT', 22, 800, C.muted, 'start', 'letter-spacing="3"');
  s += rrect(x + 150, y + 244, 250, 24, 12, C.track) + rrect(x + 150, y + 244, 250 * eff, 24, 12, eff > 0.9 ? C.red : C.orange);
  s += tag(t, wt(8, 11) - 0.05, 540, 1410, 'LAST REPS = A FIGHT', C.red);
  return camera(t, sc.t0, s);
}
function sceneLadder(t, sc) {
  let s = background();
  const steps = [
    { label: 'KNEES', val: '49%', col: C.blue }, { label: 'FLOOR', val: '64%', col: C.orange },
    { label: 'FEET UP', val: '70%', col: C.green }, { label: '+ BAND', val: '70%+', col: C.red },
  ];
  const bw = 222, gap = 12, x0 = 64;
  steps.forEach((st, i) => {
    const ti = sc.t0 + 0.05 + i * 0.07, rise = easeOut(prog(t, ti, ti + 0.35));
    const h = (170 + i * 110) * rise, x = x0 + i * (bw + gap);
    if (h <= 1) return;
    s += rrect(x, FLOOR - h, bw, h + 10, 22, st.col);
    if (rise > 0.8) {
      s += txt(x + bw / 2, FLOOR - h + 60, st.label, 30, 900, '#FFFFFF', 'middle', 'letter-spacing="2"');
      s += txt(x + bw / 2, FLOOR - h + 124, st.val, 54, 900, '#FFFFFF', 'middle');
    }
    st.top = P(x + bw / 2, FLOOR - (170 + i * 110));
  });
  // marker hops: floor -> feet up -> band
  const hops = [{ t: wt(9, 2) - 0.1, to: 2 }, { t: wt(9, 7) - 0.12, to: 3 }];
  let pos = 1, from = 1, u = 1;
  for (const hp of hops) { if (t >= hp.t) { from = pos; pos = hp.to; u = prog(t, hp.t, hp.t + 0.42); } }
  const A = steps[from].top || P(0, 0), B = steps[pos].top || P(0, 0);
  const e = easeInOut(u);
  const mx = lerp(A.x, B.x, e), my = lerp(A.y, B.y, e) - 110 - Math.sin(Math.PI * e) * 130 - (u >= 1 ? 8 * Math.abs(Math.sin((t - sc.t0) * 6)) : 0);
  if (t > sc.t0 + 0.3) {
    const groundY = lerp(A.y, B.y, e), lift = (groundY - 110) - my;
    const shw = clamp(1 - lift / 260, 0.35, 1);
    s += `<ellipse cx="${f1(mx)}" cy="${f1(groundY - 4)}" rx="${f1(52 * shw)}" ry="${f1(11 * shw)}" fill="#000" opacity="${(0.16 * shw).toFixed(3)}"/>`;
    s += drawHead(P(mx, my), 0, u < 1 ? 'wow' : 'smile', 0.95);
  }
  s += tag(t, wt(9, 1) - 0.05, 540, 600, 'TOO EASY? MOVE UP', C.green, 36);
  return camera(t, sc.t0, s);
}
function sceneEnd(t, sc) {
  let s = background();
  const p = standing(250, FLOOR, 'wave', 18 * Math.sin((t - sc.t0) * 9));
  s += drawChar(p, { face: 'smile' });
  const b = popScale(t, wt(10, 0) - 0.05, 0.4);
  if (b > 0) s += bookmark(720, 720, b, C.orange) + `<g opacity="${clamp(b).toFixed(3)}">` + txt(720, 900, 'SAVE THIS', 46, 900, C.ink, 'middle', 'letter-spacing="3"') + '</g>';
  const q = popScale(t, wt(10, 2) - 0.05, 0.4);
  if (q > 0) {
    s += `<g transform="translate(720,1110) scale(${q.toFixed(3)})"><g filter="url(#shadow)">` + rrect(-250, -150, 500, 300, 36, '#FFFFFF') + `</g>` +
      txt(0, -84, 'YOUR MAX IN ONE SET?', 30, 900, C.muted, 'middle', 'letter-spacing="2"') +
      txt(0, 62 + 8 * Math.sin((t - sc.t0) * 6), '?', 150, 900, C.orange, 'middle') +
      txt(0, 124, 'COMMENT YOUR NUMBER', 24, 800, C.ink, 'middle', 'letter-spacing="2"') + '</g>';
  }
  // FOLLOW + typed handle, centred, above the bottom UI zone
  const tf = wt(10, 4) - 0.1;
  if (t >= tf) {
    const handle = '@transform.withpratik', shown = typed(t, tf + 0.25, handle, 24);
    const size = 46, wF = measure('FOLLOW', size, 900) + 36, wH = measure(handle, size, 900), gap = 18;
    const x0 = 540 - (wF + gap + wH) / 2, y = 1420, sc2 = 0.6 + 0.4 * popScale(t, tf, 0.3);
    s += `<g transform="translate(${f1(x0 + wF / 2)},${y}) scale(${sc2.toFixed(3)}) translate(${f1(-(x0 + wF / 2))},${-y})">` + rrect(x0, y - 44, wF, 76, 38, C.yellow) + txt(x0 + wF / 2, y + 12, 'FOLLOW', size, 900, C.ink, 'middle') + '</g>';
    const caret = (Math.floor((t - tf) * 2.5) % 2 === 0 && shown.length < handle.length + 1) ? '|' : '';
    s += txt(x0 + wF + gap, y + 12, shown + (shown.length < handle.length ? caret : ''), size, 900, C.ink, 'start');
  }
  return camera(t, sc.t0, s, 540, 1000);
}
window.renderCover = function () {
  // Instagram cover: black + brand yellow, hook on top, character + reading below, handle chip
  let s = DEFS + `<rect width="1080" height="1920" fill="#0B0B0C"/>`;
  s += txt(540, 400, 'HOW HEAVY IS A', 104, 900, '#FFFFFF', 'middle', 'letter-spacing="-2"');
  const wb = measure('PUSH-UP?', 140, 900) + 60;
  s += rrect(540 - wb / 2, 450, wb, 170, 28, C.yellow) + txt(540, 585, 'PUSH-UP?', 140, 900, '#0B0B0C', 'middle', 'letter-spacing="-3"');
  s += txt(540, 720, 'THE SCIENCE IN 45 SECONDS', 40, 800, '#F8C83D', 'middle', 'letter-spacing="3"');
  // stage on a light rounded card so the character reads on black
  let stage = background() + forcePlate(PLATE_X, FLOOR) + cable(PLATE_X + 135, FLOOR - 11, 948, 806);
  const p = pushupPose('toes', PLATE_X, SURF, FLOOR, 1, { bottomGap: 70 });
  stage += drawChar(p) + lcdPanel(590, 600, 400, 210, 44.8, 'FORCE PLATE');
  s += `<defs><clipPath id="cv"><rect x="70" y="790" width="940" height="760" rx="44"/></clipPath></defs>`;
  s += `<g clip-path="url(#cv)"><g transform="translate(70,790) scale(0.94) translate(-60,-520)">${stage}</g></g>`;
  const hw = measure('@transform.withpratik', 40, 800) + 60;
  s += rrect(540 - hw / 2, 1590, hw, 74, 37, '#1E2228') + txt(540, 1639, '@transform.withpratik', 40, 800, '#FFFFFF', 'middle');
  document.getElementById('svg').innerHTML = s;
  document.getElementById('cap').innerHTML = '';
  return true;
};
function hookTitle(t) {
  const t1 = 4.35; if (t > t1 + 0.3) return '';
  const op = 1 - fadeIn(t, t1, 0.3), sc = 0.96 + 0.04 * easeOut(clamp(t / 0.3));
  const a = 'HOW HEAVY IS A', b = 'PUSH-UP?', size = 64;
  const wa = measure(a, size, 900), wb = measure(b, size, 900), gap = 22, pad = 18;
  const total = wa + gap + wb + 2 * pad, x0 = 540 - total / 2, y = 478;
  return `<g opacity="${op.toFixed(3)}" transform="translate(540,${y}) scale(${sc.toFixed(4)}) translate(-540,${-y})">` +
    txt(x0, y + 26, a, size, 900, C.ink, 'start', 'letter-spacing="-1"') +
    rrect(x0 + wa + gap, y - 50, wb + 2 * pad, 98, 18, C.yellow) +
    txt(x0 + wa + gap + pad, y + 26, b, size, 900, C.ink, 'start', 'letter-spacing="-1"') + '</g>';
}
function typed(t, t0, str, cps = 22) { const n = Math.floor(clamp((t - t0) * cps, 0, str.length)); return str.slice(0, n); }
function renderSVG(t) {
  const sc = SC.find(s => t >= s.t0 && t < s.t1) || SC[SC.length - 1];
  let s = DEFS;
  switch (sc.name) {
    case 'stand': s += sceneStand(t, sc); break;
    case 'floor': s += scenePush(t, sc, 'floor'); break;
    case 'knees': s += scenePush(t, sc, 'knees'); break;
    case 'decline': s += scenePush(t, sc, 'decline'); break;
    case 'vs': s += splitScene(t, sc, false); break;
    case 'study': s += studyScene(t, sc); break;
    case 'growth': s += splitScene(t, sc, true); break;
    case 'band': s += sceneBand(t, sc); break;
    case 'fight': s += sceneFight(t, sc); break;
    case 'ladder': s += sceneLadder(t, sc); break;
    case 'end': s += sceneEnd(t, sc); break;
  }
  s += hookTitle(t);
  if (sc.name !== 'end') s += watermark(t);
  // short fade-out at the very end
  return s;
}
function renderCaption(t) {
  const el = document.getElementById('cap');
  const c = CHUNKS.find(c => t >= c.t0 - 0.06 && t < c.t1 - 0.06);
  if (!c) { el.innerHTML = ''; return; }
  const age = c === CHUNKS[0] ? 1 : t - (c.t0 - 0.06);
  const sc = 0.9 + 0.1 * backOut(clamp(age / 0.2)), op = clamp(age / 0.08);
  let h = `<div class="pill" style="transform:scale(${sc.toFixed(3)});opacity:${op.toFixed(3)}">`;
  // group consecutive key words into one highlight
  const groups = [];
  for (const w of c.words) {
    const last = groups[groups.length - 1];
    if (w.key && last && last.key) last.words.push(w); else groups.push({ key: w.key, words: [w] });
  }
  for (const g of groups) {
    if (g.key) {
      const on = t >= g.words[0].t0 - 0.03;
      h += `<span class="w key${on ? ' on' : ''}">${g.words.map(w => w.raw).join(' ')}</span>`;
    } else for (const w of g.words) h += `<span class="w${t >= w.t0 - 0.03 ? ' on' : ''}">${w.raw}</span>`;
  }
  el.innerHTML = h + '</div>';
}
window.render = function (t) {
  document.getElementById('svg').innerHTML = renderSVG(t);
  renderCaption(t);
  return true;
};
window.SCENES = SC.map(s => ({ name: s.name, t0: s.t0, t1: s.t1 }));
window.TOTAL = TOTAL;
window.WORDS = LINES.map(L => L.words.map(w => [w.raw, +w.t0.toFixed(3)]));
render(0.5);
