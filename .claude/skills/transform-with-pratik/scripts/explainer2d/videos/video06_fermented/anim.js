// Transform with Pratik — animated explainer engine (Video 06: fermented food and your gut)
// render(t) draws the frame at time t (seconds). Everything is deterministic.

const W = 1080, H = 1920, FLOOR = 1330, TOTAL = 48.4;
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
  { s: 0.000000, d: 4.675918, chunks: ["Can *fermented *foods", "like curd", "and buttermilk", "actually lower", "*inflammation?"] },
  { s: 4.675918, d: 6.687347, chunks: ["Stanford researchers", "gave *36 healthy adults", "either *fermented *food", "or extra fibre", "for *10 *weeks."] },
  { s: 11.363265, d: 3.552653, chunks: ["The fermented group", "built up to about", "*6 *servings *a *day."] },
  { s: 14.915918, d: 4.675918, chunks: ["*1 *serving is roughly", "a small bowl of *curd", "or a glass", "of *buttermilk."] },
  { s: 19.591837, d: 3.317551, chunks: ["Their *gut *bacteria", "grew steadily", "*more *diverse."] },
  { s: 22.909388, d: 3.709388, chunks: ["And *19", "*inflammation *markers", "in their blood", "*went *down."] },
  { s: 26.618776, d: 2.037551, chunks: ["But didn't *fibre", "do the same?"] },
  { s: 28.656327, d: 4.597551, chunks: ["Fibre *doubled,", "yet gut diversity", "*didn't *budge", "in those 10 weeks."] },
  { s: 33.253878, d: 5.146122, chunks: ["It's *one *small *study,", "so keep your", "*dal *and *sabzi", "and *add *fermented *food."] },
  { s: 38.400000, d: 4.911020, chunks: ["Start with", "*plain *curd at lunch,", "and add homemade *kanji", "or *buttermilk later."] },
  { s: 43.311020, d: 4.048980, chunks: ["*Save this,", "and tell me", "how many servings", "you already have", "a day."] },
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
// Video 06 — Fermented food and your gut (Wastyk et al., Cell 2021)
// =====================================================================
const WATER = '#7CC7F2', WATERD = '#3FA3DE', STEEL = '#D5DBE2', STEELD = '#AEB7C2';
const CURD = '#FFFDF7', CHAAS = '#EFE9D8', CHAAST = '#FBF8EE', KANJI = '#9E1F52', KANJIL = '#C83A72', CARROT = '#F28C28';
const FERM = C.orange, FIB = C.green;
const MIC = ['#2F6FED', '#17A46B', '#FF6B1A', '#F8C83D', '#9B5DE5', '#E5484D', '#12B5CB'];
const T = LINES.map(L => L.s);
const SC = [
  { name: 'hook', t0: 0, t1: T[1] + 0.02 },
  { name: 'study', t0: T[1] + 0.02, t1: T[2] + 0.02 },
  { name: 'servings', t0: T[2] + 0.02, t1: T[3] + 0.02 },
  { name: 'serving', t0: T[3] + 0.02, t1: T[4] + 0.02 },
  { name: 'microbes', t0: T[4] + 0.02, t1: T[5] + 0.02 },
  { name: 'markers', t0: T[5] + 0.02, t1: T[6] + 0.02 },
  { name: 'but', t0: T[6] + 0.02, t1: T[7] + 0.02 },
  { name: 'fibre', t0: T[7] + 0.02, t1: T[8] + 0.02 },
  { name: 'keepadd', t0: T[8] + 0.02, t1: T[9] + 0.02 },
  { name: 'steps', t0: T[9] + 0.02, t1: T[10] + 0.02 },
  { name: 'end', t0: T[10] + 0.02, t1: TOTAL },
];
const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

// ---------- props ----------
function thali(cx, cy, sc = 1) {
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">`;
  s += `<ellipse cx="0" cy="8" rx="128" ry="34" fill="#000" opacity=".08"/>`;
  s += circ(0, 0, 120, STEELD) + circ(0, 0, 110, STEEL) + circ(0, 0, 96, '#E9EDF2');
  s += circ(-46, -34, 30, STEELD) + circ(-46, -34, 25, '#F2B33D');          // dal
  s += circ(8, -52, 28, STEELD) + circ(8, -52, 23, '#6DB65B');              // sabzi
  s += circ(56, -18, 27, STEELD) + circ(56, -18, 22, '#8FBF4D');            // salad
  s += `<ellipse cx="-22" cy="40" rx="48" ry="30" fill="#FFFDF5"/>`;        // rice
  s += circ(40, 42, 40, '#E2B877') + circ(28, 34, 4, '#B9874C') + circ(52, 48, 3.5, '#B9874C') + circ(40, 56, 3, '#B9874C'); // roti
  return s + '</g>';
}
function glassC(cx, bottomY, h, level, sc = 1, col = WATER, top = '#B6E2FA') {
  const w2 = 64 * sc, w1 = 50 * sc, hh = h * sc, tp = bottomY - hh;
  const lx = lv => lerp(w1, w2, lv);
  let s = '';
  const wl = clamp(level);
  if (wl > 0) {
    const wy = bottomY - hh * 0.92 * wl, ww = lx(0.92 * wl);
    s += `<path d="M ${f1(cx - w1 + 6 * sc)} ${f1(bottomY - 8 * sc)} L ${f1(cx - ww + 6 * sc)} ${f1(wy)} L ${f1(cx + ww - 6 * sc)} ${f1(wy)} L ${f1(cx + w1 - 6 * sc)} ${f1(bottomY - 8 * sc)} Z" fill="${col}"/>`;
    s += `<ellipse cx="${f1(cx)}" cy="${f1(wy)}" rx="${f1(ww - 6 * sc)}" ry="${f1(7 * sc)}" fill="${top}"/>`;
    if (col === CHAAS) [[-16, 3], [10, -2], [24, 4], [-2, 6]].forEach(([dx, dy]) => s += circ(cx + dx * sc, wy + dy * sc, 3.2 * sc, '#5FA84E'));
  }
  s += `<path d="M ${f1(cx - w2)} ${f1(tp)} L ${f1(cx - w1)} ${f1(bottomY)} L ${f1(cx + w1)} ${f1(bottomY)} L ${f1(cx + w2)} ${f1(tp)}" fill="none" stroke="#9FB3C6" stroke-width="${f1(6 * sc)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += line(P(cx - w2 + 16 * sc, tp + 16 * sc), P(cx - w1 + 14 * sc, bottomY - 24 * sc), 5 * sc, '#FFFFFF', 'opacity=".75"');
  return s;
}
const chaas = (cx, bottomY, h, sc = 1) => glassC(cx, bottomY, h, 0.85, sc, CHAAS, CHAAST);
function katori(cx, cy, sc = 1) {   // steel bowl of curd; (cx, cy) = centre of the rim
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">`;
  s += `<ellipse cx="0" cy="80" rx="80" ry="13" fill="#000" opacity=".08"/>`;
  s += `<path d="M -98 0 Q -94 74 0 80 Q 94 74 98 0 Z" fill="${STEELD}"/>`;
  s += `<path d="M -80 14 Q -74 58 -14 66" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity=".5"/>`;
  s += `<ellipse cx="0" cy="0" rx="98" ry="23" fill="${STEEL}"/>`;
  s += `<ellipse cx="0" cy="3" rx="86" ry="17" fill="${CURD}" stroke="#E6DFCF" stroke-width="2"/>`;
  s += `<ellipse cx="-24" cy="-1" rx="30" ry="6" fill="#FFFFFF"/>`;
  return s + '</g>';
}
function kanjiJar(cx, bottomY, sc = 1) {
  let s = `<g transform="translate(${f1(cx)},${f1(bottomY)}) scale(${sc.toFixed(3)})">`;
  s += `<ellipse cx="0" cy="4" rx="76" ry="12" fill="#000" opacity=".08"/>`;
  s += rrect(-66, -200, 132, 200, 26, '#EEF5F8');
  s += rrect(-58, -160, 116, 152, 20, KANJI);
  [[-30, -150, 8], [-6, -168, -6], [22, -154, 10]].forEach(([x, y, a]) => s += `<g transform="translate(${x},${y}) rotate(${a})">` + rrect(-7, 0, 14, 128, 7, CARROT, 'opacity=".9"') + '</g>');
  s += rrect(-58, -160, 116, 14, 7, KANJIL);
  s += rrect(-66, -200, 132, 200, 26, 'none', 'stroke="#9FB3C6" stroke-width="6"');
  s += rrect(-72, -226, 144, 34, 12, '#D9473E') + rrect(-72, -226, 144, 10, 5, '#F06A5E');
  s += line(P(-44, -180), P(-44, -40), 6, '#FFFFFF', 'opacity=".5"');
  return s + '</g>';
}
function microbe(kind, x, y, sc, col, ang) {
  let s = `<g transform="translate(${f1(x)},${f1(y)}) rotate(${ang.toFixed(0)}) scale(${sc.toFixed(3)})">`;
  if (kind === 0) s += rrect(-32, -13, 64, 26, 13, col) + circ(-14, 0, 3.5, '#fff', 'opacity=".7"') + circ(8, 0, 3.5, '#fff', 'opacity=".7"');
  else if (kind === 1) s += circ(0, 0, 17, col) + circ(-5, -6, 4.5, '#fff', 'opacity=".6"');
  else if (kind === 2) s += circ(-12, 0, 13, col) + circ(12, 0, 13, col);
  else if (kind === 3) s += `<path d="M -32 0 C -24 -15 -15 -15 -7 0 S 9 15 17 0 S 30 -11 36 -4" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>`;
  else s += `<ellipse cx="0" cy="0" rx="27" ry="17" fill="${col}"/>` + line(P(24, -2), P(46, -10), 4, col) + line(P(24, 4), P(46, 12), 4, col) + circ(-8, -4, 4, '#fff', 'opacity=".6"');
  return s + '</g>';
}
function flame(x, y, sc, op = 1) {
  return `<g opacity="${clamp(op).toFixed(3)}" transform="translate(${f1(x)},${f1(y)}) scale(${sc.toFixed(3)})">` +
    `<path d="M 0 -48 C 20 -24 32 -8 32 12 C 32 32 17 46 0 46 C -17 46 -32 32 -32 12 C -32 -6 -20 -16 -13 -32 C -9 -19 -3 -15 4 -13 C 6 -25 2 -38 0 -48 Z" fill="${C.red}"/>` +
    `<path d="M 0 2 C 9 12 15 18 15 28 C 15 38 9 44 0 44 C -9 44 -15 38 -15 28 C -15 18 -7 12 0 2 Z" fill="#FFB36B"/></g>`;
}
function bloodDrop(x, y, sc) {
  return `<g transform="translate(${f1(x)},${f1(y)}) scale(${sc.toFixed(3)})"><path d="M 0 -72 C 23 -41 48 -12 48 17 C 48 46 27 66 0 66 C -27 66 -48 46 -48 17 C -48 -12 -23 -41 0 -72 Z" fill="${C.red}"/>` +
    `<ellipse cx="-17" cy="16" rx="9" ry="17" fill="#fff" opacity=".45"/></g>`;
}
function sunIcon(x, y, r) {
  let s = circ(x, y, r, C.yellow);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += line(P(x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9)), P(x + Math.cos(a) * (r + 20), y + Math.sin(a) * (r + 20)), 6, C.yellow); }
  return s;
}
function moonIcon(x, y, r) {
  return `<path d="M ${f1(x + r * 0.35)} ${f1(y - r)} A ${r} ${r} 0 1 0 ${f1(x + r * 0.35)} ${f1(y + r)} A ${f1(r * 0.78)} ${f1(r * 0.78)} 0 1 1 ${f1(x + r * 0.35)} ${f1(y - r)} Z" fill="#6C7A96"/>`;
}
function card(x, y, w, h, r = 40) { return `<g filter="url(#shadow)">` + rrect(x, y, w, h, r, '#FFFFFF') + `</g>`; }
function personIcon2(cx, cy, col, sc = 1) {
  return `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` + circ(0, -30, 20, col) +
    `<path d="M -32 26 C -32 -2 -16 -8 0 -8 C 16 -8 32 -2 32 26 Z" fill="${col}"/></g>`;
}
function checkBadge(cx, cy, sc, ok) {
  const col = ok ? C.green : C.red;
  let s = `<g transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)})">` + circ(0, 0, 44, col);
  s += ok ? `<path d="M -20 2 L -6 16 L 22 -14" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`
    : line(P(-16, -16), P(16, 16), 10, '#fff') + line(P(16, -16), P(-16, 16), 10, '#fff');
  return s + '</g>';
}
function popG(t, t0, cx, cy, inner, dur = 0.32) {
  if (t < t0) return '';
  const sc = 0.55 + 0.45 * popScale(t, t0, dur), op = fadeIn(t, t0, 0.1);
  return `<g opacity="${op.toFixed(3)}" transform="translate(${f1(cx)},${f1(cy)}) scale(${sc.toFixed(3)}) translate(${f1(-cx)},${f1(-cy)})">${inner}</g>`;
}
function cardIn(t, t0, inner, cy = 940) {
  const op = fadeIn(t, t0, 0.12), scl = 0.92 + 0.08 * easeOut(prog(t, t0, t0 + 0.35));
  return `<g opacity="${op.toFixed(3)}" transform="translate(540,${cy}) scale(${scl.toFixed(4)}) translate(-540,${-cy})">${inner}</g>`;
}
function wallOnly() { return `<rect width="1080" height="1920" fill="${C.wall}"/><rect width="1080" height="1920" fill="url(#dots)"/>`; }
function bigTitle(t, t0, a, b, y, size = 120) {   // "A [B]" with B on a yellow block
  const wa = measure(a, size, 900), wb = measure(b, size, 900), gap = 28, pad = 24;
  const x0 = 540 - (wa + gap + wb + 2 * pad) / 2;
  const ttl = txt(x0, y + size * 0.35, a, size, 900, C.ink, 'start', 'letter-spacing="-2"') + rrect(x0 + wa + gap, y - size * 0.66, wb + 2 * pad, size * 1.33, 26, C.yellow) +
    txt(x0 + wa + gap + pad, y + size * 0.35, b, size, 900, C.ink, 'start', 'letter-spacing="-2"');
  return popG(t, t0, 540, y, ttl, 0.36);
}

// ---------- scenes ----------
function sceneHook(t, sc) {
  let s = background();
  const p = standing(300, FLOOR, 'hold');
  s += drawChar(p, { face: 'smile' });
  const kIn = popScale(t, 0.3, 0.35);
  if (kIn > 0) s += katori(p.wrist.x + 62, p.wrist.y - 12, 0.6 * kIn);
  // little counter with buttermilk and kanji
  s += rrect(610, 1110, 420, 26, 10, C.wood) + rrect(630, 1136, 380, 194, 0, '#E6D6C1') + rrect(630, 1136, 380, 10, 0, '#D5C1A6');
  s += popG(t, wt(0, 6) - 0.12, 720, 1040, chaas(720, 1108, 150, 0.95));
  s += popG(t, wt(0, 4) - 0.12, 900, 1010, kanjiJar(900, 1108, 0.78));
  // inflammation: flames that calm down on "lower inflammation?"
  const calm = easeInOut(prog(t, wt(0, 8) - 0.05, wt(0, 9) + 0.5));
  const glowA = (1 - calm) * popScale(t, 0.15, 0.3);
  if (glowA > 0.02) s += circ(312, 905, 120, C.red, `opacity="${(0.16 * glowA).toFixed(3)}"`) + circ(312, 905, 70, C.red, `opacity="${(0.12 * glowA).toFixed(3)}"`);
  [[282, 952, 0.66], [345, 972, 0.52], [288, 826, 0.52]].forEach(([x, y, k], i) => {
    const flick = 1 + 0.08 * Math.sin(t * 13 + i * 2.1);
    const sz = k * flick * (1 - 0.8 * calm) * popScale(t, 0.15 + i * 0.09, 0.3);
    if (sz > 0.03) s += flame(x, y, sz, 0.95 - 0.6 * calm);
  });
  return camera(t, sc.t0, s);
}
function sceneStudy(t, sc) {
  let s = wallOnly();
  let c = card(80, 490, 920, 900);
  c += rrect(126, 536, 196, 56, 28, C.ink) + txt(224, 574, 'ONE STUDY', 28, 800, '#fff', 'middle', 'letter-spacing="2"');
  c += txt(954, 574, 'Stanford · Cell 2021', 24, 800, C.muted, 'end', 'letter-spacing="1"');
  const t36 = wt(1, 3) - 0.08;
  if (t >= t36) {
    const n = Math.round(36 * easeOut(prog(t, t36, t36 + 0.45)));
    c += txt(126, 728, String(n), 150, 900, C.orange, 'start', 'letter-spacing="-4"');
    c += txt(126 + measure(String(n), 150, 900, -4) + 18, 714, 'healthy adults', 54, 800, C.ink, 'start');
  }
  const tF = wt(1, 7) - 0.08, tB = wt(1, 10) - 0.08;
  for (let i = 0; i < 36; i++) {
    const ti = sc.t0 + 0.15 + i * 0.016; if (t < ti) continue;
    const col = i % 6, row = Math.floor(i / 6), left = col < 3;
    const x = left ? 210 + col * 92 : 870 - (5 - col) * 92, y = 806 + row * 62;
    const tint = left ? (t >= tF ? FERM : C.light) : (t >= tB ? FIB : C.light);
    c += personIcon2(x, y, tint, 0.5 * (0.4 + 0.6 * popScale(t, ti, 0.3)));
  }
  const g1 = rrect(126, 1180, 400, 120, 26, C.orangeL) + katori(206, 1226, 0.42) + txt(280, 1232, 'Fermented', 40, 900, C.orangeD, 'start') + txt(280, 1272, 'food', 30, 800, C.orangeD, 'start');
  const g2 = rrect(554, 1180, 400, 120, 26, C.greenL) + thali(626, 1240, 0.36) + txt(700, 1232, 'Extra', 40, 900, '#0F7A4F', 'start') + txt(700, 1272, 'fibre', 30, 800, '#0F7A4F', 'start');
  c += popG(t, tF, 326, 1240, g1) + popG(t, tB, 754, 1240, g2);
  c += tag(t, wt(1, 13) - 0.08, 540, 1344, '10 WEEKS', C.ink, 30);
  s += cardIn(t, sc.t0, c);
  return s;
}
function sceneServings(t, sc) {
  let s = wallOnly();
  s += tag(t, sc.t0 + 0.05, 540, 500, 'THE FERMENTED GROUP', FERM, 30);
  const tA = sc.t0 + 0.35, tB = wt(2, 8);
  const pops = [0, 1, 2, 3, 4, 5].map(i => lerp(tA, tB, i / 5));
  const n = pops.filter(p => t >= p).length;
  if (n > 0) {
    const pulse = 1 + 0.08 * (1 - easeOut(clamp((t - pops[n - 1]) / 0.25)));
    s += `<g transform="translate(540,720) scale(${pulse.toFixed(3)}) translate(-540,-720)">` + txt(540, 790, String(n), 230, 900, C.orange, 'middle', 'letter-spacing="-6"') + '</g>';
    s += txt(540, 880, 'SERVINGS A DAY', 40, 900, C.ink, 'middle', 'letter-spacing="4"');
  }
  // the day: sun to moon
  const ly = 1180, x0 = 170, x1 = 910;
  const draw = easeInOut(prog(t, sc.t0 + 0.05, sc.t0 + 0.6));
  s += line(P(x0, ly), P(lerp(x0, x1, draw), ly), 10, '#D9CFC1');
  s += popG(t, sc.t0 + 0.05, 110, ly, sunIcon(110, ly, 26)) + popG(t, sc.t0 + 0.4, 970, ly, moonIcon(970, ly, 30));
  const items = ['k', 'g', 'j', 'k', 'g', 'k'];
  items.forEach((it, i) => {
    const x = 214 + i * 130, inner = it === 'k' ? katori(x, ly - 70, 0.5) : it === 'g' ? chaas(x, ly - 24, 120, 0.72) : kanjiJar(x, ly - 24, 0.5);
    s += popG(t, pops[i], x, ly - 60, inner);
    if (t >= pops[i]) s += circ(x, ly, 11, C.orange);
  });
  if (t > tB + 0.15) s += txt(540, 1300, 'up from under 1 a day', 32, 800, C.muted, 'middle');
  return camera(t, sc.t0, s);
}
function sceneServing(t, sc) {
  let s = wallOnly();
  let c = card(110, 560, 860, 780);
  const head = `<g>` + rrect(390, 600, 300, 72, 36, C.ink) + txt(540, 648, '1 SERVING =', 34, 900, '#fff', 'middle', 'letter-spacing="2"') + '</g>';
  c += popG(t, sc.t0 + 0.05, 540, 636, head);
  c += popG(t, wt(3, 1) - 0.05, 320, 900, katori(320, 880, 1.25) + txt(320, 1110, 'small bowl', 38, 900, C.ink, 'middle') + txt(320, 1158, 'of curd', 32, 800, C.muted, 'middle'));
  if (t >= wt(3, 9) - 0.05) s += '';
  c += popG(t, wt(3, 9) - 0.08, 540, 960, txt(540, 975, 'or', 44, 900, C.muted, 'middle'));
  c += popG(t, wt(3, 11) - 0.1, 760, 920, chaas(760, 1050, 210, 1.05) + txt(760, 1110, 'one glass', 38, 900, C.ink, 'middle') + txt(760, 1158, 'of buttermilk', 32, 800, C.muted, 'middle'));
  if (t > wt(3, 13)) c += txt(540, 1268, 'about 170 g / 180 ml', 30, 800, C.muted, 'middle');
  s += cardIn(t, sc.t0, c);
  return s;
}
function sceneMicrobes(t, sc) {
  let s = wallOnly();
  s += tag(t, sc.t0 + 0.05, 540, 520, 'YOUR GUT BACTERIA', C.ink, 30);
  const cx = 540, cy = 900, R = 300;
  s += `<g filter="url(#shadow)">` + circ(cx, cy, R + 14, '#FFFFFF') + '</g>' + circ(cx, cy, R, '#FDECE8') + circ(cx, cy, R, 'none', 'stroke="#F6CFC6" stroke-width="6"');
  const N = 42, tEnd = wt(4, 6) + 0.2;
  for (let i = 0; i < N; i++) {
    const ti = lerp(sc.t0 + 0.1, tEnd, i / (N - 1)); if (t < ti) continue;
    const a = rnd(i, 1) * Math.PI * 2, r = Math.sqrt(rnd(i, 2)) * (R - 46);
    const x = cx + Math.cos(a) * r + 6 * Math.sin(t * 2.3 + i), y = cy + Math.sin(a) * r + 6 * Math.cos(t * 2.1 + i * 1.7);
    const early = i < 10, kind = early ? i % 2 : Math.floor(rnd(i, 3) * 5), col = early ? MIC[i % 2] : MIC[Math.floor(rnd(i, 4) * 7)];
    s += microbe(kind, x, y, 0.95 * popScale(t, ti, 0.3), col, rnd(i, 5) * 360 + 20 * Math.sin(t * 1.5 + i));
  }
  const frac = lerp(0.22, 0.92, easeInOut(prog(t, sc.t0 + 0.2, wt(4, 6) + 0.2)));
  s += txt(180, 1290, 'DIVERSITY', 28, 900, C.muted, 'start', 'letter-spacing="3"');
  s += rrect(180, 1310, 720, 40, 20, '#E6E1D8') + rrect(180, 1310, Math.max(40, 720 * frac), 40, 20, C.green);
  s += tag(t, wt(4, 5) - 0.05, 540, 1420, 'MORE DIVERSE ↑', C.green, 34);
  return camera(t, sc.t0, s);
}
function sceneMarkers(t, sc) {
  let s = wallOnly();
  let c = card(90, 540, 900, 840);
  c += bloodDrop(230, 720, 1.05);
  const tn = wt(5, 1) - 0.08;
  if (t >= tn) {
    const n = Math.round(19 * easeOut(prog(t, tn, tn + 0.45)));
    c += txt(330, 760, String(n), 150, 900, C.red, 'start', 'letter-spacing="-4"');
  }
  c += popG(t, wt(5, 2) - 0.05, 640, 720, txt(520, 702, 'inflammation', 44, 900, C.ink, 'start') + txt(520, 752, 'markers', 44, 900, C.ink, 'start'));
  if (t > wt(5, 4)) c += txt(540, 856, 'in the blood', 30, 800, C.muted, 'middle');
  const tDown = wt(5, 7) - 0.08, down = easeInOut(prog(t, tDown, tDown + 0.7));
  const base = 1250;
  for (let i = 0; i < 19; i++) {
    const x = 150 + i * 38, h0 = 150 + 110 * rnd(i, 9), h = lerp(h0, h0 * 0.45, clamp(down * 1.4 - i * 0.02));
    const ti = sc.t0 + 0.2 + i * 0.03; if (t < ti) continue;
    const g = popScale(t, ti, 0.25);
    c += rrect(x - 13, base - h * g, 26, h * g, 8, down > 0.05 ? '#F08A8D' : C.red);
  }
  c += line(P(140, base + 6), P(940, base + 6), 4, C.light);
  if (t >= tDown) c += `<g opacity="${fadeIn(t, tDown, 0.2).toFixed(3)}">` + `<path d="M 925 920 L 925 1080 M 885 1040 L 925 1084 L 965 1040" fill="none" stroke="${C.green}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  c += tag(t, tDown + 0.05, 540, 1318, '19 MARKERS DOWN', C.green, 32);
  s += cardIn(t, sc.t0, c, 960);
  return s;
}
function sceneBut(t, sc) {
  let s = background();
  s += bigTitle(t, sc.t0 + 0.02, 'BUT', 'FIBRE?', 476);
  const p = standing(450, FLOOR, 'hold');
  s += drawChar(p, { face: 'wow' }) + popG(t, sc.t0 + 0.15, p.wrist.x + 70, p.wrist.y, thali(p.wrist.x + 70, p.wrist.y - 4, 0.55));
  const bob = 10 * Math.sin((t - sc.t0) * 7);
  if (t > sc.t0 + 0.25) s += txt(p.headC.x - 150, p.headC.y + 10 + bob, '?', 130, 900, C.orange, 'middle');
  return camera(t, sc.t0, s);
}
function sceneFibre(t, sc) {
  let s = wallOnly();
  let c = card(80, 520, 920, 880);
  c += txt(310, 610, 'FIBRE A DAY', 30, 900, C.muted, 'middle', 'letter-spacing="3"') + txt(770, 610, 'GUT DIVERSITY', 30, 900, C.muted, 'middle', 'letter-spacing="3"');
  c += line(P(540, 580), P(540, 1330), 3, C.light);
  const base = 1240, maxH = 520, tD = wt(7, 1) - 0.1;
  const g = easeOut(prog(t, tD, tD + 0.7)), val = lerp(21.5, 45.1, g), h = maxH * val / 45.1 * easeOut(prog(t, sc.t0, sc.t0 + 0.35));
  c += rrect(230, base - h, 160, h, 24, FIB) + txt(310, base - h - 26, `${Math.round(val)} g`, 60, 900, C.ink, 'middle');
  c += txt(310, base + 54, 'before → during', 26, 800, C.muted, 'middle');
  c += tag(t, tD + 0.25, 420, 780, '2×', C.green, 40);
  const bars = [{ x: 690, t0: wt(7, 3) - 0.1, label: 'BEFORE' }, { x: 850, t0: wt(7, 4) - 0.1, label: 'AFTER' }];
  bars.forEach(b => {
    const u = easeOut(prog(t, b.t0, b.t0 + 0.5)), hh = 300 * u;
    c += rrect(b.x - 60, base - hh, 120, hh, 20, '#9AA3AE');
    if (u > 0) c += txt(b.x, base + 54, b.label, 26, 900, C.muted, 'middle', 'letter-spacing="2"');
  });
  const tN = wt(7, 5) - 0.08;
  if (t >= tN) c += `<g opacity="${fadeIn(t, tN, 0.2).toFixed(3)}"><line x1="610" y1="${base - 300}" x2="930" y2="${base - 300}" stroke="${C.ink}" stroke-width="5" stroke-dasharray="14 10"/></g>`;
  c += tag(t, tN, 770, 820, 'NO CHANGE', C.ink, 34);
  if (t > wt(7, 8)) c += txt(540, 1350, 'in those 10 weeks', 30, 800, C.muted, 'middle');
  s += cardIn(t, sc.t0, c, 960);
  return s;
}
function sceneKeepAdd(t, sc) {
  let s = wallOnly();
  s += tag(t, wt(8, 1) - 0.08, 540, 540, 'ONE SMALL STUDY', C.ink, 32);
  s += popG(t, sc.t0 + 0.1, 360, 930, thali(360, 930, 1.25));
  s += tag(t, wt(8, 5) - 0.05, 360, 1160, 'KEEP ✓', C.green, 38);
  const tA = wt(8, 11) - 0.12, slide = easeOut(prog(t, tA, tA + 0.45));
  if (t >= tA) {
    s += `<g opacity="${clamp(slide * 2).toFixed(3)}">` + katori(lerp(1180, 790, slide), 900, 1.1) + '</g>';
    s += popG(t, tA + 0.1, 590, 925, txt(590, 960, '+', 110, 900, C.orange, 'middle'));
  }
  s += tag(t, tA + 0.2, 790, 1160, 'ADD', C.orange, 38);
  if (t > wt(8, 13)) s += txt(540, 1330, 'dal and sabzi + curd', 34, 800, C.muted, 'middle');
  return camera(t, sc.t0, s);
}
function sceneSteps(t, sc) {
  let s = wallOnly();
  const c1 = card(110, 520, 860, 380, 36) + sunIcon(200, 600, 24) + txt(250, 614, 'AT LUNCH', 34, 900, C.muted, 'start', 'letter-spacing="3"') +
    katori(330, 760, 0.95) + txt(500, 760, 'Plain curd', 60, 900, C.ink, 'start') + txt(500, 812, '1 small bowl', 32, 800, C.muted, 'start');
  s += popG(t, sc.t0 + 0.1, 540, 710, c1);
  const c2 = card(110, 960, 860, 400, 36) + moonIcon(200, 1040, 22) + txt(250, 1054, 'LATER IN THE DAY', 34, 900, C.muted, 'start', 'letter-spacing="3"');
  let in2 = c2;
  if (t >= wt(9, 9) - 0.1) in2 += popG(t, wt(9, 9) - 0.1, 300, 1230, kanjiJar(300, 1320, 0.82));
  if (t >= wt(9, 11) - 0.1) in2 += popG(t, wt(9, 11) - 0.1, 470, 1240, chaas(470, 1320, 170, 0.95));
  if (t >= wt(9, 9) - 0.1) in2 += txt(600, 1200, 'Kanji', 54, 900, KANJI, 'start');
  if (t >= wt(9, 11) - 0.1) in2 += txt(600, 1262, 'or buttermilk', 40, 900, C.ink, 'start');
  s += popG(t, wt(9, 6) - 0.1, 540, 1160, in2);
  return camera(t, sc.t0, s);
}
function sceneEnd(t, sc) {
  let s = background();
  const p = standing(250, FLOOR, 'wave', 18 * Math.sin((t - sc.t0) * 9));
  s += drawChar(p, { face: 'smile' });
  const b = popScale(t, wt(10, 0) - 0.05, 0.4);
  if (b > 0) s += bookmark(720, 690, b, C.orange) + `<g opacity="${clamp(b).toFixed(3)}">` + txt(720, 870, 'SAVE THIS', 46, 900, C.ink, 'middle', 'letter-spacing="3"') + '</g>';
  const q = popScale(t, wt(10, 5) - 0.1, 0.4);
  if (q > 0) {
    let pc = `<g filter="url(#shadow)">` + rrect(-260, -170, 520, 340, 36, '#FFFFFF') + '</g>' +
      txt(0, -100, 'FERMENTED SERVINGS', 30, 900, C.muted, 'middle', 'letter-spacing="2"') + txt(0, -60, 'YOU HAVE A DAY?', 30, 900, C.muted, 'middle', 'letter-spacing="2"');
    const bt = (x, label, col, t0) => t >= t0 ? `<g transform="translate(${x},40) scale(${(0.6 + 0.4 * popScale(t, t0, 0.3)).toFixed(3)})">` + rrect(-70, -50, 140, 100, 50, col) + txt(0, 14, label, 38, 900, '#fff') + '</g>' : '';
    pc += bt(-160, '0', '#9AA3AE', wt(10, 6) - 0.05) + bt(0, '1–2', C.orange, wt(10, 7) - 0.05) + bt(160, '3+', C.green, wt(10, 8) - 0.05);
    pc += txt(0, 138, 'COMMENT BELOW', 24, 800, C.ink, 'middle', 'letter-spacing="2"');
    s += `<g transform="translate(700,1080) scale(${q.toFixed(3)})">${pc}</g>`;
  }
  const tf = wt(10, 7) + 0.3;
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
  const t1 = 4.4; if (t > t1 + 0.3) return '';
  const op = 1 - fadeIn(t, t1, 0.3), sc = 0.96 + 0.04 * easeOut(clamp(t / 0.3));
  const a = 'CAN FERMENTED FOOD', b = 'LOWER INFLAMMATION?', size = 58, pad = 20;
  const wb = measure(b, size, 900) + 2 * pad, y1 = 430, y2 = 530;
  return `<g opacity="${op.toFixed(3)}" transform="translate(540,480) scale(${sc.toFixed(4)}) translate(-540,-480)">` +
    txt(540, y1 + 20, a, size, 900, C.ink, 'middle', 'letter-spacing="-1"') +
    rrect(540 - wb / 2, y2 - 46, wb, 92, 18, C.yellow) + txt(540, y2 + 20, b, size, 900, C.ink, 'middle', 'letter-spacing="-1"') + '</g>';
}
function typed(t, t0, str, cps = 22) { const n = Math.floor(clamp((t - t0) * cps, 0, str.length)); return str.slice(0, n); }
window.renderCover = function () {
  let s = DEFS + `<rect width="1080" height="1920" fill="#0B0B0C"/>`;
  s += txt(540, 330, 'CAN CURD LOWER', 96, 900, '#FFFFFF', 'middle', 'letter-spacing="-2"');
  const wb = measure('INFLAMMATION?', 100, 900) + 56;
  s += rrect(540 - wb / 2, 386, wb, 138, 26, C.yellow) + txt(540, 492, 'INFLAMMATION?', 100, 900, '#0B0B0C', 'middle', 'letter-spacing="-3"');
  s += txt(540, 620, 'THE SCIENCE IN 45 SECONDS', 40, 800, '#F8C83D', 'middle', 'letter-spacing="3"');
  let stage = wallOnly();
  for (let i = 0; i < 14; i++) stage += microbe(i % 5, 160 + rnd(i, 7) * 760, 560 + rnd(i, 8) * 300, 1.1, MIC[i % 7], rnd(i, 6) * 360);
  stage += rrect(60, 1050, 960, 26, 10, C.wood) + rrect(80, 1076, 920, 300, 0, '#E6D6C1');
  stage += katori(330, 990, 1.15) + chaas(600, 1048, 220, 1.05) + kanjiJar(820, 1048, 0.95);
  s += `<defs><clipPath id="cv"><rect x="70" y="690" width="940" height="860" rx="44"/></clipPath></defs>`;
  s += `<g clip-path="url(#cv)"><g transform="translate(70,690) scale(0.94) translate(-60,-500)">${stage}</g></g>`;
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
    case 'hook': s += sceneHook(t, sc); break;
    case 'study': s += sceneStudy(t, sc); break;
    case 'servings': s += sceneServings(t, sc); break;
    case 'serving': s += sceneServing(t, sc); break;
    case 'microbes': s += sceneMicrobes(t, sc); break;
    case 'markers': s += sceneMarkers(t, sc); break;
    case 'but': s += sceneBut(t, sc); break;
    case 'fibre': s += sceneFibre(t, sc); break;
    case 'keepadd': s += sceneKeepAdd(t, sc); break;
    case 'steps': s += sceneSteps(t, sc); break;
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
