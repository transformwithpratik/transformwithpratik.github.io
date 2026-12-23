// Transform with Pratik — animated explainer engine (Video 05: water before meals)
// render(t) draws the frame at time t (seconds). Everything is deterministic.

const W = 1080, H = 1920, FLOOR = 1330, TOTAL = 47.4;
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
  { s: 0.000000, d: 5.146122, chunks: ['Same diet,', 'same *12 weeks,', 'but one group lost', 'about *2 *extra *kilos.'] },
  { s: 5.146122, d: 5.146122, chunks: ['*48 adults', 'aged *55 to *75', 'went on a', '*low-calorie diet.'] },
  { s: 10.292245, d: 4.048980, chunks: ['One group also drank', '*half *a *litre of water', 'before every meal.'] },
  { s: 14.341224, d: 2.847347, chunks: ["That's just", '*2 *glasses,', '*3 times a day.'] },
  { s: 17.188571, d: 4.440816, chunks: ['In a lab test,', 'water first', 'cut the meal', 'by about *40 *calories.'] },
  { s: 21.629388, d: 2.351020, chunks: ['Roughly', '*1 *teaspoon', 'of ghee.'] },
  { s: 23.980408, d: 1.959184, chunks: ['But will it work', "if you're *30?"] },
  { s: 25.939592, d: 3.160816, chunks: ['Everyone in', 'this trial was', '*55 *or *older.'] },
  { s: 29.100408, d: 4.832653, chunks: ['The same team found', 'water shrank meals', 'in *older adults,', 'not younger ones.'] },
  { s: 33.933061, d: 4.754286, chunks: ['So if your parents', 'are dieting,', '2 glasses before meals', 'is an *easy *add-on.'] },
  { s: 38.687347, d: 3.631020, chunks: ['For you, the *plate', 'still matters more', 'than the glass.'] },
  { s: 42.318367, d: 4.127347, chunks: ['*Save this,', 'and tell me,', 'water before meals', 'or after?'] },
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
  else if (mode === 'hold') { elbow = add(shoulder, mul(dirv(84), LEN.upper)); wrist = add(elbow, mul(dirv(-6), LEN.fore)); }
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
function drawHead(c, ang, face, sc = 1, hair = C.hair, bun = false) {
  let s = `<g transform="translate(${f1(c.x)},${f1(c.y)}) rotate(${ang.toFixed(1)}) scale(${sc})">`;
  if (bun) s += circ(-46, -46, 22, hair);
  s += circ(0, 0, 56, C.skin);
  s += `<path d="M -58 8 C -64 -38 -26 -72 14 -66 C 46 -62 63 -40 60 -15 C 46 -30 28 -32 10 -28 C -6 -24 -14 -10 -20 4 C -34 2 -46 3 -58 8 Z" fill="${hair}"/>`;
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
    s += line(P(20, -24), P(44, -22), 5, hair === C.hair ? C.hair : '#8A9099');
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
  s += line(F(p.hip), lerpP(F(p.hip), F(p.knee), o.longPants ? 1 : 0.62), 62, o.pantsD || C.shortsD);
  if (o.longPants) s += line(F(p.knee), lerpP(F(p.knee), F(p.ankle), 0.86), 46, o.pantsD || C.shortsD);
  // far arm
  if (!o.noFarArm) {
    const fe = F(p.farElbow || p.elbow), fw = F(p.farWrist || p.wrist);
    s += line(F(p.shoulder), fe, 40, C.skinD) + line(fe, fw, 36, C.skinD) + circ(fw.x, fw.y, 19, C.skinD);
  }
  // near leg
  s += line(p.hip, p.knee, 50, C.skin) + line(p.knee, p.ankle, 44, C.skin);
  s += circ(p.ankle.x, p.ankle.y, 23, '#FFFFFF');
  s += drawShoe(p.heel || p.ankle, p.toe, false);
  s += line(p.hip, lerpP(p.hip, p.knee, o.longPants ? 1 : 0.62), 64, o.pants || C.shorts);
  if (o.longPants) s += line(p.knee, lerpP(p.knee, p.ankle, 0.86), 48, o.pants || C.shorts);
  // torso
  s += line(lerpP(p.hip, p.shoulder, 0.05), p.shoulder, o.belly || 100, o.shirt || C.orange);
  s += circ(p.hip.x, p.hip.y, 40, o.pants || C.shorts);
  s += line(lerpP(p.hip, p.shoulder, 0.2), lerpP(p.hip, p.shoulder, 0.75), 6, o.shirtD || C.orangeD, 'opacity=".35"');
  // neck + head
  s += line(p.shoulder, lerpP(p.shoulder, p.headC, 0.72), 34, C.skinD);
  s += muscleChest(p, o.chest || 0);
  s += drawHead(p.headC, p.headAng, o.face || 'smile', 1, o.hair || C.hair, !!o.bun);
  if (o.sweat) s += o.sweat;
  // near arm
  s += line(p.shoulder, p.elbow, 42, C.skin) + line(p.elbow, p.wrist, 38, C.skin);
  s += line(p.shoulder, lerpP(p.shoulder, p.elbow, 0.47), 58, o.shirt || C.orange);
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


// =====================================================================
// Video 05 — Water before meals (Dennis et al. 2010; Van Walleghen et al. 2007)
// =====================================================================
const OLD = { hair: '#CDD2D9', shirt: '#3D7BE0', shirtD: '#2B5FB3', pants: '#5B6472', pantsD: '#454D59', longPants: true };
const WATER = '#7CC7F2', WATERD = '#3FA3DE', STEEL = '#D5DBE2', STEELD = '#AEB7C2';
const T = LINES.map(L => L.s);
const SC = [
  { name: 'scales', t0: 0, t1: T[1] + 0.02 },
  { name: 'study', t0: T[1] + 0.02, t1: T[3] + 0.02 },
  { name: 'glasses', t0: T[3] + 0.02, t1: T[4] + 0.02 },
  { name: 'kcal', t0: T[4] + 0.02, t1: T[5] + 0.02 },
  { name: 'ghee', t0: T[5] + 0.02, t1: T[6] + 0.02 },
  { name: 'twist', t0: T[6] + 0.02, t1: T[7] + 0.02 },
  { name: 'all55', t0: T[7] + 0.02, t1: T[8] + 0.02 },
  { name: 'plates', t0: T[8] + 0.02, t1: T[9] + 0.02 },
  { name: 'phone', t0: T[9] + 0.02, t1: T[10] + 0.02 },
  { name: 'balance', t0: T[10] + 0.02, t1: T[11] + 0.02 },
  { name: 'end', t0: T[11] + 0.02, t1: TOTAL },
];

// ---------- props ----------
function thali(cx, cy, sc = 1) {
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">`;
  s += `<ellipse cx="0" cy="8" rx="128" ry="34" fill="#000" opacity=".08"/>`;
  s += circ(0, 0, 120, STEELD) + circ(0, 0, 110, STEEL) + circ(0, 0, 96, '#E9EDF2');
  s += circ(-46, -34, 30, STEELD) + circ(-46, -34, 25, '#F2B33D');          // dal
  s += circ(8, -52, 28, STEELD) + circ(8, -52, 23, '#6DB65B');              // sabzi
  s += circ(56, -18, 27, STEELD) + circ(56, -18, 22, '#FFFFFF');            // raita
  s += `<ellipse cx="-22" cy="40" rx="48" ry="30" fill="#FFFDF5"/>`;        // rice
  s += circ(40, 42, 40, '#E2B877') + circ(28, 34, 4, '#B9874C') + circ(52, 48, 3.5, '#B9874C') + circ(40, 56, 3, '#B9874C'); // roti
  return s + '</g>';
}
function glass(cx, bottomY, h, level, sc = 1) {
  // tapered glass; level 0..1 of water
  const w2 = 64 * sc, w1 = 50 * sc, hh = h * sc;
  const top = bottomY - hh;
  const lx = lv => lerp(w1, w2, lv);
  let s = '';
  const wl = clamp(level);
  if (wl > 0) {
    const wy = bottomY - hh * 0.92 * wl, ww = lx(0.92 * wl);
    s += `<path d="M ${f1(cx - w1 + 6 * sc)} ${f1(bottomY - 8 * sc)} L ${f1(cx - ww + 6 * sc)} ${f1(wy)} L ${f1(cx + ww - 6 * sc)} ${f1(wy)} L ${f1(cx + w1 - 6 * sc)} ${f1(bottomY - 8 * sc)} Z" fill="${WATER}" opacity=".9"/>`;
    s += `<ellipse cx="${f1(cx)}" cy="${f1(wy)}" rx="${f1(ww - 6 * sc)}" ry="${f1(7 * sc)}" fill="#B6E2FA"/>`;
  }
  s += `<path d="M ${f1(cx - w2)} ${f1(top)} L ${f1(cx - w1)} ${f1(bottomY)} L ${f1(cx + w1)} ${f1(bottomY)} L ${f1(cx + w2)} ${f1(top)}" fill="none" stroke="#9FB3C6" stroke-width="${f1(6 * sc)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += line(P(cx - w2 + 16 * sc, top + 16 * sc), P(cx - w1 + 14 * sc, bottomY - 24 * sc), 5 * sc, '#FFFFFF', 'opacity=".75"');
  return s;
}
function bottle(cx, cy, ang, level, sc = 1) {
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) rotate(${ang.toFixed(1)}) scale(${sc.toFixed(3)})">`;
  s += rrect(-52, -120, 104, 240, 34, '#E6F4FC', `stroke="#9FC4DC" stroke-width="6"`);
  if (level > 0) s += rrect(-46, 114 - 228 * level, 92, 228 * level, 28, WATER);
  s += rrect(-30, -168, 60, 54, 14, '#E6F4FC', `stroke="#9FC4DC" stroke-width="6"`);
  s += rrect(-34, -196, 68, 34, 10, WATERD);
  s += rrect(-52, -20, 104, 56, 6, '#FFFFFF', 'opacity=".9"') + txt(0, 18, '500 ML', 26, 900, '#2B5FB3');
  return s + '</g>';
}
function attaPacket(cx, cy, sc, op) {
  return `<g opacity="${op.toFixed(3)}" transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` +
    rrect(-48, -62, 96, 124, 14, '#F4DDA9') + rrect(-48, -62, 96, 22, 10, '#E9C67A') + rrect(-48, -6, 96, 40, 0, '#D9473E') +
    txt(0, 24, 'ATTA', 26, 900, '#FFFFFF') + txt(0, -14, '1 KG', 26, 900, '#7A4A1C') + '</g>';
}
function bathScale(cx, arrowA) {
  const y = FLOOR - 40;
  let s = `<ellipse cx="${cx}" cy="${FLOOR + 4}" rx="150" ry="14" fill="#000" opacity=".07"/>`;
  s += rrect(cx - 140, y, 280, 42, 16, '#E4E9EF') + rrect(cx - 140, y, 280, 12, 6, '#FFFFFF');
  s += rrect(cx - 42, y + 15, 84, 22, 6, '#1B2129');
  if (arrowA > 0) s += `<path d="M ${cx - 8} ${y + 19} L ${cx + 8} ${y + 19} L ${cx + 8} ${y + 26} L ${cx + 14} ${y + 26} L ${cx} ${y + 35} L ${cx - 14} ${y + 26} L ${cx - 8} ${y + 26} Z" fill="${C.lcdOn}" opacity="${arrowA.toFixed(2)}"/>`;
  return s;
}
function calendarCard(cx, cy, weekNum, sc = 1) {
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})"><g filter="url(#shadow)">` + rrect(-92, -96, 184, 192, 26, '#FFFFFF') + '</g>';
  s += `<path d="M -92 -70 Q -92 -96 -66 -96 L 66 -96 Q 92 -96 92 -70 L 92 -44 L -92 -44 Z" fill="${C.red}"/>`;
  s += txt(0, -58, 'WEEK', 24, 900, '#FFFFFF', 'middle', 'letter-spacing="3"');
  s += txt(0, 60, String(weekNum), 96, 900, C.ink, 'middle', 'letter-spacing="-3"');
  s += circ(-48, -100, 9, C.ink) + circ(48, -100, 9, C.ink);
  return s + '</g>';
}
function personIcon2(cx, cy, col, sc = 1, hair = null) {
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` + circ(0, -30, 20, col);
  if (hair) s += `<path d="M -21 -30 C -22 -50 -4 -56 0 -56 C 4 -56 22 -50 21 -30 C 14 -40 -14 -40 -21 -30 Z" fill="${hair}"/>`;
  return s + `<path d="M -32 26 C -32 -2 -16 -8 0 -8 C 16 -8 32 -2 32 26 Z" fill="${col}"/></g>`;
}
function checkBadge(cx, cy, sc, ok) {
  const col = ok ? C.green : C.red;
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` + circ(0, 0, 44, col);
  s += ok ? `<path d="M -20 2 L -6 16 L 22 -14" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`
    : line(P(-16, -16), P(16, 16), 10, '#fff') + line(P(16, -16), P(-16, 16), 10, '#fff');
  return s + '</g>';
}
function card(x, y, w, h, r = 40) { return `<g filter="url(#shadow)">` + rrect(x, y, w, h, r, '#FFFFFF') + `</g>`; }
function popG(t, t0, cx, cy, inner, dur = 0.32) {
  if (t < t0) return '';
  const sc = 0.55 + 0.45 * popScale(t, t0, dur), op = fadeIn(t, t0, 0.1);
  return `<g opacity="${op.toFixed(3)}" transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)}) translate(${f1(-cx)},${f1(-cy)})">${inner}</g>`;
}
function wallOnly() { return `<rect width="1080" height="1920" fill="${C.wall}"/><rect width="1080" height="1920" fill="url(#dots)"/>`; }

// ---------- scenes ----------
function sceneScales(t, sc) {
  let s = background();
  const slimL = easeInOut(prog(t, 2.2, 4.4)), slimR = easeInOut(prog(t, 2.2, 4.6));
  const thaliIn = popScale(t, 0.3, 0.35);
  // left twin faces right; right twin is mirrored to face left
  const hold = (x) => standing(x, FLOOR - 40, 'hold');
  const pL = hold(230), pR = hold(230);
  const left = bathScale(230, t > 2.4 ? 0.6 : 0) + drawChar(pL, { ...OLD, belly: lerp(116, 106, slimL) }) + (thaliIn > 0 ? thali(pL.wrist.x + 58, pL.wrist.y - 6, 0.5 * thaliIn) : '');
  const right = bathScale(230, t > 2.4 ? 1 : 0) + drawChar(pR, { ...OLD, belly: lerp(116, 94, slimR) }) + (thaliIn > 0 ? thali(pR.wrist.x + 58, pR.wrist.y - 6, 0.5 * thaliIn) : '');
  s += left;
  s += `<g transform="translate(1080,0) scale(-1,1)">${right}</g>`;
  // 12-week calendar between them
  const wk = 1 + Math.floor(11 * easeInOut(prog(t, 0.9, 2.1)));
  s += popG(t, 0.7, 540, 680, calendarCard(540, 680, wk, 0.9));
  s += tag(t, 0.3, 540, 1010, 'SAME DIET', C.ink, 30);
  // two atta packets float off the right twin
  const ta = wt(0, 10) - 0.1;
  for (let i = 0; i < 2; i++) {
    const u = prog(t, ta + i * 0.18, ta + i * 0.18 + 1.3);
    if (u <= 0) continue;
    const x = 800 + i * 96, y = 1040 - 260 * easeOut(u);
    s += attaPacket(x, y, 0.6 + 0.4 * backOut(clamp(u * 3)), 1 - clamp((u - 0.75) * 4));
  }
  s += tag(t, wt(0, 10), 700, 1410, '−2 KG MORE', C.green);
  return camera(t, sc.t0, s);
}
function sceneStudy(t, sc) {
  let s = wallOnly();
  let c = card(80, 490, 920, 900);
  c += rrect(126, 536, 196, 56, 28, C.ink) + txt(224, 574, 'ONE STUDY', 28, 800, '#fff', 'middle', 'letter-spacing="2"');
  c += txt(954, 574, 'Obesity · 2010', 24, 800, C.muted, 'end', 'letter-spacing="1"');
  const t48 = wt(1, 0) - 0.08;
  if (t >= t48) {
    const n = Math.round(48 * easeOut(prog(t, t48, t48 + 0.5)));
    c += txt(126, 728, String(n), 150, 900, C.orange, 'start', 'letter-spacing="-4"');
    c += txt(126 + measure(String(n), 150, 900, -4) + 18, 714, 'adults', 58, 800, C.ink, 'start');
  }
  const tg = wt(2, 0) - 0.05;          // groups appear
  for (let i = 0; i < 48; i++) {
    const ti = sc.t0 + 0.2 + i * 0.012; if (t < ti) continue;
    const col = i % 8, row = Math.floor(i / 8);
    c += personIcon2(196 + col * 98, 806 + row * 62, C.light, 0.5 * (0.4 + 0.6 * popScale(t, ti, 0.3)));
  }
  if (t < tg) {
    c += tag(t, wt(1, 2) - 0.05, 260, 1250, 'AGE 55–75', C.ink, 30, tg);
    c += tag(t, wt(1, 9) - 0.05, 540, 1250, 'LOW-CAL DIET', C.green, 30, tg);
    c += tag(t, wt(1, 9) + 0.25, 800, 1250, '12 WEEKS', C.orange, 30, tg);
  } else {
    // two groups
    const g1 = `<g>` + rrect(126, 1196, 400, 156, 26, '#F3F5F8', `stroke="${C.light}" stroke-width="3"`) +
      personIcon2(190, 1282, '#9AA3AE', 0.8) + txt(250, 1262, 'GROUP 1', 26, 900, C.muted, 'start', 'letter-spacing="2"') +
      txt(250, 1306, 'Diet only', 34, 800, C.ink, 'start') + '</g>';
    const g2 = `<g>` + rrect(554, 1196, 400, 156, 26, '#E7F4FC', `stroke="${WATER}" stroke-width="3"`) +
      personIcon2(618, 1282, WATERD, 0.8) + txt(678, 1262, 'GROUP 2', 26, 900, WATERD, 'start', 'letter-spacing="2"') +
      txt(678, 1306, 'Diet + water', 34, 800, C.ink, 'start') + '</g>';
    c += popG(t, tg, 326, 1274, g1) + popG(t, wt(2, 1) - 0.05, 754, 1274, g2);
    if (t >= wt(2, 4) - 0.1) c += tag(t, wt(2, 4) - 0.1, 754, 1180, '+500 ML BEFORE EVERY MEAL', WATERD, 26);
  }
  const op = fadeIn(t, sc.t0, 0.12), scl = 0.92 + 0.08 * easeOut(prog(t, sc.t0, sc.t0 + 0.35));
  s += `<g opacity="${op.toFixed(3)}" transform="translate(540,940) scale(${scl.toFixed(4)}) translate(-540,-940)">${c}</g>`;
  return s;
}
function sceneGlasses(t, sc) {
  let s = wallOnly();
  const t0 = sc.t0;
  const tilt = 112 * easeInOut(prog(t, t0 + 0.05, t0 + 0.45));
  const pour = prog(t, t0 + 0.4, t0 + 1.35);
  s += bottle(400, 700, tilt, 0.9 * (1 - pour * 0.95), 1.0);
  // water stream into the two glasses
  if (pour > 0 && pour < 1) {
    const mx = 400 + Math.sin(tilt * Math.PI / 180) * 190, my = 700 - Math.cos(tilt * Math.PI / 180) * 190;
    const target = pour < 0.5 ? 600 : 760;
    s += `<path d="M ${f1(mx)} ${f1(my)} Q ${f1(target - 30)} ${f1(my - 10)} ${f1(target)} 900" fill="none" stroke="${WATER}" stroke-width="16" stroke-linecap="round" opacity=".9"/>`;
  }
  s += glass(600, 1010, 200, clamp(pour * 2) * 0.9, 1.0) + glass(760, 1010, 200, clamp(pour * 2 - 1) * 0.9, 1.0);
  s += tag(t, wt(3, 2) - 0.05, 680, 1080, '500 ML = 2 GLASSES', WATERD, 30);
  const meals = ['BREAKFAST', 'LUNCH', 'DINNER'];
  meals.forEach((m, i) => {
    const ti = wt(3, 4) - 0.1 + i * 0.16;
    const cx = 220 + i * 320;
    const inner = card(cx - 140, 1150, 280, 200, 30) + txt(cx, 1200, m, 26, 900, C.muted, 'middle', 'letter-spacing="2"') +
      glass(cx - 42, 1326, 100, 0.9, 0.62) + glass(cx + 42, 1326, 100, 0.9, 0.62);
    s += popG(t, ti, cx, 1250, inner);
  });
  s += tag(t, wt(3, 7) - 0.05, 540, 1420, '= 1.5 L A DAY', C.ink, 36);
  return camera(t, sc.t0, s);
}
function sceneKcal(t, sc) {
  let s = wallOnly();
  s += tag(t, sc.t0 + 0.05, 540, 560, 'LAB TEST MEAL', C.ink, 32);
  if (t > sc.t0 + 0.15) s += txt(540, 640, '30 min after 500 ml of water', 32, 700, C.muted, 'middle');
  const base = 1240, maxH = 470;
  const bars = [
    { x: 300, label: 'NO WATER', val: 541, col: '#9AA3AE', t0: wt(4, 1) - 0.1 },
    { x: 780, label: 'WATER FIRST', val: 498, col: WATERD, t0: wt(4, 4) - 0.1 },
  ];
  bars.forEach(b => {
    const u = easeOut(prog(t, b.t0, b.t0 + 0.7));
    const h = maxH * b.val / 541 * u;
    s += rrect(b.x - 110, base - h, 220, h + 12, 26, b.col);
    if (u > 0) s += txt(b.x, base - h - 26, String(Math.round(b.val * u)), 66, 900, C.ink, 'middle') +
      txt(b.x, base - h - 26 + 0, '', 10, 400, C.ink);
    s += txt(b.x, base + 66, b.label, 30, 900, b.col === '#9AA3AE' ? C.muted : WATERD, 'middle', 'letter-spacing="2"');
    if (u > 0) s += txt(b.x, base - h + 56, 'kcal', 30, 800, '#FFFFFF', 'middle');
  });
  // gap bracket
  const tGap = wt(4, 11) - 0.1;
  if (t >= tGap) {
    const yA = base - maxH, yB = base - maxH * 498 / 541, a = fadeIn(t, tGap, 0.2);
    s += `<g opacity="${a.toFixed(3)}"><line x1="410" y1="${f1(yA)}" x2="890" y2="${f1(yA)}" stroke="${C.orange}" stroke-width="5" stroke-dasharray="14 10"/>` +
      line(P(910, yA), P(910, yB), 6, C.orange) + line(P(898, yA), P(922, yA), 6, C.orange) + line(P(898, yB), P(922, yB), 6, C.orange) + '</g>';
    s += tag(t, tGap + 0.05, 540, 706, '−43 KCAL', C.orange, 44);
  }
  return camera(t, sc.t0, s);
}
function sceneGhee(t, sc) {
  let s = wallOnly();
  // plate with a roti
  s += `<ellipse cx="540" cy="1150" rx="300" ry="70" fill="#000" opacity=".07"/>`;
  s += `<ellipse cx="540" cy="1120" rx="290" ry="96" fill="${STEELD}"/><ellipse cx="540" cy="1110" rx="270" ry="84" fill="${STEEL}"/>`;
  s += `<ellipse cx="540" cy="1100" rx="190" ry="62" fill="#E2B877"/>`;
  [[480, 1090], [600, 1110], [560, 1075], [500, 1120], [640, 1092]].forEach(([x, y]) => s += `<ellipse cx="${x}" cy="${y}" rx="9" ry="5" fill="#B9874C"/>`);
  // spoon tilts, ghee drop falls
  const tilt = -28 * easeInOut(prog(t, sc.t0 + 0.15, sc.t0 + 0.55));
  s += `<g transform="translate(600,760) rotate(${tilt.toFixed(1)})">` + rrect(40, -12, 300, 24, 12, '#C3CBD5') +
    `<ellipse cx="0" cy="0" rx="78" ry="44" fill="#C3CBD5"/><ellipse cx="0" cy="-4" rx="64" ry="32" fill="#F5C542"/><ellipse cx="-14" cy="-14" rx="20" ry="9" fill="#FFE59A"/></g>`;
  const td = sc.t0 + 0.55, u = prog(t, td, td + 0.55);
  if (u > 0 && u < 1) s += `<ellipse cx="560" cy="${f1(lerp(800, 1090, u * u))}" rx="16" ry="22" fill="#F5C542"/>`;
  if (u >= 1) {
    const g = fadeIn(t, td + 0.55, 0.2);
    s += `<g opacity="${g.toFixed(3)}"><ellipse cx="560" cy="1094" rx="70" ry="22" fill="#F5C542" opacity=".75"/><ellipse cx="540" cy="1088" rx="22" ry="6" fill="#FFF1B8"/></g>`;
  }
  s += tag(t, wt(5, 1) - 0.05, 540, 1300, '≈ 1 TSP GHEE', '#C8961B', 44);
  if (t > wt(5, 3)) s += txt(540, 1395, '≈ 43 kcal', 36, 800, C.muted, 'middle');
  return camera(t, sc.t0, s);
}
function sceneTwist(t, sc) {
  let s = background();
  const a = 'BUT AT', b = '30?', size = 120;
  const wa = measure(a, size, 900), wb = measure(b, size, 900), gap = 28, pad = 24;
  const x0 = 540 - (wa + gap + wb + 2 * pad) / 2, y = 476;
  const ttl = txt(x0, y + 42, a, size, 900, C.ink, 'start', 'letter-spacing="-2"') + rrect(x0 + wa + gap, y - 80, wb + 2 * pad, 160, 26, C.yellow) +
    txt(x0 + wa + gap + pad, y + 42, b, size, 900, C.ink, 'start', 'letter-spacing="-2"');
  s += popG(t, sc.t0 + 0.02, 540, y, ttl, 0.36);
  const p = standing(470, FLOOR, 'hold');
  s += drawChar(p, { face: 'wow' }) + glass(p.wrist.x + 40, p.wrist.y + 40, 120, 0.85, 0.7);
  const bob = 10 * Math.sin((t - sc.t0) * 7);
  if (t > sc.t0 + 0.25) s += txt(p.headC.x + 130, p.headC.y + 10 + bob, '?', 130, 900, C.orange, 'middle');
  return camera(t, sc.t0, s);
}
function sceneAll55(t, sc) {
  let s = wallOnly();
  let c = card(80, 520, 920, 820);
  c += rrect(126, 566, 248, 56, 28, C.ink) + txt(250, 604, 'IN THIS TRIAL', 28, 800, '#fff', 'middle', 'letter-spacing="2"');
  const tg = wt(7, 5) - 0.1;
  for (let i = 0; i < 48; i++) {
    const col = i % 8, row = Math.floor(i / 8);
    const grey = t >= tg + (i % 8) * 0.02;
    c += personIcon2(196 + col * 98, 760 + row * 86, grey ? '#9AA3AE' : C.light, 0.62, grey ? '#E8EBEF' : null);
  }
  s += c;
  const st = wt(7, 5) - 0.05;
  if (t >= st) {
    const u = clamp((t - st) / 0.22), scl = lerp(1.9, 1, easeOut(u)), op = clamp(u * 2);
    s += `<g opacity="${op.toFixed(3)}" transform="translate(540,1010) rotate(-12) scale(${scl.toFixed(3)})">` +
      rrect(-230, -90, 460, 180, 26, 'none', `stroke="${C.red}" stroke-width="14"`) + txt(0, 40, 'ALL 55+', 112, 900, C.red, 'middle', 'letter-spacing="2"') + '</g>';
  }
  return camera(t, sc.t0, s);
}
function scenePlates(t, sc) {
  let s = wallOnly();
  s += tag(t, sc.t0 + 0.05, 540, 556, 'SAME LAB · EARLIER STUDY', C.ink, 28);
  const cols = [
    { x: 290, label: 'OLDER', hair: OLD.hair, shrinkT: wt(8, 8) - 0.05, ok: true },
    { x: 790, label: 'YOUNGER', hair: C.hair, shrinkT: null, ok: false, okT: wt(8, 11) - 0.05 },
  ];
  cols.forEach((cl, i) => {
    s += card(cl.x - 230, 620, 460, 720, 36);
    const head = drawHead(P(cl.x, 760), 0, 'smile', 1.15, cl.hair);
    s += i === 1 ? `<g transform="translate(${2 * cl.x},0) scale(-1,1)">${head}</g>` : head;
    s += tag(t, sc.t0 + 0.15 + i * 0.1, cl.x, 880, cl.label + ' ADULTS', i === 0 ? C.ink : C.muted, 28);
    let k = 1;
    if (cl.shrinkT != null) k = lerp(1, 0.68, easeInOut(prog(t, cl.shrinkT, cl.shrinkT + 0.6)));
    s += thali(cl.x - 30, 1110, 0.95 * k) + glass(cl.x + 150, 1210, 150, 0.85, 0.7);
    const bt = cl.ok ? cl.shrinkT + 0.4 : cl.okT;
    if (t >= bt) s += checkBadge(cl.x + 120, 990, popScale(t, bt, 0.3), cl.ok);
  });
  if (t > sc.t0 + 0.3) s += txt(540, 1395, 'Van Walleghen et al., Obesity 2007', 26, 700, C.muted, 'middle');
  return camera(t, sc.t0, s);
}
function scenePhone(t, sc) {
  let s = wallOnly();
  s += tag(t, wt(9, 12) - 0.05, 540, 470, 'EASY ADD-ON', C.green, 36);
  // phone
  const slide = 1 - easeOut(prog(t, sc.t0, sc.t0 + 0.35));
  let ph = `<g filter="url(#shadow)">` + rrect(290, 520, 500, 860, 64, '#1B1F26') + '</g>' + rrect(310, 540, 460, 820, 48, '#F4F6F9');
  ph += rrect(470, 552, 140, 26, 13, '#1B1F26');
  ph += rrect(310, 590, 460, 110, 0, '#FFFFFF') + personIcon2(372, 664, '#9AA3AE', 0.62, '#E8EBEF') + personIcon2(410, 664, '#B7BFC9', 0.62, '#E8EBEF');
  ph += txt(452, 648, 'Mummy-Papa', 34, 900, C.ink, 'start') + txt(452, 684, 'family', 22, 700, C.muted, 'start');
  // message bubble
  const tb = sc.t0 + 0.35;
  if (t >= tb) {
    const u = easeOut(prog(t, tb, tb + 0.3));
    let b = rrect(360, 760, 380, 430, 30, '#DCF5E8') + txt(390, 812, 'Water before meals', 30, 900, C.ink, 'start') + txt(390, 852, '2 glasses (500 ml) each time', 24, 700, C.muted, 'start');
    ['Breakfast', 'Lunch', 'Dinner'].forEach((m, i) => {
      const ty = 930 + i * 80, tt = wt(9, 6) - 0.1 + i * 0.22;
      b += rrect(390, ty - 40, 320, 64, 18, '#FFFFFF') + txt(414, ty + 2, m, 30, 800, C.ink, 'start');
      b += glass(612, ty + 14, 44, 0.85, 0.36) + glass(646, ty + 14, 44, 0.85, 0.36);
      if (t >= tt) b += checkBadge(690, ty - 8, 0.42 * popScale(t, tt, 0.25), true);
    });
    b += txt(724, 1176, 'Sent ✓✓', 20, 700, '#4C9F70', 'end');
    ph += `<g opacity="${u.toFixed(3)}" transform="translate(0,${f1(40 * (1 - u))})">${b}</g>`;
  }
  ph += rrect(330, 1250, 420, 80, 40, '#FFFFFF') + txt(364, 1300, 'Message', 28, 700, '#AEB4BE', 'start') + circ(712, 1290, 30, C.green) +
    `<path d="M 700 1290 L 724 1290 M 714 1280 L 724 1290 L 714 1300" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<g transform="translate(0,${f1(120 * slide)})" opacity="${(1 - slide).toFixed(3)}">${ph}</g>`;
  if (t > sc.t0 + 0.6) s += txt(540, 1430, 'Fluid limit from their doctor? Follow that.', 30, 800, C.muted, 'middle');
  return camera(t, sc.t0, s);
}
function sceneBalance(t, sc) {
  let s = background();
  const tilt = -12 * easeInOut(prog(t, wt(10, 3) - 0.1, wt(10, 3) + 0.6)) + (t > wt(10, 3) + 0.6 ? 1.2 * Math.sin((t - wt(10, 3) - 0.6) * 5) * Math.exp(-(t - wt(10, 3) - 0.6) * 2) : 0);
  const pv = P(540, 760), L = 300, a = tilt * Math.PI / 180;
  const endL = P(pv.x - L * Math.cos(a), pv.y - L * Math.sin(a)), endR = P(pv.x + L * Math.cos(a), pv.y + L * Math.sin(a));
  // stand
  s += rrect(470, FLOOR - 30, 140, 34, 14, '#4B5562') + line(P(540, FLOOR - 20), pv, 22, '#5B6472');
  // pans hang vertically from beam ends
  const pan = (e, inner) => line(e, P(e.x - 90, e.y + 230), 4, '#8A93A0') + line(e, P(e.x + 90, e.y + 230), 4, '#8A93A0') +
    `<path d="M ${f1(e.x - 120)} ${f1(e.y + 230)} Q ${f1(e.x)} ${f1(e.y + 300)} ${f1(e.x + 120)} ${f1(e.y + 230)} Z" fill="#C3CBD5"/>` + inner;
  s += pan(endL, thali(endL.x, endL.y + 200, 0.55));
  s += pan(endR, glass(endR.x, endR.y + 232, 150, 0.85, 0.75));
  s += line(endL, endR, 18, '#4B5562') + circ(pv.x, pv.y, 20, C.yellow) + circ(pv.x, pv.y, 8, '#4B5562');
  s += tag(t, wt(10, 3) - 0.05, endL.x, endL.y - 70, 'PLATE', C.orange, 32) + tag(t, wt(10, 9) - 0.05, endR.x, endR.y - 70, 'GLASS', WATERD, 32);
  s += tag(t, wt(10, 9) + 0.15, 540, 1410, 'PLATE > GLASS', C.ink, 40);
  return camera(t, sc.t0, s);
}
function sceneEnd(t, sc) {
  let s = background();
  const p = standing(250, FLOOR, 'wave', 18 * Math.sin((t - sc.t0) * 9));
  s += drawChar(p, { face: 'smile' });
  const b = popScale(t, wt(11, 0) - 0.05, 0.4);
  if (b > 0) s += bookmark(720, 690, b, C.orange) + `<g opacity="${clamp(b).toFixed(3)}">` + txt(720, 870, 'SAVE THIS', 46, 900, C.ink, 'middle', 'letter-spacing="3"') + '</g>';
  const q = popScale(t, wt(11, 5) - 0.1, 0.4);
  if (q > 0) {
    let pc = `<g filter="url(#shadow)">` + rrect(-260, -170, 520, 340, 36, '#FFFFFF') + '</g>' +
      txt(0, -100, 'WATER BEFORE MEALS', 30, 900, C.muted, 'middle', 'letter-spacing="2"') + txt(0, -60, 'OR AFTER?', 30, 900, C.muted, 'middle', 'letter-spacing="2"');
    const bt = (x, label, col, t0) => t >= t0 ? `<g transform="translate(${x},40) scale(${(0.6 + 0.4 * popScale(t, t0, 0.3)).toFixed(3)})">` + rrect(-110, -50, 220, 100, 50, col) + txt(0, 14, label, 38, 900, '#fff') + '</g>' : '';
    pc += bt(-122, 'BEFORE', WATERD, wt(11, 6) - 0.05) + bt(122, 'AFTER', C.orange, wt(11, 9) - 0.05);
    pc += txt(0, 138, 'COMMENT BELOW', 24, 800, C.ink, 'middle', 'letter-spacing="2"');
    s += `<g transform="translate(720,1110) scale(${q.toFixed(3)})">${pc}</g>`;
  }
  const tf = wt(11, 9) + 0.2;
  if (t >= tf) {
    const handle = '@transform.withpratik', shown = typed(t, tf + 0.25, handle, 24);
    const size = 46, wF = measure('FOLLOW', size, 900) + 36, wH = measure(handle, size, 900), gap = 18;
    const x0 = 540 - (wF + gap + wH) / 2, y = 1420, sc2 = 0.6 + 0.4 * popScale(t, tf, 0.3);
    s += `<g transform="translate(${f1(x0 + wF / 2)},${y}) scale(${sc2.toFixed(3)}) translate(${f1(-(x0 + wF / 2))},${-y})">` + rrect(x0, y - 44, wF, 76, 38, C.yellow) + txt(x0 + wF / 2, y + 12, 'FOLLOW', size, 900, C.ink, 'middle') + '</g>';
    s += txt(x0 + wF + gap, y + 12, shown, size, 900, C.ink, 'start');
  }
  return camera(t, sc.t0, s, 540, 1000);
}
function hookTitle(t) {
  const t1 = 4.5; if (t > t1 + 0.3) return '';
  const op = 1 - fadeIn(t, t1, 0.3), sc = 0.96 + 0.04 * easeOut(clamp(t / 0.3));
  const a = 'WATER', b = 'BEFORE MEALS?', size = 64;
  const wa = measure(a, size, 900), wb = measure(b, size, 900), gap = 22, pad = 18;
  const total = wa + 2 * pad + gap + wb, x0 = 540 - total / 2, y = 470;
  return `<g opacity="${op.toFixed(3)}" transform="translate(540,${y}) scale(${sc.toFixed(4)}) translate(-540,${-y})">` +
    rrect(x0, y - 50, wa + 2 * pad, 98, 18, C.yellow) + txt(x0 + pad, y + 26, a, size, 900, C.ink, 'start', 'letter-spacing="-1"') +
    txt(x0 + wa + 2 * pad + gap, y + 26, b, size, 900, C.ink, 'start', 'letter-spacing="-1"') + '</g>';
}
function typed(t, t0, str, cps = 22) { const n = Math.floor(clamp((t - t0) * cps, 0, str.length)); return str.slice(0, n); }
window.renderCover = function () {
  let s = DEFS + `<rect width="1080" height="1920" fill="#0B0B0C"/>`;
  s += txt(540, 400, 'WATER BEFORE', 104, 900, '#FFFFFF', 'middle', 'letter-spacing="-2"');
  const wb = measure('MEALS?', 140, 900) + 60;
  s += rrect(540 - wb / 2, 450, wb, 170, 28, C.yellow) + txt(540, 585, 'MEALS?', 140, 900, '#0B0B0C', 'middle', 'letter-spacing="-3"');
  s += txt(540, 720, 'THE SCIENCE IN 45 SECONDS', 40, 800, '#F8C83D', 'middle', 'letter-spacing="3"');
  let stage = wallOnly() + bottle(400, 720, 40, 0.6, 1.0) + glass(600, 1010, 200, 0.9, 1.0) + glass(760, 1010, 200, 0.9, 1.0) + thali(560, 1150, 0.8);
  s += `<defs><clipPath id="cv"><rect x="70" y="790" width="940" height="760" rx="44"/></clipPath></defs>`;
  s += `<g clip-path="url(#cv)"><g transform="translate(70,790) scale(0.94) translate(-60,-500)">${stage}</g></g>`;
  const hw = measure('@transform.withpratik', 40, 800) + 60;
  s += rrect(540 - hw / 2, 1590, hw, 74, 37, '#1E2228') + txt(540, 1639, '@transform.withpratik', 40, 800, '#FFFFFF', 'middle');
  document.getElementById('svg').innerHTML = s;
  document.getElementById('cap').innerHTML = '';
  return true;
};
function renderSVG(t) {
  const sc = SC.find(s => t >= s.t0 && t < s.t1) || SC[SC.length - 1];
  let s = DEFS;
  switch (sc.name) {
    case 'scales': s += sceneScales(t, sc); break;
    case 'study': s += sceneStudy(t, sc); break;
    case 'glasses': s += sceneGlasses(t, sc); break;
    case 'kcal': s += sceneKcal(t, sc); break;
    case 'ghee': s += sceneGhee(t, sc); break;
    case 'twist': s += sceneTwist(t, sc); break;
    case 'all55': s += sceneAll55(t, sc); break;
    case 'plates': s += scenePlates(t, sc); break;
    case 'phone': s += scenePhone(t, sc); break;
    case 'balance': s += sceneBalance(t, sc); break;
    case 'end': s += sceneEnd(t, sc); break;
  }
  s += hookTitle(t);
  if (sc.name !== 'end') s += watermark(t);
  return s;
}
function renderCaption(t) {
  const el = document.getElementById('cap');
  const c = CHUNKS.find(c => t >= c.t0 - 0.06 && t < c.t1 - 0.06);
  if (!c) { el.innerHTML = ''; return; }
  const age = c === CHUNKS[0] ? 1 : t - (c.t0 - 0.06);
  const sc = 0.9 + 0.1 * backOut(clamp(age / 0.2)), op = clamp(age / 0.08);
  let h = `<div class="pill" style="transform:scale(${sc.toFixed(3)});opacity:${op.toFixed(3)}">`;
  const groups = [];
  for (const w of c.words) { const last = groups[groups.length - 1]; if (w.key && last && last.key) last.words.push(w); else groups.push({ key: w.key, words: [w] }); }
  for (const g of groups) {
    if (g.key) { const on = t >= g.words[0].t0 - 0.03; h += `<span class="w key${on ? ' on' : ''}">${g.words.map(w => w.raw).join(' ')}</span>`; }
    else for (const w of g.words) h += `<span class="w${t >= w.t0 - 0.03 ? ' on' : ''}">${w.raw}</span>`;
  }
  el.innerHTML = h + '</div>';
}
window.render = function (t) { document.getElementById('svg').innerHTML = renderSVG(t); renderCaption(t); return true; };
window.SCENES = SC.map(s => ({ name: s.name, t0: s.t0, t1: s.t1 }));
window.TOTAL = TOTAL;
window.WORDS = LINES.map(L => L.words.map(w => [w.raw, +w.t0.toFixed(3)]));
render(0.5);
