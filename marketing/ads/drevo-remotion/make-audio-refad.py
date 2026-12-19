# python3 make-audio-refad.py -> public/audio/refad-ms.wav
# Sound for the reference ad rebuild (src/refad/RefAd10.jsx). Reads the SAME src/refad/timeline.json as the picture.
# Kit from MOTION_DESIGN.md section 5: thock (landing), bell (glassy FM pluck), swell (reversed bell INTO a hit,
# never a noise whoosh), bloop (rising pop per word), a press on every tap, a soft tick per typed key.
# One music bed under all of it, A minor pentatonic, dipping a third of a second under each big hit.
# Finish: -14 LUFS integrated, true peak under -2 dBTP.
import json, os
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
import pyloudnorm as pyln
from scipy.io import wavfile

SR = 48000
T = json.load(open('src/refad/timeline.json'))
FPS, DUR, M = T['fps'], T['dur'], T['marks']
N = int(SR * DUR / FPS) + SR // 2          # a little tail, trimmed at the end
fx = np.zeros(N); bed = np.zeros(N)
sec = lambda f: f / FPS
note = lambda n: 440.0 * 2 ** (n / 12)     # semitones from A4
PENTA = [0, 3, 5, 7, 10]                   # A C D E G
def pent(i, base=0):
    o, k = divmod(i, 5); return note(base + PENTA[k] + 12 * o)

def env(n, a, d):
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    ai = max(1, int(a * SR)); e[:ai] *= np.linspace(0, 1, ai)
    return e

def put(buf, t, x, g=1.0):
    i = int(t * SR)
    if i >= len(buf): return
    x = x[: len(buf) - i]; buf[i:i + len(x)] += g * x

def bell(f, d=0.9):
    n = int(SR * d * 3); t = np.arange(n) / SR; e = env(n, 0.002, d * 0.45)
    mod = 1.8 * np.exp(-t / 0.12) * np.sin(2 * np.pi * f * 3.5 * t)
    return e * (np.sin(2 * np.pi * f * t + mod) + 0.25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.2))

def thock(f, g_sub=1.0):
    n = int(SR * 0.5); t = np.arange(n) / SR
    pf = f * (1 + 0.6 * np.exp(-t / 0.018))                  # the body drops into place
    body = np.sin(2 * np.pi * np.cumsum(pf) / SR) * env(n, 0.001, 0.09)
    click = np.sin(2 * np.pi * 3200 * t) * env(n, 0.0003, 0.004) * 0.5
    sub = np.sin(2 * np.pi * 55 * t) * env(n, 0.004, 0.16) * 0.6 * g_sub
    return body + click + sub

def bloop(f):
    n = int(SR * 0.16); t = np.arange(n) / SR
    pf = f * (1 + 0.5 * (1 - np.exp(-t / 0.03)))
    return np.sin(2 * np.pi * np.cumsum(pf) / SR) * env(n, 0.002, 0.045)

def tick(f=2600, g=1.0):
    n = int(SR * 0.03); t = np.arange(n) / SR
    return g * (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 1.5 * t)) * env(n, 0.0004, 0.006)

def swell(f, length):
    b = bell(f, d=length)[: int(SR * length)]
    b = b[::-1] * np.linspace(0.2, 1, len(b)) ** 2           # reversed bell rising INTO the hit
    return b

def swell_into(t_hit, f, length, g):
    put(fx, t_hit - length, swell(f, length), g)

# ---------------- the music bed: soft pad, A minor pentatonic, gentle 8th pluck ----------------
BEAT = 60 / 112.5
def pad_chord(freqs, t0, t1, g):
    n = int((t1 - t0) * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for fr in freqs:
        for det in (-0.12, 0.12):
            ff = fr * 2 ** (det / 12)
            x += np.sin(2 * np.pi * ff * t) + 0.3 * np.sin(2 * np.pi * 2 * ff * t) + 0.12 * np.sin(2 * np.pi * 3 * ff * t)
    a = min(int(0.5 * SR), n // 3); r = min(int(0.6 * SR), n // 3)
    e = np.ones(n); e[:a] = np.linspace(0, 1, a); e[-r:] = np.linspace(1, 0, r)
    put(bed, t0, x * e / len(freqs), g)

chords = [([note(-12), note(-9), note(-5), note(0)], 0.0),        # Am
          ([note(-16), note(-12), note(-9), note(-5)], 4 * BEAT),  # F
          ([note(-14), note(-10), note(-7), note(-2)], 8 * BEAT),  # G
          ([note(-12), note(-9), note(-5), note(3)], 12 * BEAT)]   # Am (add C)
for i, (ch, t0) in enumerate(chords):
    t1 = chords[i + 1][1] + 0.6 if i + 1 < len(chords) else sec(DUR) + 0.5
    pad_chord(ch, t0, t1, 0.10)
arp = [0, 2, 4, 3, 1, 3, 2, 4]
for k in range(int(sec(DUR) / (BEAT / 2))):
    t0 = k * BEAT / 2
    if t0 < sec(M['rise']): continue                                # the opener is the line alone
    put(bed, t0, bell(pent(arp[k % 8], -12), d=0.35), 0.05 + 0.03 * (t0 > sec(M['zoomCard'])))
# a soft low pulse on each beat once the page has landed
for k in range(int(sec(DUR) / BEAT)):
    t0 = k * BEAT
    if sec(M['flat']) <= t0 < sec(M['statement']): put(bed, t0, thock(110, 0.5), 0.10)
sos = butter(2, 4200, 'lowpass', fs=SR, output='sos'); bed = sosfilt(sos, bed)

# ---------------- effects, cue by cue ----------------
words = M['words']
for i, f in enumerate(words): put(fx, sec(f), bloop(pent(5 + i * 2)), 0.30)       # Halaman / Drevo / anda
put(fx, sec(words[2] + 4), bell(pent(9), 0.7), 0.14)                               # "anda" flashes red
swell_into(sec(M['flat']), pent(5, -12), 1.15, 0.28)                               # the page rises...
put(fx, sec(M['flat']), thock(220), 0.55); put(fx, sec(M['flat']), bell(pent(5), 1.2), 0.16)   # ...and lands flat
put(fx, sec(M['click1']), thock(440, 0.3), 0.38)                                   # tap on Promosi
put(fx, sec(M['pop']), bloop(pent(7)), 0.34); put(fx, sec(M['pop']), bell(pent(10), 0.8), 0.15)  # wizard pops
swell_into(sec(M['zoomIn'] + 12), pent(7, -12), 0.4, 0.16)                         # push into the wizard
for j, f in enumerate(T['keys']):                                                  # each typed key
    put(fx, sec(f), tick(2300 + (j % 4) * 180), 0.13 if j < 4 else 0.09)
put(fx, sec(M['click2']), thock(440, 0.3), 0.40)                                   # tap Save
put(fx, sec(M['click2'] + 2), bell(pent(12), 0.9), 0.14)
swell_into(sec(M['zoomCard'] + 2), pent(8, -12), 0.5, 0.26)                        # the hard zoom
put(fx, sec(M['zoomCard'] + 2), thock(196), 0.6); put(fx, sec(M['zoomCard'] + 2), bell(pent(8), 1.3), 0.2)
# counters: a tick on every change, rising as they speed up; taps get a brighter blip
def count(f, to):
    k = min(1, max(0, (f - M['countFrom']) / (M['countTo'] - M['countFrom']))); return round(to * k ** 2.2)
pv = pt = 0
for f in range(M['countFrom'], M['countTo'] + 1):
    v, tp = count(f, T['views']), count(f, T['taps'])
    k = (f - M['countFrom']) / (M['countTo'] - M['countFrom'])
    if v != pv: put(fx, sec(f), tick(1800 + 1400 * k), 0.05 + 0.05 * k)
    if tp != pt: put(fx, sec(f) + 0.008, bloop(pent(10 + int(k * 4))), 0.07)
    pv, pt = v, tp
put(fx, sec(M['countTo']), bell(pent(12), 1.0), 0.16)
# the closing line, word by word, rising; the last word rings
sw = T['statementWords']
for i in range(len(sw)):
    put(fx, sec(M['statement'] + i * T['wordEvery']), bloop(pent(7 + i)), 0.26)
put(fx, sec(M['statement'] + (len(sw) - 1) * T['wordEvery'] + 2), bell(pent(12), 1.6), 0.22)
put(fx, sec(M['statement'] + (len(sw) - 1) * T['wordEvery'] + 2), bell(pent(9), 1.6), 0.12)

# the bed dips a third of a second under each big hit
duck = np.ones(N)
for f in (M['flat'], M['click2'], M['zoomCard'] + 2, M['statement']):
    i0 = int(sec(f) * SR); n = int(0.33 * SR)
    seg = 1 - 0.55 * np.sin(np.linspace(0, np.pi, n)); duck[i0:i0 + n] = np.minimum(duck[i0:i0 + n], seg[: len(duck[i0:i0 + n])])
bed_out = np.ones(N); i_end = int(sec(DUR) * SR); fade = int(0.5 * SR)
bed_out[i_end - fade:i_end] = np.linspace(1, 0.35, fade); bed_out[i_end:] = 0.35
mix = bed * duck * bed_out + fx
mix = mix[: int(sec(DUR) * SR)]
mix[-int(0.08 * SR):] *= np.linspace(1, 0, int(0.08 * SR))

# ---------------- finish: -14 LUFS, true peak < -2 dBTP ----------------
st = np.stack([mix, mix], 1)
meter = pyln.Meter(SR)
for _ in range(4):
    st = pyln.normalize.loudness(st, meter.integrated_loudness(st), -14.0)
    up = resample_poly(st[:, 0], 4, 1); tp = 20 * np.log10(np.max(np.abs(up)) + 1e-12)
    if tp <= -2.0: break
    # soft limit the peaks only
    lim = 10 ** (-2.3 / 20)
    st = np.tanh(st / lim) * lim
up = resample_poly(st[:, 0], 4, 1)
print('LUFS %.2f  true peak %.2f dBTP' % (meter.integrated_loudness(st), 20 * np.log10(np.max(np.abs(up)))))
os.makedirs('public/audio', exist_ok=True)
wavfile.write('public/audio/refad-ms.wav', SR, (np.clip(st, -1, 1) * 32767).astype(np.int16))
