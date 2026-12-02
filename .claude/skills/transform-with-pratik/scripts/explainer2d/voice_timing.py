"""Word timings for a voice note read from a script, without speech recognition.
Finds speech and pauses in the audio, anchors each sentence to the pauses between
sentences, then spreads each sentence's words over its speech by syllable count.
Usage: python3 voice_timing.py voice.m4a lines.json out_dir
  lines.json: ["First sentence.", "Second sentence.", ...]  (one sentence per line, as read)
Writes out_dir/timing.json ({lines: [{text, s, d}], words: [[word, start], ...], duration})
and out_dir/timing.js (window.REAL_STARTS for engine/anim.js).
"""
import json, re, subprocess, sys
import numpy as np

SR = 16000
ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
        'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

def num_words(n):
    n = int(n)
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + num_words(n % 100))
    return num_words(n // 1000) + ' thousand' + ('' if n % 1000 == 0 else ' ' + num_words(n % 1000))

def spoken(token):
    t = token.lower().strip('.,?!:;"\'()')
    out = []
    for part in re.split(r'[-/]', t):
        m = re.fullmatch(r'(\d+)(?:\.(\d+))?(%)?', part)
        if m:
            out.append(num_words(m.group(1)))
            if m.group(2): out.append('point ' + ' '.join(ONES[int(c)] for c in m.group(2)))
            if m.group(3): out.append('percent')
        elif part:
            out.append(part)
    return ' '.join(out)

def syllables(token):
    n = 0
    for w in spoken(token).split():
        s = re.sub(r'[^a-z]', '', w)
        if not s: continue
        groups = re.findall(r'[aeiouy]+', s)
        k = max(1, len(groups))
        if len(s) > 2 and s.endswith('e') and not s.endswith('le') and k > 1: k -= 1
        n += k
    return max(1, n)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def speech_segments(x):
    hop, win = int(0.01 * SR), int(0.03 * SR)
    n = max(1, (len(x) - win) // hop)
    rms = np.array([np.sqrt(np.mean(x[i * hop:i * hop + win] ** 2) + 1e-12) for i in range(n)])
    db = 20 * np.log10(rms)
    thr = max(np.percentile(db, 95) - 27, -52)
    sp = db > thr
    # close short gaps (< 80 ms) and drop short blips (< 60 ms)
    def runs(mask):
        out, i = [], 0
        while i < len(mask):
            j = i
            while j < len(mask) and mask[j] == mask[i]: j += 1
            out.append((mask[i], i, j)); i = j
        return out
    for val, a, b in runs(sp):
        if not val and (b - a) < 8 and a > 0 and b < len(sp): sp[a:b] = True
    for val, a, b in runs(sp):
        if val and (b - a) < 6: sp[a:b] = False
    segs = [(a * hop / SR, b * hop / SR + win / SR) for val, a, b in runs(sp) if val]
    return segs

def to_wall(segs):
    """Map speech-only time to wall-clock time."""
    starts = np.array([s for s, e in segs]); lens = np.array([e - s for s, e in segs])
    cum = np.concatenate([[0], np.cumsum(lens)])
    def f(st):
        i = int(np.clip(np.searchsorted(cum, st, side='right') - 1, 0, len(segs) - 1))
        return starts[i] + min(st - cum[i], lens[i])
    return f, cum[-1]

def align(lines, segs):
    words = [[w for w in ln.split()] for ln in lines]
    wts = [[syllables(w) + 0.35 for w in ws] for ws in words]
    sent_w = np.array([sum(w) for w in wts])
    K = len(lines)
    gaps = [(segs[i][1], segs[i + 1][0]) for i in range(len(segs) - 1) if segs[i + 1][0] - segs[i][1] >= 0.15]
    f, total = to_wall(segs)
    exp = [f(total * c) for c in np.cumsum(sent_w)[:-1] / sent_w.sum()]   # expected sentence starts
    bounds = []
    if K > 1 and len(gaps) >= K - 1:
        G = len(gaps); INF = 1e18
        cost = np.full((K - 1, G), INF); back = np.zeros((K - 1, G), int)
        for j in range(G):
            cost[0, j] = (gaps[j][1] - exp[0]) ** 2 - 1.0 * np.log(gaps[j][1] - gaps[j][0])
        for i in range(1, K - 1):
            for j in range(i, G):
                prev = cost[i - 1, :j]; k = int(np.argmin(prev))
                cost[i, j] = prev[k] + (gaps[j][1] - exp[i]) ** 2 - 1.0 * np.log(gaps[j][1] - gaps[j][0]); back[i, j] = k
        j = int(np.argmin(cost[K - 2])); picks = [j]
        for i in range(K - 2, 0, -1): j = back[i, j]; picks.append(j)
        picks = picks[::-1]
        bounds = [gaps[j] for j in picks]
    else:
        bounds = [(e, e) for e in exp]
    starts = [segs[0][0]] + [b[1] for b in bounds]
    ends = [b[0] for b in bounds] + [segs[-1][1]]
    out_words, out_lines = [], []
    for k in range(K):
        a, b = starts[k], ends[k]
        sub = [(max(s, a), min(e, b)) for s, e in segs if e > a and s < b]
        if not sub: sub = [(a, max(b, a + 0.3))]
        g, tot = to_wall(sub)
        c = np.concatenate([[0], np.cumsum(wts[k])]) / sum(wts[k])
        for w, frac in zip(words[k], c[:-1]):
            out_words.append([w, round(float(g(tot * frac)), 3)])
        out_lines.append({'text': lines[k], 's': round(float(max(0.0, a - 0.05)), 3)})
    for i, ln in enumerate(out_lines):
        nxt = out_lines[i + 1]['s'] if i + 1 < len(out_lines) else segs[-1][1] + 0.3
        ln['d'] = round(nxt - ln['s'], 3)
    return out_lines, out_words

if __name__ == '__main__':
    audio, lines_path, out_dir = sys.argv[1:4]
    lines = json.load(open(lines_path))
    x = load(audio)
    segs = speech_segments(x)
    lines_t, words = align(lines, segs)
    res = {'duration': round(len(x) / SR, 3), 'lines': lines_t, 'words': words}
    json.dump(res, open(f'{out_dir}/timing.json', 'w'), indent=1)
    open(f'{out_dir}/timing.js', 'w').write('window.REAL_STARTS = ' + json.dumps([w[1] for w in words]) + ';\n')
    print(f"{len(words)} words, {len(lines)} lines, {len(segs)} speech segments, audio {res['duration']} s")
    for ln in lines_t: print(f"  {ln['s']:6.2f} +{ln['d']:5.2f}  {ln['text']}")
