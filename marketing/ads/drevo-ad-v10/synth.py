"""Original score + sound design for the Drevo ad.

Everything is synthesised here from oscillators and noise (no samples, nothing reused).
Timing comes from cues.json exported by the renderer, so every sound sits on the exact
frame of the event it belongs to. Musical grid: 100 bpm, bar 1 = the logo reveal.
"""
import json, numpy as np
from scipy import signal
import pyloudnorm as pyln

SR = 48000
rng = np.random.default_rng(7)
D = json.load(open('cues.json'))
C, S = D['cues'], D['sect']
END = S['end']
N = int(round(END * SR))
BEAT = 0.6
BAR = 4 * BEAT
R = S['reveal']                      # downbeat of bar 0
CH = S['ch']; CTA = S['cta']; LOGO = S['logo']

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def T(n): return np.arange(n) / SR
def buf(): return np.zeros((N, 2))

def add(B, sig, t, pan=0.0, g=1.0):
    """Add mono (n,) or stereo (n,2) signal at time t with equal-power pan."""
    i0 = int(round(t * SR))
    if i0 >= N: return
    if sig.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sig = np.stack([sig * np.cos(a), sig * np.sin(a)], 1) * np.sqrt(2)
    j0 = max(0, -i0); i0 = max(0, i0)
    n = min(len(sig) - j0, N - i0)
    if n > 0: B[i0:i0 + n] += sig[j0:j0 + n] * g

def sos(kind, f, order=2):
    f = np.atleast_1d(f) / (SR / 2)
    f = np.clip(f, 1e-4, 0.999)
    return signal.butter(order, f if len(f) > 1 else f[0], btype=kind, output='sos')

def filt(x, kind, f, order=2):
    return signal.sosfilt(sos(kind, f, order), x, axis=0)

def sweep(x, kind, fcurve, block=256, order=2):
    """Time-varying Butterworth filter (cutoff updated per block, state carried)."""
    y = np.zeros_like(x); zi = None
    for i in range(0, len(x), block):
        f = float(fcurve[min(i, len(fcurve) - 1)])
        s = sos(kind, f, order)
        if zi is None or zi.shape[0] != s.shape[0]:
            zi = signal.sosfilt_zi(s) * 0
            if x.ndim == 2: zi = np.repeat(zi[:, :, None], x.shape[1], 2)
        y[i:i + block], zi = signal.sosfilt(s, x[i:i + block], axis=0, zi=zi)
    return y

def adsr(n, a, d, s, r, hold=None):
    t = T(n); hold = (n / SR - r) if hold is None else hold
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = t > hold
    e[rel] *= np.exp(-(t[rel] - hold) / max(r / 4, 1e-4))
    return e

def saw(f, n, ph0=0.0):
    inc = np.broadcast_to(np.asarray(f, float) / SR, (n,))
    ph = (ph0 + np.cumsum(inc)) % 1.0
    y = 2 * ph - 1
    m = ph < inc; tt = ph[m] / inc[m]; y[m] -= tt + tt - tt * tt - 1
    m = ph > 1 - inc; tt = (ph[m] - 1) / inc[m]; y[m] -= tt * tt + tt + tt + 1
    return y

def noise(n): return rng.standard_normal(n)
def mx(*xs):
    n = max(len(v) for v in xs); o = np.zeros(n)
    for v in xs: o[:len(v)] += v
    return o
def sat(x, k=1.5): return np.tanh(k * x) / np.tanh(k)

# ---------------------------------------------------------------- reverb / delay
def make_ir(rt_lo=2.6, rt_mid=2.1, rt_hi=1.1, pre=0.022, length=3.2):
    n = int(length * SR); t = T(n); ir = np.zeros((n, 2))
    for ch in range(2):
        w = rng.standard_normal(n)
        lo = filt(w, 'lowpass', 500); mid = filt(w, 'bandpass', [500, 4000]); hi = filt(w, 'highpass', 4000)
        e = lambda rt: np.exp(-6.91 * t / rt)
        ir[:, ch] = lo * e(rt_lo) + mid * e(rt_mid) + hi * e(rt_hi) * 0.6
    ir[:int(pre * SR)] = 0
    for d, g in [(0.011, .5), (0.017, .4), (0.023, .32), (0.031, .25)]:   # early reflections
        k = int(d * SR); ir[k, 0] += g * .35; ir[int(k * 1.13), 1] += g * .35
    ir /= np.sqrt((ir ** 2).sum() / 2)
    return ir

IR = make_ir()
IR_BIG = make_ir(3.6, 3.0, 1.6, 0.03, 4.5)
def reverb(x, ir=IR):
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.stack([signal.fftconvolve(x[:, 0], ir[:, 0])[:len(x)], signal.fftconvolve(x[:, 1], ir[:, 1])[:len(x)]], 1)
    return y

def pingpong(x, d=0.45, fb=0.38, taps=6):
    if x.ndim == 1: x = np.stack([x, x], 1) * .7
    y = np.zeros_like(x); k = int(d * SR); src = x.copy()
    for i in range(1, taps + 1):
        src = filt(src, 'lowpass', 5200 - i * 500)
        sh = np.zeros_like(x); sh[k * i:] = src[:len(x) - k * i] * (fb ** i)
        if i % 2: sh = sh[:, ::-1]
        y += sh
    return y

# ---------------------------------------------------------------- instruments
def ep_note(m, dur, vel=0.8):
    """FM electric piano (two-operator body + decaying tine)."""
    f = mtof(m); rel = 0.35; n = int((dur + rel + 0.1) * SR); t = T(n)
    idx = vel * (1.6 * np.exp(-t / 0.32) + 0.22)
    body = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    body2 = np.sin(2 * np.pi * f * 1.0018 * t + idx * .9 * np.sin(2 * np.pi * f * 1.0018 * t))
    tine = np.sin(2 * np.pi * f * 7.02 * t) * 0.06 * vel * np.exp(-t / 0.05)
    dec = np.exp(-t / (0.9 + 260 / f))
    env = np.minimum(1, t / 0.003) * dec * adsr(n, .001, 10, 1, rel, hold=dur)
    l = (body * .62 + body2 * .38 + tine) * env * vel
    trem = 0.5 + 0.5 * np.sin(2 * np.pi * 4.2 * t)
    return np.stack([l * (0.82 + .18 * trem), l * (0.82 + .18 * (1 - trem))], 1)

def pad_chord(notes, dur, att=0.9, rel=1.6, cut=2200, bright=None, hp=170):
    n = int((dur + rel) * SR); out = np.zeros((n, 2))
    for k, m in enumerate(notes):
        f = mtof(m)
        for j, dc in enumerate([-11, -4, 0, 5, 12]):
            v = saw(f * 2 ** (dc / 1200), n, rng.random())
            pan = (j - 2) / 2.6 * (1 if k % 2 else -1)
            a = (pan + 1) * np.pi / 4
            out[:, 0] += v * np.cos(a); out[:, 1] += v * np.sin(a)
    out /= (len(notes) * 5) ** .5 * 1.6
    out = filt(out, 'lowpass', cut, order=2)
    out = filt(out, 'highpass', hp, order=2)
    out *= adsr(n, att, 3, .85, rel, hold=dur)[:, None]
    return out

def sub(m, dur, vel=1.0):
    f = mtof(m); n = int((dur + .2) * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) + .22 * np.sin(4 * np.pi * f * t) + .07 * np.sin(6 * np.pi * f * t)
    env = np.minimum(1, t / .006) * adsr(n, .006, .5, .7, .12, hold=dur)
    return sat(x * env * vel, 1.4)

def bass(m, dur, vel=1.0, body=.34, lp=260):
    s = filt(sub(m, dur, vel), 'lowpass', lp)
    n = len(s); t = T(n); f = mtof(m)
    b = saw(f, n) * .6 + saw(f * 2.003, n) * .4
    env = np.minimum(1, t / .004) * adsr(n, .004, .18, .45, .1, hold=dur)
    b = sweep(b * env, 'lowpass', 300 + 1500 * np.exp(-t / .07), block=128)
    b = filt(b, 'highpass', 140)
    return s + sat(b * vel, 1.6) * body

def kick(v=1.0, tight=False):
    n = int(.6 * SR); t = T(n)
    f = 50 + 110 * np.exp(-t / .04)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / (.13 if tight else .17))
    click = filt(noise(n), 'bandpass', [2000, 9000]) * np.exp(-t / .006) * .9
    knock = np.sin(2 * np.pi * 190 * t) * np.exp(-t / .022) * .5
    return sat((body + click + knock) * v, 1.8)

def snap(v=1.0):
    n = int(.4 * SR); t = T(n); x = np.zeros(n)
    for d in (0, .009, .018):
        k = int(d * SR); x[k:] += noise(n - k) * np.exp(-T(n - k) / (.012 if d < .018 else .11))
    x = filt(x, 'bandpass', [1100, 5200]) + .25 * np.sin(2 * np.pi * 210 * t) * np.exp(-t / .03)
    return x * v * .6

def shaker(v=1.0, open_=False):
    n = int((.16 if open_ else .07) * SR); t = T(n)
    x = filt(noise(n), 'highpass', 7000 if not open_ else 6000) * np.exp(-t / (.045 if open_ else .016))
    x *= np.minimum(1, t / .002)
    return x * v * .5

def bell(m, dur=.6, v=1.0, ratio=2.76, bright=1.0):
    f = mtof(m); n = int(dur * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t + bright * 1.2 * np.exp(-t / .05) * np.sin(2 * np.pi * f * ratio * t))
    x += .35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / (dur * .18))
    return x * np.exp(-t / (dur * .32)) * np.minimum(1, t / .0015) * v

def pluck(m, v=1.0):
    f = mtof(m); n = int(.9 * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t / .03) * np.sin(2 * np.pi * f * 3 * t))
    return filt(x * np.exp(-t / .22) * np.minimum(1, t / .002) * v, 'lowpass', 6000)

def whoosh(dur, f0=350, f1=3200, f2=700, peak=.6, v=1.0, pan0=-.6, pan1=.6):
    n = int(dur * SR); t = T(n) / dur
    fc = np.where(t < peak, f0 * (f1 / f0) ** (t / peak), f1 * (f2 / f1) ** ((t - peak) / (1 - peak)))
    x = sweep(noise(n), 'bandpass', fc, block=128) if False else None
    w = noise(n); y = np.zeros(n); zi = None
    for i in range(0, n, 128):
        f = fc[i]; s = sos('bandpass', [f * .6, min(f * 1.6, 20000)]); zi = signal.sosfilt_zi(s) * 0 if zi is None else zi
        y[i:i + 128], zi = signal.sosfilt(s, w[i:i + 128], zi=zi)
    env = np.sin(np.pi * np.clip(t / peak * .5, 0, .5)) ** 2 * np.where(t < peak, 1, np.exp(-(t - peak) / (1 - peak) * 3.2))
    y *= env * v * 2.2
    pan = pan0 + (pan1 - pan0) * (t ** 1.2)
    a = (pan + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)], 1) * np.sqrt(2)

def riser(dur, v=1.0):
    n = int(dur * SR); t = T(n) / dur
    fc = 300 * (9000 / 300) ** (t ** 1.6)
    nz = sweep(noise(n)[:, None].repeat(2, 1) + noise(n)[:, None] * [[.3, -.3]], 'bandpass_hack', fc) if False else None
    w = np.stack([noise(n), noise(n)], 1)
    y = sweep(w, 'lowpass', fc, block=128)
    y = filt(y, 'highpass', 180)
    tone = saw(mtof(35) * 2 ** (t * 2.0), n) * .5 + saw(mtof(47) * 2 ** (t * 2.0) * 1.004, n) * .4
    tone = sweep(tone, 'lowpass', 400 + 5000 * t ** 2, block=128)
    env = t ** 2.2
    out = y * env[:, None] * .9 + np.stack([tone, tone], 1) * (env * .35)[:, None]
    return out * v

def boom(v=1.0, f0=95, f1=42, dec=1.4):
    n = int((dec * 2.2) * SR); t = T(n)
    f = f1 + (f0 - f1) * np.exp(-t / .09)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec * 1.0)
    x += filt(noise(n), 'lowpass', 1400) * np.exp(-t / .07) * .5
    return sat(x * v, 1.3)

def click(v=1.0, f=1700, bright=4500):
    n = int(.06 * SR); t = T(n)
    x = filt(noise(n), 'bandpass', [bright * .6, min(bright * 1.4, 20000)]) * np.exp(-t / .0018) * .9
    x += np.sin(2 * np.pi * f * t) * np.exp(-t / .012) * .55
    return x * v

def impact(v=1.0, body_f=160):
    n = int(.7 * SR); t = T(n)
    crack = filt(noise(n), 'bandpass', [1200, 7000]) * np.exp(-t / .028) * np.minimum(1, t / .0008)
    body = np.sin(2 * np.pi * np.cumsum(body_f * (1 + .6 * np.exp(-t / .02))) / SR) * np.exp(-t / .12)
    air = filt(noise(n), 'highpass', 6000) * np.exp(-t / .25) * .25
    return sat((crack * .8 + body * .7 + air) * v, 1.5)

def shimmer(dur=2.5, v=1.0, base=86):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for k, m in enumerate([base, base + 4, base + 7, base + 11, base + 14, base + 16]):
        f = mtof(m) * (1 + .002 * rng.standard_normal())
        x += np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t / (dur * (.25 + .05 * k))) * (1 - .1 * k)
    return x * np.minimum(1, t / .02) * v / 4

# ---------------------------------------------------------------- buses
MUS = buf(); SFX = buf(); VERB = buf(); BIGV = buf(); DLY = buf()

# chords (upper structure, bass)
DMAJ9 = ([57, 61, 64, 66], 38); BM9 = ([57, 61, 62, 66], 35); GMAJ9 = ([57, 59, 62, 66], 31); ASUS = ([57, 59, 62, 64], 33); A13 = ([57, 59, 61, 64], 33)
PROG = [DMAJ9, BM9, GMAJ9, ASUS]

# ---- HOOK: airy Bm(add9) bed, very soft
hook_pad = pad_chord([66, 71, 73, 74], S['prob'] + .5, att=.35, rel=1.2, cut=1800)
add(MUS, hook_pad, 0, g=.4)
add(MUS, filt(sub(35, S['prob'] + .4, .16), 'lowpass', 200), 0)

add(SFX, riser(1.12, .8), 2.0, g=.3)                        # pressure under the flood, peaks at the whip

# ---- PROBLEM: pulse on the beat grid, ticking 8ths, dark pad; builds to the pull-back
P0, P1 = S['prob'] + .35, S['turn']
pad1 = pad_chord([47, 54, 61, 62], 3.0, att=.8, rel=1.0, cut=1100, hp=120)
pad2 = pad_chord([43, 50, 59, 61], 2.9, att=.6, rel=1.4, cut=1300, hp=120)
add(MUS, pad1, P0 - .3, g=.38); add(MUS, pad2, P0 + 2.7, g=.38)
k0 = int(np.ceil(P0 / BEAT))
for k in range(k0, int(8.4 / BEAT) + 1):
    tb = k * BEAT; prog = (tb - P0) / (8.4 - P0)
    add(MUS, kick(.55 + .3 * prog, tight=True), tb, g=.6)            # heartbeat
    add(MUS, shaker(.35 + .4 * prog), tb + BEAT / 2, pan=.25, g=.85)   # clock tick
    add(MUS, shaker(.2 + .25 * prog), tb, pan=-.25, g=.6)
    for h in (0, .5):                                                  # bass pulse in 8ths
        add(MUS, bass(35 + (0 if tb < 6.0 else -4), BEAT / 2 - .04, .36 + .2 * prog, body=.28, lp=200), tb + h * BEAT)

# ---- TURN: everything drops, one soft chord, then the riser and a breath
add(MUS, ep_note(59, 2.2, .55), S['turn'] + .02, g=.8); add(MUS, ep_note(66, 2.2, .45), S['turn'] + .05, g=.68)
add(VERB, ep_note(59, 2.2, .55), S['turn'] + .02, g=.4)
add(MUS, pad_chord([47, 54, 59, 62], 2.6, att=1.2, rel=.6, cut=1000, hp=110), S['turn'], g=.45)
add(MUS, ep_note(57, 1.6, .5), S['turn2'] + .02, g=.76); add(MUS, ep_note(64, 1.6, .45), S['turn2'] + .05, g=.64)
add(VERB, ep_note(64, 1.6, .5), S['turn2'] + .05, g=.4)
rz = riser(R - .15 - S['turn2'], 1.0); add(SFX, rz, S['turn2'], g=.42)

# ---- REVEAL + GROOVE (bars from the reveal), CTA, FINAL
nbars = int(np.ceil((LOGO - R) / BAR))
def chord_at(bar): return PROG[bar % 4]
for b in range(nbars):
    tb = R + b * BAR
    if tb >= LOGO - 1e-6: break
    up, bass_m = chord_at(b)
    cta = tb >= CTA - 1e-6
    sec = 0 if b == 0 else 1 if tb < CH[1] - 1e-6 else 2 if tb < CH[2] - 1e-6 else 3
    if cta: up, bass_m = GMAJ9
    # pad (whole bar, overlapping release)
    lift = [0, 0, 5, 12][min(sec, 3)]
    pnotes = [bass_m + 12] + up + ([up[-1] + 12] if sec >= 3 else [])
    add(MUS, pad_chord(pnotes, BAR, att=.5 if b else .05, rel=1.2, cut=1600 + 600 * min(sec, 3)), tb, g=.36 if not cta else .38)
    # keys comping
    if b == 0:
        for m in up: add(MUS, ep_note(m + 12, 2.2, .95), tb, g=.42); add(VERB, ep_note(m + 12, 2.2, .9), tb, g=.35)
    elif not cta:
        voic = [up[1], up[2], up[3], up[0] + 12]
        for bt, dur, vel in [(0, 1.4, .78), (1.5, .35, .5), (2.5, .5, .62), (3.5, .3, .45)]:
            for j, m in enumerate(voic): add(MUS, ep_note(m, dur * BEAT, vel * (1 - .06 * j)), tb + bt * BEAT + j * .006, g=.38)
            add(MUS, ep_note(up[3] + 12, dur * BEAT, vel * (.55 if sec >= 3 else .4)), tb + bt * BEAT + .03, pan=.2, g=.3)
        add(VERB, ep_note(up[-1] + 12, BEAT, .5), tb, g=.18)
    else:
        for j, m in enumerate(up): add(MUS, ep_note(m + (12 if j == 3 else 0), BAR - .2, .62), tb + j * .03, g=.5)
    # bass
    if b > 0 and not cta:
        for bt, dur, iv in [(0, 1.3, 0), (1.5, .4, 0), (2.5, .6, 7 if b % 4 != 3 else 0), (3.5, .4, 12)]:
            add(MUS, bass(bass_m + iv, dur * BEAT, .8), tb + bt * BEAT, g=.5)
    elif b == 0:
        add(MUS, bass(bass_m, BAR * .9, .9, body=.22, lp=220), tb, g=.52)
    # drums (enter on the chapter-1 pickup, bar 1)
    if b >= 1 and not cta:
        kpat = [0, 2.5] if sec < 3 else [0, 1.75, 2.5]
        for bt in kpat: add(MUS, kick(.9 if bt == 0 else .6), tb + bt * BEAT, g=.72)
        add(MUS, snap(.8), tb + 2 * BEAT, pan=.05, g=.55); add(VERB, snap(.8), tb + 2 * BEAT, g=.3)
        for s16 in range(16):
            sw = .1 * BEAT / 4 if s16 % 2 else 0
            v = [.7, .3, .45, .3][s16 % 4] * (1 if sec >= 2 else .8)
            add(MUS, shaker(v), tb + s16 * BEAT / 4 + sw, pan=.35 if s16 % 2 else .2, g=.8)
        if sec >= 2:
            for bt in (.5, 1.5, 2.5, 3.5): add(MUS, shaker(.4, True), tb + bt * BEAT, pan=-.3, g=.6)
    # pluck arpeggio (chapter 2 onwards)
    if sec >= 2 and not cta:
        notes = sorted(up) + [up[0] + 12, up[1] + 12]
        seq = [notes[i] + 12 for i in [0, 1, 2, 3, 4, 3, 2, 1]]
        for i, m in enumerate(seq):
            add(MUS, pluck(m, .5 if i % 2 else .62), tb + i * BEAT / 2, pan=-.3 + .6 * (i % 2), g=.26)
            add(DLY, pluck(m, .5), tb + i * BEAT / 2, g=.16)
# chapter pickups: reverse swell into each chapter downbeat + soft bell
for i, tc in enumerate(CH):  # noqa
    sw = whoosh(.75, 600, 6000, 4000, peak=.92, v=.5, pan0=.5, pan1=-.3)
    add(SFX, sw, tc - .68, g=.5)
    add(SFX, bell([74, 78, 81][i] + 12, .9, .5), tc, pan=0, g=.22); add(VERB, bell([74, 78, 81][i] + 12, .9, .5), tc, g=.3)

# CTA: drop to keys + pad, small riser into the logo
add(SFX, whoosh(.9, 2200, 500, 180, peak=.25, v=.8, pan0=0, pan1=0), CTA, g=.45)
add(SFX, riser(LOGO - .12 - (CTA + .8), .7), CTA + .8, g=.4)
# FINAL: logo hit and ring-out
fup, fb = DMAJ9
add(MUS, pad_chord([fb + 12] + fup + [fup[-1] + 12], END - LOGO - .2, att=.05, rel=1.4, cut=2600), LOGO, g=.42)
for j, m in enumerate(fup): add(MUS, ep_note(m + 12, 3.2, .9), LOGO + j * .012, g=.4); add(VERB, ep_note(m + 12, 3.2, .9), LOGO, g=.3)
add(MUS, bass(fb, 3.0, 1.0, body=.2, lp=200), LOGO, g=.5)
for i, m in enumerate([86, 90, 93, 97, 98]):
    add(MUS, pluck(m, .4), LOGO + 1.6 + i * BEAT / 2, pan=-.4 + .2 * i, g=.2); add(DLY, pluck(m, .35), LOGO + 1.6 + i * BEAT / 2, g=.12)

# ---------------------------------------------------------------- sound design from cues
pent = [83, 86, 88, 90, 93, 95, 98]
for c in C:
    t, ty = c['t'], c['type']
    if ty == 'bubble':
        i = c['i']; m = pent[min(i, 6)]
        b = mx(bell(m, .7, .55, ratio=3.01), bell(m + 7, .5, .25, ratio=3.01))
        add(SFX, b, t, pan=-.15 + .05 * i, g=.44); add(VERB, b, t, g=.26)
    elif ty == 'flood':
        i = c['i']; m = pent[i % 7] - 12 * (i % 2)
        b = filt(bell(m, .5, .4, ratio=3.01), 'lowpass', 4500)
        add(SFX, b, t, pan=float(rng.uniform(-.8, .8)), g=.15 + .2 * min(i, 20) / 20); add(VERB, b, t, g=.16)
    elif ty == 'whoosh':
        add(SFX, whoosh(c['dur'] + .35, 260, 4200, 900, peak=.55, v=1.0, pan0=.2, pan1=-.2), t - .1, g=.42)
    elif ty == 'pop':
        m = [71, 74, 78, 81][c['i']]; n = int(.25 * SR); tt = T(n)
        f = mtof(m) * (1 + 1.3 * np.exp(-tt / .012))
        p = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / .07) + np.sin(2 * np.pi * 95 * tt) * np.exp(-tt / .05) * .6  # same length
        add(SFX, p, t + .03, pan=-.3 + .2 * c['i'], g=.25); add(VERB, p, t + .03, g=.18)
    elif ty == 'line':
        add(SFX, whoosh(c['dur'] + .1, 700, 3800, 2600, peak=.85, v=.45, pan0=-.4, pan1=.4), t, g=.25)
    elif ty == 'badge':
        add(SFX, bell(100, .35, .5, ratio=2.0), t, pan=.3, g=.2)
    elif ty == 'stamp':
        add(SFX, boom(1.0, 120, 48, .22), t, g=.5); add(SFX, impact(.8, 140), t, g=.3); add(SFX, filt(noise(int(.08 * SR)) * np.exp(-T(int(.08 * SR)) / .02), 'lowpass', 2200), t, g=.4)
        add(VERB, boom(.6, 120, 48, .2), t, g=.25)
    elif ty == 'pull':
        add(SFX, whoosh(.55, 500, 2400, 300, peak=.85, v=.7), t, g=.4)
    elif ty == 'low':
        add(SFX, boom(.9, 80, 38, 1.2), t, g=.55); add(BIGV, boom(.5, 80, 38, .8), t, g=.2)
    elif ty == 'hit':
        add(SFX, boom(1.0, 100, 40, 1.5), t, g=.62); add(SFX, impact(1.0), t, g=.42); add(BIGV, impact(.8), t, g=.3)
        imp = filt(noise(int(.5 * SR)), 'lowpass', 3500) * np.exp(-T(int(.5 * SR)) / .09)
        add(SFX, imp, t, g=.35); add(BIGV, imp, t, g=.35)
        sh = shimmer(3.0, 1.0, 86); add(SFX, sh, t + .02, g=.18); add(BIGV, sh, t, g=.3)
    elif ty == 'rise':
        add(SFX, whoosh(.85, 300, 2600, 1200, peak=.5, v=.75, pan0=0, pan1=0), t - .05, g=.4)
    elif ty == 'tap':
        add(SFX, click(1.0, 1650, 4200), t, g=.44)
    elif ty == 'press':
        add(SFX, click(.7, 1400, 3600), t, g=.36)
    elif ty == 'release':
        add(SFX, click(.6, 1900, 5000), t, g=.3)
    elif ty == 'key':
        add(SFX, click(.55, float(rng.uniform(900, 1300)), float(rng.uniform(3500, 5500))), t, pan=float(rng.uniform(-.1, .1)), g=.32)
    elif ty == 'zoomin':
        add(SFX, whoosh(.55, 500, 2600, 1800, peak=.7, v=.5 if c.get('soft') else .6, pan0=-.2, pan1=.2), t - .05, g=.32)
        add(SFX, filt(boom(.4, 70, 50, .25), 'lowpass', 300), t + .45, g=.25)
    elif ty == 'zoomout':
        add(SFX, whoosh(.5, 2200, 900, 400, peak=.25, v=.45, pan0=.2, pan1=-.2), t - .02, g=.4)
    elif ty == 'comment':
        n = int(.22 * SR); tt = T(n); f = 820 * (1 + .5 * (1 - np.exp(-tt / .02)))
        p = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / .06) * np.minimum(1, tt / .002)
        add(SFX, p, t, pan=-.35, g=.26); add(VERB, p, t, g=.12)
    elif ty == 'final':
        add(SFX, boom(1.0, 100, 38, 1.7), t, g=.62); add(SFX, impact(.9, 175), t, g=.38); add(BIGV, impact(.8), t, g=.28)
        imp = filt(noise(int(.6 * SR)), 'lowpass', 3000) * np.exp(-T(int(.6 * SR)) / .1)
        add(SFX, imp, t, g=.3); add(BIGV, imp, t, g=.4)
        sh = shimmer(3.8, 1.0, 86); add(SFX, sh, t, g=.2); add(BIGV, sh, t, g=.35)
    elif ty == 'price':
        for k in range(9):                                     # count-up ticks RM0 -> RM35
            tk = t + .55 * (1 - (1 - k / 8) ** 2.2)
            add(SFX, click(.55, 1500 + 120 * k, 5200), tk, g=.26)
        add(SFX, bell(93, .5, .45), t + .58, g=.16); add(VERB, bell(93, .5, .45), t + .58, g=.2)
    elif ty == 'pill':
        b = mx(bell(98, 1.0, .55), bell(105, .8, .3))
        add(SFX, b, t, g=.2); add(VERB, b, t, g=.32)

# ---------------------------------------------------------------- mix
# sidechain: music ducks under the groove kick (subtle) and under the big hits
t_all = T(N); duck = np.ones(N)
for b in range(nbars):
    tb = R + b * BAR
    if 1 <= b and tb < CTA - 1e-6:
        for bt in (0, 2.5):
            i0 = int((tb + bt * BEAT) * SR); seg = np.arange(N - i0) / SR
            duck[i0:] = np.minimum(duck[i0:], 1 - .22 * np.exp(-seg / .11)) if len(seg) else duck[i0:]
for tt_ in (R, LOGO, 8.4):
    i0 = int(tt_ * SR); seg = np.arange(N - i0) / SR; duck[i0:] = np.minimum(duck[i0:], 1 - .45 * np.exp(-seg / .5))
MUS *= duck[:, None]
# CTA: low-pass sweep on the music bus while the phone recedes, reopening on the logo
fc = np.full(N, 18000.0)
a, b2 = int(CTA * SR), int((CTA + .9) * SR); fc[a:b2] = 18000 * (2000 / 18000) ** np.linspace(0, 1, b2 - a); fc[b2:int(LOGO * SR)] = 2000
MUS = sweep(MUS, 'lowpass', fc, block=512)

wet = reverb(VERB, IR) * .5 + reverb(BIGV, IR_BIG) * .55 + reverb(pingpong(DLY), IR) * .25 + pingpong(DLY) * .7
mus_v = reverb(MUS * .12, IR)
mix = MUS * 1.0 + mus_v + SFX * 1.15 + wet
mix = filt(mix, 'highpass', 28)
# gentle tilt: tame 2-4 kHz harshness a touch, add air
mix = mix - .38 * filt(mix, 'lowpass', 75) + .14 * filt(mix, 'highpass', 9000)
np.save('stems.npy', np.stack([MUS + mus_v, SFX, wet]).astype(np.float32))

def limiter(x, ceil_db=-1.3, look=.003, rel=.08):
    c = 10 ** (ceil_db / 20); pk = np.max(np.abs(x), 1)
    k = int(look * SR); pk = np.maximum.accumulate(np.concatenate([pk[k:], np.zeros(k)])[::-1])[::-1] if False else pk
    # windowed max (lookahead)
    from scipy.ndimage import maximum_filter1d
    pk = maximum_filter1d(pk, size=2 * k + 1)
    g = np.minimum(1, c / np.maximum(pk, 1e-9))
    # smooth release (one-pole), instant attack
    out = np.empty_like(g); s = 1.0; a = np.exp(-1 / (rel * SR))
    for i in range(len(g)):
        s = g[i] if g[i] < s else a * s + (1 - a) * g[i]; out[i] = s
    return x * out[:, None]

meter = pyln.Meter(SR)
mix /= np.max(np.abs(mix)) + 1e-9
L = meter.integrated_loudness(mix); mix *= 10 ** ((-14.0 - L) / 20)
mix = limiter(mix, -1.3)
L2 = meter.integrated_loudness(mix); mix *= 10 ** ((-14.0 - L2) / 20); mix = limiter(mix, -1.3)
# fade the last 60 ms to silence (clean loop point)
f = int(.06 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None]
from scipy.io import wavfile
wavfile.write('score.wav', SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
up = signal.resample_poly(mix, 4, 1, axis=0)
print('LUFS', round(meter.integrated_loudness(mix), 2), 'samplepeak dB', round(20 * np.log10(np.max(np.abs(mix))), 2), 'truepeak dB', round(20 * np.log10(np.max(np.abs(up))), 2), 'len', len(mix) / SR)
np.save('mix.npy', mix.astype(np.float32))
