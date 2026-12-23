"""Original score and effects, synthesised from timing.json. Writes mix.wav (music + sfx) and music.wav."""
import json, sys, wave
import numpy as np
T = json.load(open('timing.json')); H = T['hits']; SR = 48000; N = int(T['frames'] / 60 * SR); out = sys.argv[1]
rng = np.random.default_rng(7); B = .5  # one beat at 120 bpm
music = np.zeros((N + SR * 3, 2)); sfx = np.zeros((N + SR * 3, 2)); duck = np.ones(N + SR * 3)
fr = lambda f: f / 60
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(bus, t, s, g=1., pan=0.):
    i = int(t * SR)
    if i < 0: s = s[-i:]; i = 0
    n = min(len(s), len(bus) - i); a = (pan + 1) * np.pi / 4
    bus[i:i + n, 0] += s[:n] * g * np.cos(a) * 1.414; bus[i:i + n, 1] += s[:n] * g * np.sin(a) * 1.414
tt = lambda d: np.arange(int(d * SR)) / SR
def env(t, a, d): return np.minimum(1, t / a) * np.exp(-t / d)
def lp(x, fc):  # brickwall-ish smooth low-pass in the frequency domain
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 6), len(x))
def hp(x, fc): return x - lp(x, fc)
def marimba(m, d=.55, v=1.): t = tt(d + .3); f = hz(m); return v * env(t, .002, d * .32) * (np.sin(2 * np.pi * f * t) + .32 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / .05) + .1 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / .02))
def pluck(m, d=.3): t = tt(d + .2); f = hz(m); return env(t, .003, d * .5) * sum(np.sin(2 * np.pi * f * k * t) / k ** 1.5 * np.exp(-t * k * 2.2) for k in range(1, 9))
def bass(m, d=.4): t = tt(d); f = hz(m); return np.minimum(1, t / .005) * np.minimum(1, (d - t) / .03) * (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)) * np.exp(-t / .5)
def chord(ms, d): t = tt(d); return np.minimum(1, t / .03) * np.minimum(1, (d - t) / .12) * sum(np.sin(2 * np.pi * hz(m) * t * (1 + dt)) + .3 * np.sin(4 * np.pi * hz(m) * t) for m in ms for dt in (-.0015, .0015)) / len(ms)
def kick(): t = tt(.28); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t / .03)))) * np.exp(-t / .1)
def clap(): t = tt(.2); n = hp(rng.standard_normal(len(t)), 900); e = sum(np.where(t > o, np.exp(-(t - o) / (.008 if o < .02 else .06)), 0) for o in (0, .01, .021)); return lp(n * e, 7000) * .5
def hat(d=.03): t = tt(.1); return hp(rng.standard_normal(len(t)), 7500) * np.exp(-t / d)
def shaker(): t = tt(.09); return hp(rng.standard_normal(len(t)), 5000) * np.sin(np.pi * np.minimum(1, t / .08)) ** 2

# --- arrangement: C major, I vi IV V in 2-beat steps; layers join as puzzles are solved ---
prog = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]
mel = {0: [72, None, 76, 79, None, 76, 72, None], 1: [72, None, 76, 81, None, 76, 72, 69], 2: [77, None, 81, 84, None, 81, 77, None], 3: [79, None, 83, 86, 83, 79, 74, None]}
def sec(b): return 'a' if b < 4 else 'b' if b < 9 else 'c' if b < 22 else 'breath' if b < 29 else 'build' if b < 36 else 'drop' if b < 44 else 'end' if b < 50 else 'out'
for step in range(0, 50 * 4):
    b = step / 4; t = b * B; s = sec(b); root, tri = prog[int(b // 4) % 4]; e8 = step // 2; full = s in ('c', 'drop', 'end')
    if s == 'breath' and b < 22.4: continue
    if step % 2 == 0:
        m = mel[int(b // 4) % 4][e8 % 8]
        if m is not None and s != 'breath' and not (34.75 < b < 36): add(music, t, marimba(m + (12 if s == 'drop' and step % 16 > 7 else 0)), .30 if s != 'build' else .22, .25 * (-1) ** e8)
        if s == 'breath' and b >= 23 and b < 28.75: add(music, t, marimba([72, 79][e8 % 2] + 12, .12), .085, .4 * (-1) ** e8)  # a clock while you memorise
    if s in ('b', 'c', 'drop', 'end') and step % 4 == 2: [add(music, t, pluck(n + 12), .075, p) for n, p in zip(tri, (-.5, 0, .5))]
    if s in ('a', 'b', 'c', 'drop', 'end', 'build') and step % 4 == 0 and not (34.75 < b < 36):
        add(music, t, kick(), .62 if full else .42); n = int(.16 * SR); i = int(t * SR); duck[i:i + n] = np.minimum(duck[i:i + n], .55 + .45 * np.linspace(0, 1, n))
    if s in ('c', 'drop', 'end') and step % 8 == 4: add(music, t, clap(), .30)
    if s in ('b', 'c', 'drop', 'end', 'build') and step % 4 == 2: add(music, t, hat(), .07, .3)
    if s in ('drop', 'end') and step % 4 != 0: add(music, t, shaker(), .045, -.35)
    if s in ('b', 'c', 'drop', 'end', 'build') and step % 16 in (0, 3, 6, 10, 12) and not (34.75 < b < 36): add(music, t, bass(root - 12 if root > 43 else root, .24), .30 if s != 'build' else .22)
for b0, b1 in [(4, 8), (8, 12), (12, 16), (16, 20), (20, 21.8), (22.4, 24), (24, 28), (29, 32), (32, 34.7), (36, 40), (40, 44), (44, 48), (48, 50)]:
    _, tri = prog[int(b0 // 4) % 4]; add(music, b0 * B, chord([n + 12 for n in tri], (b1 - b0) * B) * duck[int(b0 * B * SR):int(b0 * B * SR) + int((b1 - b0) * B * SR)], .06 if b0 < 22 else .075)
for k in range(12): add(music, (35 + k / 12) * B, clap(), .06 + .02 * k)  # roll into the drop
for i, m in enumerate([60, 64, 67, 72, 76, 79, 84]): add(music, 25.0 + i * .022, marimba(m, 1.6), .26, (i - 3) * .15)
add(music, 25.0, bass(36, 1.4), .4); add(music, 25.0, kick(), .7); add(music, 25.0, chord([60, 64, 67, 72], 1.9), .10)

# --- effects: only for things that happen on screen ---
def pop(f0=420, f1=900, d=.09): t = tt(d + .05); f = f0 + (f1 - f0) * np.minimum(1, t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(t, .002, d * .5)
def thud(f=95, d=.13): t = tt(.35); return (np.sin(2 * np.pi * (f * t + 5 * (1 - np.exp(-t / .02)))) + .35 * lp(rng.standard_normal(len(t)), 1400) * np.exp(-t / .02)) * np.exp(-t / d)
def whoosh(d=.4, up=True): t = tt(d); n = rng.standard_normal(len(t)); a, b = lp(n, 700), hp(lp(n, 4200), 700); x = t / d; x = x if up else 1 - x; return (a * (1 - x) * 2 + b * x * 1.2) * np.sin(np.pi * np.minimum(1, t / d)) ** 2
def ding(m=88): t = tt(.9); f = hz(m); return env(t, .002, .22) * (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / .06))
def click(): t = tt(.03); return hp(rng.standard_normal(len(t)), 2500) * np.exp(-t / .004)
S = lambda f, s, g, p=0.: add(sfx, fr(f), s, g, p)
right = lambda f, m=84: (S(f, ding(m), .16, -.1), S(f + 4, ding(m + 7), .14, .1))
for i in range(5): S(6 + i * 12 + 26, pop(260 + i * 40, 330 + i * 40, .05), .12, (i % 3 - 1) * .4)
S(66, whoosh(.38), .10); S(H['ballLand'], thud(), .42); right(H['ballLand']); S(102, whoosh(.36), .20)
for k, n in enumerate(['num1', 'num2', 'num3', 'num4']): S(H[n], pop(330 * 2 ** (k / 3), 560 * 2 ** (k / 3)), .16, -.6 + k * .35)
S(H['numQ'], pop(700, 480, .1), .14, .3); S(H['slam48'] - 9, whoosh(.17), .12); S(H['slam48'], thud(70, .2), .60); right(H['slam48'], 86)
S(H['keyWipe'], whoosh(.42), .30, .2); S(278, whoosh(.3, False), .13, .4)
for i in range(4): S(H['opt'] + i * 6, pop(480 + 60 * i, 760 + 60 * i, .06), .11, (i % 2) - .5)
for i, n in enumerate(['wrong1', 'wrong2', 'wrong3']): S(H[n], pop(300 - 40 * i, 190 - 30 * i, .12), .20, (i % 2) - .5)
for k in range(5): S(428 + k * 4, click(), .10)
S(H['keyLand'], thud(120, .08), .34); S(H['keyLand'], click(), .22); right(H['keyLand'], 88); S(H['iris'], whoosh(.4), .22)
S(523, whoosh(.28), .08, -.5); S(H['gloveLand'], thud(130, .07), .30, -.4)
for k in range(3): S(558 + k * 5, click(), .06, .4)
S(H['footIn'], pop(420, 800, .08), .16, .4); S(H['sockLand'], thud(130, .07), .30, .4); right(H['sockLand'], 86)
S(H['stomp'] - 32, pop(240, 620, .22), .13, .3); S(H['stomp'], thud(58, .26), .72); S(H['stomp'], whoosh(.36, False), .20)
for i in range(5): S(H['toysLand'] + i * 7, thud(150 + i * 14, .05), .22, (i - 2) * .3)
S(H['hide'], whoosh(.25, False), .14); S(H['hide'] + 14, pop(700, 480, .1), .13, .3); S(H['canIn'], thud(110, .1), .32); right(H['canIn'], 88)
for i in range(1, 6): S(H['recap%d' % i], pop(420 + 70 * i, 640 + 90 * i, .06), .14, 0)
S(H['flip'], whoosh(.5), .32)
for i, n in enumerate(['lock1', 'lock2', 'lock3']): S(H[n], thud(100 - i * 14, .1 + i * .05), .30 + .1 * i, (i - 1) * .3); S(H[n], click(), .2)
f = 1084.
while f < H['lock3'] - 4: S(f, click(), .055); f += 5 if f < 1140 else 7
right(H['lock3'], 84); S(H['lock3'] + 8, ding(96), .10); S(H['flood'] - 14, whoosh(.45), .26); S(H['button'], thud(95, .09), .34)
S(H['quoIn'], pop(300, 700, .1), .15, .4)
for i in range(4): S(H['quoIn'] + 6 + i * 6, pop(520 + 70 * i, 820 + 80 * i, .05), .08, (i % 2) - .5)
S(H['qLand'], thud(130, .07), .28); S(H['qLand'], ding(91), .10); S(H['tap'], click(), .4); S(H['tap'], pop(500, 900, .07), .16); S(H['tap'] + 32, thud(130, .06), .18, .3)

def finish(x, name):
    x = x[:N].copy(); x[:, 0], x[:, 1] = hp(x[:, 0], 28), hp(x[:, 1], 28); k = int(.12 * SR); x[-k:] *= np.linspace(1, 0, k)[:, None]
    x = np.tanh(x * 1.15) / 1.15; x *= .7 / np.abs(x).max()
    with wave.open(f'{out}/{name}.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
finish(music * .8 + sfx * .9, 'mix_raw'); finish(music, 'music_raw')
