# Synthesised sound for the film: a swipe, a tap, a ticket pull, a notification ping, a low hit,
# a soft tick, crowd atmosphere and a 120 bpm click track to cut against until the music lands.
#   python -I scripts/film/sfx.py  → out/film/sfx/*.wav (48 kHz, mono, 16-bit)
import os
import numpy as np
from numpy.random import default_rng

SR = 48000
rng = default_rng(7)
OUT = os.path.join("out", "film", "sfx")
os.makedirs(OUT, exist_ok=True)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, a=0.002, d=0.2, s=0.0, r=0.05, hold=0.0):
    """Attack, decay to sustain, hold, release. Returns a length-n envelope."""
    a_n, d_n, r_n = int(SR * a), int(SR * d), int(SR * r)
    h_n = max(0, n - a_n - d_n - r_n)
    e = np.concatenate([
        np.linspace(0, 1, a_n, endpoint=False),
        np.linspace(1, s, d_n, endpoint=False),
        np.full(h_n, s),
        np.linspace(s, 0, r_n, endpoint=False),
    ])
    return np.pad(e, (0, max(0, n - len(e))))[:n]


def lowpass(x, cutoff):
    """One-pole lowpass, fine for noise shaping."""
    dt = 1 / SR
    rc = 1 / (2 * np.pi * cutoff)
    a = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += a * (v - acc)
        y[i] = acc
    return y


def bandpass_sweep(noise, f0, f1, q=6):
    """Resonant bandpass whose centre glides from f0 to f1 over the buffer."""
    n = len(noise)
    y = np.zeros(n)
    y1 = y2 = x1 = x2 = 0.0
    for i in range(n):
        f = f0 + (f1 - f0) * i / n
        w = 2 * np.pi * f / SR
        alpha = np.sin(w) / (2 * q)
        b0, b1, b2 = alpha, 0.0, -alpha
        a0, a1, a2 = 1 + alpha, -2 * np.cos(w), 1 - alpha
        x0 = noise[i]
        y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, x0, y1, y0
        y[i] = y0
    return y


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def save(name, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    import wave
    with wave.open(os.path.join(OUT, f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("wav", name, f"{len(x) / SR:.2f}s")


# Swipe: a short noise sweep upwards, like a card leaving.
n = int(SR * 0.32)
swipe = bandpass_sweep(rng.standard_normal(n), 500, 2600, q=4) * env(n, 0.01, 0.25, 0.0, 0.06)
save("swipe", norm(swipe, 0.7))

# Tap: a soft woody click, two sine partials with fast decay.
tt = t(0.07)
tap = (np.sin(2 * np.pi * 1800 * tt) * 0.6 + np.sin(2 * np.pi * 620 * tt)) * env(len(tt), 0.001, 0.05, 0.0, 0.01)
save("tap", norm(tap, 0.55))

# Tick: a lighter tap for small state changes.
tt = t(0.04)
tick = np.sin(2 * np.pi * 2600 * tt) * env(len(tt), 0.001, 0.03, 0.0, 0.005)
save("tick", norm(tick, 0.4))

# Pull: a downward noise sweep plus a thump, the ticket coming out of the phone.
n = int(SR * 0.55)
pull = bandpass_sweep(rng.standard_normal(n), 3200, 300, q=5) * env(n, 0.01, 0.4, 0.0, 0.1)
tt = t(0.55)
pull += np.sin(2 * np.pi * (70 + 40 * np.exp(-tt * 18)) * tt) * env(len(tt), 0.002, 0.3, 0.0, 0.2) * 0.9
save("pull", norm(pull, 0.85))

# Ping: two bell partials a fifth apart, the post landing.
tt = t(0.9)
ping = (np.sin(2 * np.pi * 1760 * tt) + 0.6 * np.sin(2 * np.pi * 2640 * tt) + 0.3 * np.sin(2 * np.pi * 3520 * tt)) * env(len(tt), 0.002, 0.7, 0.0, 0.15)
save("ping", norm(ping, 0.55))

# Hit: a low sine drop with a touch of noise, for FILLED and the proof shots.
tt = t(1.1)
hit = np.sin(2 * np.pi * (55 + 90 * np.exp(-tt * 14)) * tt) * env(len(tt), 0.002, 0.8, 0.0, 0.25)
hit += lowpass(rng.standard_normal(len(tt)), 900) * env(len(tt), 0.001, 0.08, 0.0, 0.02) * 0.5
save("hit", norm(hit, 0.95))

# Whoosh: wider and longer than the swipe, for the board contracting into the phone.
n = int(SR * 0.9)
whoosh = bandpass_sweep(rng.standard_normal(n), 300, 1800, q=2.5) * env(n, 0.15, 0.5, 0.0, 0.2)
save("whoosh", norm(whoosh, 0.7))

# Crowd: layered filtered noise with a slow swell. Twelve seconds, to loop under the open.
n = int(SR * 12)
base = lowpass(rng.standard_normal(n), 400)
air = bandpass_sweep(rng.standard_normal(n), 900, 1100, q=1.2) * 0.4
swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t(12) + 1.2)
crowd = (base + air) * swell * env(n, 1.5, 0.1, 1.0, 2.0)
save("crowd", norm(crowd, 0.5))

# Click track at 120 bpm for two minutes: beat one accented, so the cut can land on bars.
bpm = 120
n = int(SR * 120)
click = np.zeros(n)
per = int(SR * 60 / bpm)
tt = t(0.03)
blip = np.sin(2 * np.pi * 1500 * tt) * env(len(tt), 0.001, 0.025, 0.0, 0.004)
for i, start in enumerate(range(0, n - len(blip), per)):
    click[start:start + len(blip)] += blip * (1.0 if i % 4 == 0 else 0.45)
save("click120", norm(click, 0.5))
