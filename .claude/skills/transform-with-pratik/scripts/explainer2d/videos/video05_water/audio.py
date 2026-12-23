"""Sound bed for the reel: original synthesized music + sound effects, synced to the animation.
Follows the house mix rules (reel-editing.md §5): bed ~ -24 LUFS, ducked a further -5 dB under speech,
high-passed at 70 Hz with a dip around 2.5 kHz; arrangement build -> drop -> break at the twist ->
drop -> stop on the question line -> ring-out; whoosh on cuts, pops on chips, impacts on the hook and last line.
Usage: python3 audio.py meta.json out.wav     (voice is added later, normalised to about -14.5 LUFS)
"""
import json, sys, subprocess, re, tempfile, os
import numpy as np
from scipy.signal import butter, sosfilt, lfilter
from scipy.io import wavfile

SR = 48000
TOTAL = 47.4
rng = np.random.default_rng(7)
meta = json.load(open(sys.argv[1]))
words = meta['words']
scenes = meta['scenes']
wt = lambda li, wi: words[li][wi][1]
SC = {s['name']: s for s in scenes}
N = int(TOTAL * SR)

def env_exp(n, decay): return np.exp(-np.arange(n) / SR / decay)
def adsr(n, a, r):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, btype='low', fs=SR, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, btype='high', fs=SR, output='sos'), x)
def peak_eq(x, f0, gain_db, q):
    A = 10 ** (gain_db / 40); w0 = 2 * np.pi * f0 / SR; al = np.sin(w0) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w0), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w0), 1 - al / A]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x)
def glide(f0, f1, dur, curve=1.0):
    n = int(dur * SR); u = np.linspace(0, 1, n) ** curve
    return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * u) / SR)
def lufs(x):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: path = f.name
    wavfile.write(path, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    out = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    os.unlink(path)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])

# ---------- sound effects ----------
def sfx_pop(pitch=1.0):
    d = 0.12; n = int(d * SR)
    s = glide(480 * pitch, 900 * pitch, d, 0.4) * env_exp(n, 0.035) * adsr(n, 0.002, 0.01)
    return 0.55 * s + hp(rng.standard_normal(n), 3000) * env_exp(n, 0.004) * 0.15
def sfx_tick(pitch=1.0):
    n = int(0.05 * SR); return 0.35 * np.sin(2 * np.pi * 1900 * pitch * np.arange(n) / SR) * env_exp(n, 0.008)
def sfx_key():
    n = int(0.03 * SR); return 0.5 * bp(rng.standard_normal(n), 1500, 6000) * env_exp(n, 0.006)
def sfx_whoosh(d=0.32):
    n = int(d * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n)
    return 0.5 * (bp(x, 400, 1400) * (1 - u) + bp(x, 1400, 5000) * u) * np.sin(np.pi * u) ** 1.6
def sfx_rise(d=0.5): n = int(d * SR); return 0.22 * glide(320, 880, d, 0.7) * adsr(n, 0.05, 0.15)
def sfx_thud():
    d = 0.25; n = int(d * SR)
    return 0.9 * glide(140, 55, d, 0.5) * env_exp(n, 0.07) + 0.1 * lp(rng.standard_normal(n), 400) * env_exp(n, 0.02)
def sfx_impact():
    d = 1.1; n = int(d * SR)
    boom = glide(95, 38, d, 0.35) * env_exp(n, 0.32)
    crack = lp(rng.standard_normal(n), 2500) * env_exp(n, 0.05)
    return 0.9 * boom + 0.25 * crack
def sfx_boing():
    d = 0.42; n = int(d * SR); tt = np.arange(n) / SR
    f = 330 + 260 * np.sin(np.pi * np.linspace(0, 1, n)) + 18 * np.sin(2 * np.pi * 14 * tt)
    return 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR) * adsr(n, 0.01, 0.12)
def sfx_twang():
    d = 0.55; n = int(d * SR); tt = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(190 * (1 + 0.04 * np.sin(2 * np.pi * 11 * tt))) / SR
    return 0.35 * lp((np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)) * env_exp(n, 0.16), 1800)
def sfx_ding():
    n = int(0.7 * SR); tt = np.arange(n) / SR
    return 0.3 * (np.sin(2 * np.pi * 1568 * tt) + 0.5 * np.sin(2 * np.pi * 2349 * tt)) * env_exp(n, 0.18)
def sfx_sparkle():
    out = np.zeros(int(0.6 * SR))
    for i, f in enumerate([2093, 2637, 3136, 4186]):
        n = int(0.3 * SR); s = np.sin(2 * np.pi * f * np.arange(n) / SR) * env_exp(n, 0.07) * 0.18
        o = int(i * 0.06 * SR); out[o:o + n] += s[:len(out) - o]
    return out

fx = np.zeros(N)
def place(sig, t, gain_db=0.0):
    i = int(t * SR)
    if i >= N or i < 0: return
    j = min(N, i + len(sig)); fx[i:j] += sig[:j - i] * (10 ** (gain_db / 20))

def sfx_buzz():
    d = 0.28; n = int(d * SR); tt = np.arange(n) / SR
    sq = np.sign(np.sin(2 * np.pi * 140 * tt)) * 0.6 + np.sin(2 * np.pi * 280 * tt) * 0.3
    return 0.35 * lp(sq, 1800) * adsr(n, 0.01, 0.08)
def sfx_pour(d=0.95):
    n = int(d * SR); x = rng.standard_normal(n); tt = np.arange(n) / SR
    am = 0.6 + 0.4 * np.sin(2 * np.pi * 17 * tt + 3 * np.sin(2 * np.pi * 3 * tt))
    return 0.45 * bp(x, 300, 2600) * am * adsr(n, 0.08, 0.2)
def sfx_plop():
    d = 0.16; n = int(d * SR)
    return 0.6 * glide(950, 280, d, 0.5) * env_exp(n, 0.05)

for sc in scenes[1:]: place(sfx_whoosh(), sc['t0'] - 0.12, -10)          # whoosh on every cut
place(sfx_impact(), 0.0, -4)                                               # impact on the hook
place(sfx_pop(1.0), 0.3, -8); place(sfx_pop(1.1), 0.7, -8)                 # thalis, calendar
for i in range(11): place(sfx_tick(1.0 + 0.03 * i), 0.9 + 1.2 * (i + 1) / 11, -15)   # weeks 1 -> 12
place(sfx_rise(0.6), 2.3, -10)                                             # scales drop
place(sfx_pop(0.9), wt(0, 10) - 0.1, -6); place(sfx_pop(1.05), wt(0, 10) + 0.08, -6)
place(sfx_ding(), wt(0, 10), -8)                                           # -2 KG MORE
st = SC['study']
for i in range(12): place(sfx_tick(1.2 + 0.02 * i), st['t0'] + 0.2 + i * 0.05, -17)
place(sfx_pop(1.2), wt(1, 0) - 0.08, -6)                                   # 48
place(sfx_pop(1.0), wt(1, 2) - 0.05, -8); place(sfx_pop(1.05), wt(1, 9) - 0.05, -8); place(sfx_pop(1.1), wt(1, 9) + 0.25, -8)
place(sfx_pop(0.9), wt(2, 0) - 0.05, -7); place(sfx_pop(1.0), wt(2, 1) - 0.05, -7)
place(sfx_plop(), wt(2, 4) - 0.1, -6)                                       # +500 ml
gl = SC['glasses']
place(sfx_pour(0.95), gl['t0'] + 0.4, -6)
place(sfx_pop(1.0), wt(3, 2) - 0.05, -8)
for i in range(3): place(sfx_pop(0.95 + 0.08 * i), wt(3, 4) - 0.1 + i * 0.16, -8)
place(sfx_ding(), wt(3, 7) - 0.05, -9)                                     # 1.5 L a day
kc = SC['kcal']
place(sfx_pop(1.0), kc['t0'] + 0.05, -8)
place(sfx_rise(0.7), wt(4, 1) - 0.1, -9); place(sfx_rise(0.7), wt(4, 4) - 0.1, -9)
place(sfx_pop(1.15), wt(4, 11) - 0.05, -5); place(sfx_ding(), wt(4, 11), -9)   # -43 kcal
gh = SC['ghee']
place(sfx_plop(), gh['t0'] + 1.1, -5); place(sfx_sparkle(), gh['t0'] + 1.15, -10)
place(sfx_pop(1.0), wt(5, 1) - 0.05, -7)
tw = SC['twist']
place(sfx_thud(), tw['t0'] + 0.02, -5); place(sfx_boing(), tw['t0'] + 0.3, -9)
place(sfx_thud(), wt(7, 5) - 0.05, -4)                                     # ALL 55+ stamp
for i in range(8): place(sfx_tick(0.9), wt(7, 5) - 0.1 + i * 0.02, -18)
pl = SC['plates']
place(sfx_pop(1.0), pl['t0'] + 0.05, -8); place(sfx_pop(0.9), pl['t0'] + 0.15, -9); place(sfx_pop(1.0), pl['t0'] + 0.25, -9)
place(sfx_rise(0.5)[::-1].copy(), wt(8, 8) - 0.05, -9)                      # plate shrinks
place(sfx_ding(), wt(8, 8) + 0.35, -7)                                     # check
place(sfx_buzz(), wt(8, 11) - 0.05, -8)                                    # cross
ph = SC['phone']
place(sfx_whoosh(0.25), ph['t0'], -12); place(sfx_pop(1.2), ph['t0'] + 0.35, -7)
for i in range(3): place(sfx_tick(1.4), wt(9, 6) - 0.1 + i * 0.22, -9)
place(sfx_pop(1.0), wt(9, 12) - 0.05, -7)
place(sfx_thud(), wt(10, 3) - 0.1, -9); place(sfx_pop(1.0), wt(10, 3) - 0.05, -8)
place(sfx_pop(1.1), wt(10, 9) - 0.05, -8); place(sfx_ding(), wt(10, 9) + 0.15, -8)   # PLATE > GLASS
place(sfx_pop(1.0), wt(11, 0) - 0.05, -5); place(sfx_sparkle(), wt(11, 0) + 0.05, -7)
place(sfx_pop(1.1), wt(11, 5) - 0.1, -6); place(sfx_impact(), wt(11, 5) - 0.02, -7)     # last line
place(sfx_pop(1.0), wt(11, 6) - 0.05, -8); place(sfx_pop(1.15), wt(11, 9) - 0.05, -8)
tf = wt(11, 9) + 0.2
place(sfx_pop(0.9), tf, -8)
for c in range(21): place(sfx_key(), tf + 0.25 + c / 24 + rng.uniform(-0.008, 0.008), -12 + rng.uniform(-2, 2))

# ---------- music: arranged to the script ----------
BPM = 100.0; beat = 60 / BPM; bar = 4 * beat
def note(m): return 440.0 * 2 ** ((m - 69) / 12)
chords = [[48, 60, 64, 67, 71], [43, 59, 62, 67, 71], [45, 60, 64, 67, 69], [41, 60, 64, 65, 69]]
pad = np.zeros(N); bass = np.zeros(N); pluck = np.zeros(N); drums = np.zeros(N)
for b in range(int(np.ceil(TOTAL / bar)) + 1):
    ch = chords[b % 4]; t0 = b * bar; i0 = int(t0 * SR)
    if i0 >= N: break
    n = int((bar + 0.4) * SR); tt = np.arange(n) / SR
    pd = sum(np.sin(2 * np.pi * note(m) * tt) + 0.25 * np.sin(2 * np.pi * 2 * note(m) * tt + 0.3) for m in ch[1:])
    pd *= adsr(n, 0.35, 0.45) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.5 * tt))
    j = min(N, i0 + n); pad[i0:j] += 0.035 * pd[:j - i0]
    for bt in (0, 2):
        n2 = int(0.55 * SR); tt2 = np.arange(n2) / SR
        bs = np.sin(2 * np.pi * note(ch[0]) * tt2) * env_exp(n2, 0.28) * adsr(n2, 0.01, 0.05)
        k0 = int((t0 + bt * beat) * SR); k1 = min(N, k0 + n2)
        if k0 < N: bass[k0:k1] += 0.16 * bs[:k1 - k0]
    arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[4] + 12, ch[3] + 12, ch[2] + 12, ch[3] + 12, ch[4] + 12]
    for e8, m in enumerate(arp):
        n3 = int(0.35 * SR); tt3 = np.arange(n3) / SR
        pl = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * note(m) * tt3)) * env_exp(n3, 0.11) * adsr(n3, 0.003, 0.03)
        k0 = int((t0 + e8 * beat / 2) * SR); k1 = min(N, k0 + n3)
        if k0 < N: pluck[k0:k1] += 0.045 * pl[:k1 - k0]
    for bt in range(4):
        kt = t0 + bt * beat
        if bt % 2 == 0:
            n4 = int(0.18 * SR); kk = glide(110, 48, 0.18, 0.4) * env_exp(n4, 0.06)
            k0 = int(kt * SR); k1 = min(N, k0 + n4)
            if k0 < N: drums[k0:k1] += 0.12 * kk[:k1 - k0]
        n5 = int(0.05 * SR); hh = hp(rng.standard_normal(n5), 7000) * env_exp(n5, 0.012)
        k0 = int((kt + beat / 2) * SR); k1 = min(N, k0 + n5)
        if k0 < N: drums[k0:k1] += 0.05 * hh[:k1 - k0]

def mask(segs, ramp=0.03):
    m = np.zeros(N); r = int(ramp * SR)
    for a, b in segs:
        ia, ib = int(a * SR), min(N, int(b * SR)); m[ia:ib] = 1
    return np.convolve(m, np.ones(r) / r, mode='same') if r > 1 else m
t_drop1 = SC['study']['t0']; t_break = SC['twist']['t0']; t_drop2 = SC['all55']['t0']; t_stop = wt(11, 5) - 0.02
full = mask([(t_drop1, t_break), (t_drop2, t_stop)])
padm = mask([(0, t_stop)], 0.05)
music = pad * padm * (0.7 + 0.3 * full) + (bass + pluck + drums) * full
# risers into each drop
for td in (t_drop1, t_drop2):
    d = 1.0; n = int(d * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n)
    rs = (bp(x, 800, 6000) * u ** 2 * 0.35 + glide(200, 900, d, 1.3) * u ** 2 * 0.08)
    i0 = int((td - d) * SR); music[max(0, i0):i0 + n] += rs[max(0, -i0):]
music = lp(music, 7000)
ir_n = int(1.4 * SR); ir = rng.standard_normal(ir_n) * env_exp(ir_n, 0.3); ir = lp(ir, 3500)
wet = np.convolve(music, ir)[:N]; wet *= np.abs(music).max() / (np.abs(wet).max() + 1e-9)
music = 0.8 * music + 0.25 * wet                              # reverb gives the ring-out after the stop
music = peak_eq(hp(music, 70), 2500, -4.0, 1.0)               # house EQ: HPF 70 Hz, dip 2.5 kHz
fade = np.ones(N); fo = int(0.8 * SR); fade[-fo:] = np.linspace(1, 0, fo); music *= fade

# set the bed to -24 LUFS before ducking, then duck -5 dB under speech
music *= 10 ** ((-24.0 - lufs(music[:int(t_stop * SR)])) / 20)
speech = np.zeros(N); flat = [w for line in words for w in line]
for i, (raw, t0) in enumerate(flat):
    t1 = min(flat[i + 1][1] if i + 1 < len(flat) else t0 + 0.6, t0 + 0.9)
    speech[int(t0 * SR):int(t1 * SR)] = 1
k = int(0.12 * SR); sm = np.convolve(speech, np.ones(k) / k, mode='same')
music *= 10 ** (-5.0 * sm / 20)

fx *= 10 ** ((-10.0 - 20 * np.log10(np.abs(fx).max() + 1e-12)) / 20)    # effects peak about -10 dBFS
bed = music + fx
pk = np.abs(bed).max()
if pk > 0.7: bed *= 0.7 / pk
st = np.stack([bed, bed], axis=1)
dl = int(0.012 * SR); st[dl:, 1] = 0.5 * bed[dl:] + 0.5 * (music[:-dl] + fx[dl:])
wavfile.write(sys.argv[2], SR, (st * 32767).astype(np.int16))
print('bed LUFS', round(lufs(bed), 1), '| music LUFS (ducked)', round(lufs(music), 1), '| fx peak dBFS', round(20 * np.log10(np.abs(fx).max()), 1))
