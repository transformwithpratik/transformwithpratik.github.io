"""Sound bed for Video 06 (fermented food and your gut): an original pop-house track plus sound effects,
synced to the animation and the voice.
Arrangement: impact + filtered intro with a snare build -> DROP A on the study -> lead melody joins on the
microbes -> tape stop and a full break on "But didn't fibre do the same?" -> impact + DROP B -> half-time
breakdown on "one small study" with a build -> DROP C on the steps -> groove under "Save this" -> end hit
after the last word with a ring-out.
Mix: music about -20 LUFS before ducking, ducked -6 dB under speech, HPF 70 Hz and a 2.5 kHz dip for the
voice; effects peak about -9 dBFS. The voice is added later at about -14.5 LUFS.
Usage: python3 audio06.py meta.json out.wav
"""
import json, sys, subprocess, re, tempfile, os
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
from scipy.io import wavfile

SR = 48000
TOTAL = 48.4
rng = np.random.default_rng(11)
meta = json.load(open(sys.argv[1]))
words, scenes = meta['words'], meta['scenes']
wt = lambda li, wi: words[li][wi][1]
SC = {s['name']: s for s in scenes}
N = int(TOTAL * SR)
tt_all = np.arange(N) / SR


def env_exp(n, decay): return np.exp(-np.arange(n) / SR / decay)
def adsr(n, a, r):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, btype='low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, btype='high', fs=SR, output='sos'), x)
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
def add_at(buf, sig, t, gain=1.0):
    i = int(round(t * SR))
    if i >= len(buf): return
    if i < 0: sig, i = sig[-i:], 0
    j = min(len(buf), i + len(sig)); buf[i:j] += gain * sig[:j - i]


# ======================================================== sound effects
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
    return 0.55 * (bp(x, 400, 1400) * (1 - u) + bp(x, 1400, 5000) * u) * np.sin(np.pi * u) ** 1.6
def sfx_fall(d=0.6):
    n = int(d * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n)
    return 0.45 * (bp(x, 2500, 7000) * (1 - u) + bp(x, 300, 1200) * u) * np.sin(np.pi * u) ** 1.2 + 0.2 * glide(900, 200, d, 0.8) * (1 - u)
def sfx_rise(d=0.5): n = int(d * SR); return 0.22 * glide(320, 880, d, 0.7) * adsr(n, 0.05, 0.15)
def sfx_thud():
    d = 0.25; n = int(d * SR)
    return 0.9 * glide(140, 55, d, 0.5) * env_exp(n, 0.07) + 0.1 * lp(rng.standard_normal(n), 400) * env_exp(n, 0.02)
def sfx_impact():
    d = 1.4; n = int(d * SR)
    boom = glide(95, 36, d, 0.35) * env_exp(n, 0.36)
    crack = lp(rng.standard_normal(n), 2500) * env_exp(n, 0.05)
    crash = hp(rng.standard_normal(n), 4000) * env_exp(n, 0.45) * 0.25
    return 0.9 * boom + 0.25 * crack + crash
def sfx_boing():
    d = 0.42; n = int(d * SR); tt = np.arange(n) / SR
    f = 330 + 260 * np.sin(np.pi * np.linspace(0, 1, n)) + 18 * np.sin(2 * np.pi * 14 * tt)
    return 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR) * adsr(n, 0.01, 0.12)
def sfx_ding():
    n = int(0.7 * SR); tt = np.arange(n) / SR
    return 0.3 * (np.sin(2 * np.pi * 1568 * tt) + 0.5 * np.sin(2 * np.pi * 2349 * tt)) * env_exp(n, 0.18)
def sfx_sparkle():
    out = np.zeros(int(0.6 * SR))
    for i, f in enumerate([2093, 2637, 3136, 4186]):
        n = int(0.3 * SR); s = np.sin(2 * np.pi * f * np.arange(n) / SR) * env_exp(n, 0.07) * 0.18
        o = int(i * 0.06 * SR); out[o:o + n] += s[:len(out) - o]
    return out
def sfx_buzz():
    d = 0.3; n = int(d * SR); tt = np.arange(n) / SR
    sq = np.sign(np.sin(2 * np.pi * 140 * tt)) * 0.6 + np.sin(2 * np.pi * 280 * tt) * 0.3
    return 0.32 * lp(sq, 1800) * adsr(n, 0.01, 0.08)
def sfx_plop():
    d = 0.16; n = int(d * SR)
    return 0.6 * glide(950, 280, d, 0.5) * env_exp(n, 0.05)
def sfx_bubble(pitch=1.0):
    d = 0.07; n = int(d * SR)
    return 0.35 * glide(300 * pitch, 1100 * pitch, d, 0.6) * env_exp(n, 0.02) * adsr(n, 0.003, 0.01)
def sfx_fire():
    d = 0.5; n = int(d * SR); x = rng.standard_normal(n)
    crackle = np.zeros(n)
    for _ in range(14):
        i = rng.integers(0, n - 200); crackle[i:i + 200] += hp(rng.standard_normal(200), 3000) * env_exp(200, 0.0015)
    return 0.25 * lp(x, 900) * adsr(n, 0.05, 0.2) + 0.35 * crackle
def sfx_revcym(d=1.6):
    n = int(d * SR); u = np.linspace(0, 1, n)
    return 0.5 * hp(rng.standard_normal(n), 3500) * u ** 3

fx = np.zeros(N)
def place(sig, t, gain_db=0.0): add_at(fx, sig, t, 10 ** (gain_db / 20))

T = {k: v['t0'] for k, v in SC.items()}
for sc in scenes[1:]:
    if sc['name'] not in ('but', 'fibre', 'steps'): place(sfx_whoosh(), sc['t0'] - 0.12, -9)   # drops carry their own hit
place(sfx_impact(), 0.0, -3)
place(sfx_fire(), 0.12, -9); place(sfx_fire(), 0.4, -11)                    # flames on the body
place(sfx_pop(1.0), 0.3, -7)                                                # katori
place(sfx_pop(1.1), wt(0, 4) - 0.12, -7); place(sfx_pop(1.2), wt(0, 6) - 0.12, -7)
place(sfx_fall(0.7), wt(0, 8) - 0.05, -9); place(sfx_sparkle(), wt(0, 9) + 0.2, -9)   # flames calm down
st = T['study']
for i in range(36): place(sfx_tick(1.0 + 0.012 * i), st + 0.15 + i * 0.016, -18)
place(sfx_pop(1.25), wt(1, 3) - 0.08, -5)                                   # 36
place(sfx_pop(0.95), wt(1, 7) - 0.08, -6); place(sfx_pop(1.05), wt(1, 10) - 0.08, -6)
place(sfx_pop(1.15), wt(1, 13) - 0.08, -6)                                  # 10 weeks
tA, tB = T['servings'] + 0.35, wt(2, 8)
place(sfx_pop(0.9), T['servings'] + 0.05, -8)
for i in range(6): place(sfx_pop(0.9 + 0.08 * i), tA + (tB - tA) * i / 5, -5)        # six servings
place(sfx_ding(), tB + 0.05, -10)
sv = T['serving']
place(sfx_pop(1.0), sv + 0.05, -7); place(sfx_pop(0.9), wt(3, 1) - 0.05, -6); place(sfx_tick(1.2), wt(3, 9) - 0.08, -10)
place(sfx_pop(1.1), wt(3, 11) - 0.1, -6); place(sfx_plop(), wt(3, 11), -8)
mi = T['microbes']; tEnd = wt(4, 6) + 0.2
for i in range(42): place(sfx_bubble(0.8 + 1.2 * rng.random()), mi + 0.1 + (tEnd - mi - 0.1) * i / 41, -14)
place(sfx_ding(), wt(4, 5) - 0.05, -8)
mk = T['markers']
place(sfx_plop(), mk + 0.05, -6)
for i in range(19): place(sfx_tick(0.8 + 0.02 * i), wt(5, 1) - 0.08 + i * 0.022, -16)
place(sfx_fall(0.8), wt(5, 7) - 0.1, -6); place(sfx_ding(), wt(5, 7) + 0.4, -9)
bt = T['but']
place(sfx_thud(), bt + 0.02, -4); place(sfx_boing(), bt + 0.3, -8)
fb = T['fibre']
place(sfx_impact(), fb, -5)
place(sfx_rise(0.7), wt(7, 1) - 0.1, -8); place(sfx_pop(1.2), wt(7, 1) + 0.15, -6)          # 2x
place(sfx_pop(0.9), wt(7, 3) - 0.1, -8); place(sfx_pop(0.9), wt(7, 4) - 0.1, -8)
place(sfx_buzz(), wt(7, 5) - 0.08, -8)                                      # no change
ka = T['keepadd']
place(sfx_pop(1.0), wt(8, 1) - 0.08, -7); place(sfx_pop(0.85), ka + 0.1, -7)
place(sfx_ding(), wt(8, 5) - 0.05, -8)                                      # keep
place(sfx_whoosh(0.3), wt(8, 11) - 0.12, -8); place(sfx_pop(1.2), wt(8, 11) - 0.02, -6); place(sfx_pop(1.1), wt(8, 11) + 0.08, -7)
stp = T['steps']
place(sfx_impact(), stp, -7)
place(sfx_pop(1.0), stp + 0.1, -6); place(sfx_pop(1.05), wt(9, 6) - 0.1, -6)
place(sfx_pop(1.15), wt(9, 9) - 0.1, -7); place(sfx_pop(1.2), wt(9, 11) - 0.1, -7)
en = T['end']
place(sfx_pop(1.0), wt(10, 0) - 0.05, -5); place(sfx_sparkle(), wt(10, 0) + 0.05, -7)
place(sfx_pop(1.1), wt(10, 5) - 0.1, -6)
for k, wi in enumerate((6, 7, 8)): place(sfx_pop(0.95 + 0.1 * k), wt(10, wi) - 0.05, -8)
tf = wt(10, 7) + 0.3
place(sfx_pop(0.9), tf, -8)
for c in range(21): place(sfx_key(), tf + 0.25 + c / 24 + rng.uniform(-0.008, 0.008), -12 + rng.uniform(-2, 2))
t_endhit = words[-1][-1][1] + 0.7
place(sfx_impact(), t_endhit, -6)

# ======================================================== music
BPM = 112.0; beat = 60 / BPM; bar = 4 * beat
def mid(m): return 440.0 * 2 ** ((m - 69) / 12)
PROG = [([60, 64, 67, 72], 48), ([59, 62, 67, 71], 43), ([57, 60, 64, 69], 45), ([57, 60, 65, 69], 41)]   # C G Am F
TABLES = {}
def saw_table(f):
    key = int(f)
    if key not in TABLES:
        K = max(1, int(7000 / f)); x = np.arange(2048) / 2048
        TABLES[key] = sum(np.sin(2 * np.pi * k * x) / k for k in range(1, K + 1)) * (2 / np.pi)
    return TABLES[key]
def osc(f, n, cents=0.0, ph0=0.0):
    ff = f * 2 ** (cents / 1200); tab = saw_table(ff)
    ph = (ph0 + np.arange(n) * ff / SR) % 1.0; idx = ph * 2048; i0 = idx.astype(int); fr = idx - i0
    return tab[i0] * (1 - fr) + tab[(i0 + 1) % 2048] * fr
def supersaw(f, n):
    return sum(osc(f, n, c, rng.random()) for c in (-11, 0, 9)) / 3

def kick():
    d = 0.32; n = int(d * SR); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * np.cumsum(52 + 95 * np.exp(-t / 0.035)) / SR) * np.exp(-t / 0.17)
    click = hp(rng.standard_normal(n), 2500) * np.exp(-t / 0.004) * 0.4
    return np.tanh(2.2 * (body + click)) * 0.9
def clap():
    d = 0.4; n = int(d * SR); t = np.arange(n) / SR; e = np.zeros(n)
    for o in (0, 0.011, 0.022): i = int(o * SR); e[i:] += np.exp(-t[:n - i] / 0.007)
    e += 0.55 * np.exp(-t / 0.1)
    return bp(rng.standard_normal(n), 900, 6000) * e * 0.55
def hat(open_=False):
    d = 0.25 if open_ else 0.06; n = int(d * SR)
    return hp(rng.standard_normal(n), 7500) * env_exp(n, 0.09 if open_ else 0.016) * (0.5 if open_ else 0.6)
def snare():
    d = 0.22; n = int(d * SR); t = np.arange(n) / SR
    return 0.5 * bp(rng.standard_normal(n), 1200, 7000) * np.exp(-t / 0.06) + 0.25 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
KICK, CLAP, HAT, OHAT = kick(), clap(), hat(), hat(True)

drums, bass, chords, lead, pad, rise = (np.zeros(N) for _ in range(6))
kicks = []
def chord_at(bi): return PROG[bi % 4]

def stab(notes, t, dur, bright=3200, gain=0.33):
    n = int((dur + 0.15) * SR)
    s = sum(supersaw(mid(m), n) for m in notes) / len(notes)
    s = lp(s * adsr(n, 0.004, 0.08) * np.exp(-np.arange(n) / SR / (dur * 0.9)), bright)
    add_at(chords, s, t, gain)
def bass_note(root, t, dur, gain=0.5):
    n = int(dur * SR); f = mid(root - 12 if root > 45 else root); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * tt) + 0.55 * np.sin(2 * np.pi * 2 * f * tt) + 0.25 * np.sin(2 * np.pi * 3 * f * tt)
    add_at(bass, lp(np.tanh(1.6 * s) * adsr(n, 0.004, 0.05), 1100), t, gain)
def pad_chord(notes, t, dur, bright=1600, gain=0.3):
    n = int(dur * SR)
    s = sum(supersaw(mid(m), n) for m in notes) / len(notes)
    add_at(pad, lp(s * adsr(n, 0.25, 0.4), bright), t, gain)
MOTIF = [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 84, 81, 79, 76, 74, 76]      # 2 bars of 8ths, C pentatonic
def pluck(m, t, gain=0.24):
    n = int(0.32 * SR); tt = np.arange(n) / SR
    s = 0.6 * osc(mid(m), n) * np.exp(-tt / 0.07) + 0.5 * np.sin(2 * np.pi * mid(m) * tt) * np.exp(-tt / 0.16)
    add_at(lead, lp(s * adsr(n, 0.002, 0.03), 5200), t, gain)

def groove(t0, t1, with_lead_from=None, half=False):
    k = 0
    while t0 + k * beat < t1 - 1e-6:
        tb = t0 + k * beat; bi, bb = k // 4, k % 4
        notes, root = chord_at(bi)
        if half:
            if bb == 0: kicks.append(tb); add_at(drums, KICK, tb, 0.9); pad_chord(notes, tb, min(bar, t1 - tb) + 0.3); bass_note(root, tb, min(bar * 0.9, t1 - tb))
            if bb == 2: add_at(drums, CLAP, tb, 0.5)
            if bb == 2: kicks.append(tb + beat / 2); add_at(drums, KICK, tb + beat / 2, 0.6)
        else:
            kicks.append(tb); add_at(drums, KICK, tb, 1.0)
            if bb in (1, 3): add_at(drums, CLAP, tb, 0.55)
            for s16 in range(4):
                th = tb + s16 * beat / 4
                if th < t1: add_at(drums, HAT, th + (0.012 if s16 % 2 else 0), 0.16 if s16 == 2 else 0.08)
            if tb + beat / 2 < t1: add_at(drums, OHAT, tb + beat / 2, 0.1); bass_note(root, tb + beat / 2, 0.24)
            if bb == 0:
                for off, du in ((0.0, 0.3), (0.75, 0.2), (1.5, 0.3), (2.5, 0.25), (3.25, 0.3)):
                    ts = tb + off * beat
                    if ts < t1: stab(notes, ts, du)
            if with_lead_from is not None and tb >= with_lead_from:
                for e in range(2):
                    te = tb + e * beat / 2
                    if te < t1: pluck(MOTIF[(k * 2 + e) % 16], te)
        k += 1

def build(t0, t1, gain=1.0):   # snare roll + noise riser + pitch riser ending at t1
    d = t1 - t0
    for i in range(64):
        u = i / 64; ts = t0 + d * (1 - (1 - u) ** 1.6)
        if ts < t1: add_at(drums, snare(), ts, 0.12 + 0.35 * u ** 2)
    n = int(d * SR); x = rng.standard_normal(n); u = np.linspace(0, 1, n)
    add_at(rise, (bp(x, 900, 7000) * u ** 2 * 0.4 + glide(220, 1200, d, 1.4) * u ** 2 * 0.1) * gain, t0)

tA = T['study']; tBrk = T['but']; tB = T['fibre']; tH = T['keepadd']; tC = T['steps']; tEnd = t_endhit
# intro: pad + filtered stabs, build into DROP A
pad_chord(PROG[0][0], 0.0, tA / 2 + 0.3, 900, 0.32); pad_chord(PROG[1][0], tA / 2, tA / 2 + 0.3, 1400, 0.32)
build(tA - 1.6, tA)
for m in range(1, 9):
    tb = tA - m * beat
    if tb < 0.3: break
    add_at(drums, HAT, tb + beat / 2, 0.07)
    if m % 4 == 0: stab(PROG[1][0] if m <= 4 else PROG[0][0], tb, 0.5, 900, 0.3)
groove(tA, tBrk, with_lead_from=T['microbes'])
groove(tB, tH)
groove(tH, tC, half=True); build(tC - 1.7, tC, 0.9)
groove(tC, tEnd, with_lead_from=tC)
stab(PROG[0][0], tEnd, 1.4, 4200, 0.45); bass_note(48, tEnd, 1.2, 0.6)
# break: dark pad, ticking clock, reverse cymbal into DROP B
pad_chord(PROG[2][0], tBrk, tB - tBrk + 0.2, 1000, 0.36)
k = 0
while tBrk + 0.1 + k * beat < tB - 0.1: add_at(rise, sfx_tick(0.55 if k % 2 else 0.7), tBrk + 0.1 + k * beat, 0.9); k += 1
add_at(rise, sfx_revcym(tB - tBrk), tBrk, 0.9)

# sidechain pump on the tonal parts
sc_env = np.ones(N)
for tk in kicks:
    i = int(tk * SR); n = int(0.28 * SR); j = min(N, i + n)
    if i < N: sc_env[i:j] = np.minimum(sc_env[i:j], 1 - 0.6 * np.exp(-np.arange(j - i) / SR / 0.11))
tonal = (bass + chords) * sc_env + pad * (0.6 + 0.4 * sc_env) + lead
# delay on the lead, reverb send on chords, claps and lead
dly = int(0.75 * beat * SR); echo = np.zeros(N)
for tap, g in ((1, 0.35), (2, 0.18), (3, 0.08)):
    echo[tap * dly:] += g * lead[:N - tap * dly]
ir_n = int(1.6 * SR); ir = lp(rng.standard_normal(ir_n) * env_exp(ir_n, 0.35), 4000)
send = chords * 0.5 + pad * 0.4 + lead * 0.6 + drums * 0.08
wet = fftconvolve(send, ir)[:N]; wet *= 0.35 * np.abs(send).max() / (np.abs(wet).max() + 1e-9)
music = drums + tonal + echo + wet + rise

# tape stop into the break
ts0, ts1 = tBrk - 0.36, tBrk
i0, i1 = int(ts0 * SR), int(ts1 * SR); n = i1 - i0
r = (1 - np.linspace(0, 1, n)) ** 1.5
pos = i0 + np.concatenate([[0], np.cumsum(r)[:-1]])
music[i0:i1] = np.interp(pos, np.arange(N), music) * np.linspace(1, 0.2, n)
# silence the groove's tail inside the break and after the end hit (pad, ticks and cymbal are kept)
gate = np.ones(N)
gate[i1:int(tB * SR)] = 0
music = music * gate + (pad * 0.9 + rise + wet * 0.5) * (1 - gate)
end_i = int((tEnd + 0.02) * SR)
music[end_i:] = 0
music[end_i:] += (chords[end_i:] + bass[end_i:] + wet[end_i:] * 1.2)  # only the end hit rings out

music = peak_eq(hp(music, 70), 2500, -4.0, 1.0)
music = np.tanh(1.1 * music / (np.abs(music).max() + 1e-9)) * 0.9

# level: -20 LUFS over the groove, then duck -6 dB under speech
music *= 10 ** ((-20.0 - lufs(music[int(tA * SR):int(tEnd * SR)])) / 20)
speech = np.zeros(N); flat = [w for line in words for w in line]
for i, (raw, t0) in enumerate(flat):
    t1 = min(flat[i + 1][1] if i + 1 < len(flat) else t0 + 0.6, t0 + 0.9)
    speech[int(t0 * SR):int(t1 * SR)] = 1
k = int(0.12 * SR); sm = np.convolve(speech, np.ones(k) / k, mode='same')
music *= 10 ** (-6.0 * sm / 20)

fx *= 10 ** ((-9.0 - 20 * np.log10(np.abs(fx).max() + 1e-12)) / 20)
bed = music + fx
pk = np.abs(bed).max()
if pk > 0.8: bed *= 0.8 / pk
st = np.stack([bed, bed], axis=1)
dl = int(0.012 * SR); st[dl:, 1] = 0.5 * bed[dl:] + 0.5 * (music[:-dl] + fx[dl:])
wavfile.write(sys.argv[2], SR, (st * 32767).astype(np.int16))
print('bed LUFS', round(lufs(bed), 1), '| music LUFS (ducked)', round(lufs(music), 1), '| fx peak dBFS', round(20 * np.log10(np.abs(fx).max()), 1))
