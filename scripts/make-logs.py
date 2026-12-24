#!/usr/bin/env python3
"""Generates the log wall of the outside (needs numpy and Pillow).

    python3 scripts/make-logs.py

Writes public/tex/logs_{c,n,r}.webp, seamless: eight wide, flat-faced logs, stained a warm orange-brown, with dark
heartwood, knots, long drying cracks and a recessed joint between them, after a photo of a real cabin. Everything is
worked out from the shape of the wood: the rings are those of a trunk with a wandering pith, cut close to it, and they
bend around the knots. Sizes are in metres; the tile is 4.4 m along the wall and 2.2 m up it (see PBR in src/pbr.ts).
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
W, H, LOGS = 4.4, 2.2, 8
SS = 2                          # drawn at twice the size, so that fine lines come out smooth
NX, NY = 2048 * SS, 1024 * SS
M = W / NX                      # metres a pixel
STRIP, BEVEL = 0.034, 0.02      # the recessed strip between two logs, and the slanted underside over it
rng = np.random.default_rng(20)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def noise2(lx, ly, beta=2.0, lo=0.0):
    """Seamless noise whose features are about lx by ly metres and larger ones weaker below `lo` cycles."""
    f = np.hypot(np.fft.rfftfreq(NX, M)[None, :] * lx, np.fft.fftfreq(NY, M)[:, None] * ly)
    amp = np.where(f > lo, (1 + f * f) ** (-beta), 0)
    amp[0, 0] = 0
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((NY, NX))) * amp, s=(NY, NX))
    return a / a.std()


def noise1(l):
    """A seamless line of noise along the wall, with waves of about l metres."""
    f = np.fft.rfftfreq(NX, M) * l
    amp = np.exp(-f ** 2 * 1.5)
    amp[0] = 0
    a = np.fft.irfft(np.fft.rfft(rng.standard_normal(NX)) * amp, n=NX)
    return a / a.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), s=a.shape)


def mix(a, b, k):
    return a + (b - a) * k[..., None]


X = np.arange(NX) * M
Y = np.arange(NY) * M           # up the wall
along = lambda x0: (X - x0 + W / 2) % W - W / 2

SAP, SAP2 = rgb('#b87748'), rgb('#a06038')
HEART, RING = rgb('#7d4c30'), rgb('#472619')
JOINT, EDGE = rgb('#6d4a30'), rgb('#9c5426')

grain = noise2(0.22, 0.0032, 1.3)       # fine streaks along the wood
fibre = noise2(0.05, 0.0016, 1.2)
cloud = noise2(0.5, 0.05, 1.6)          # patches where the stain took differently
warp = noise2(0.35, 0.03, 2.2)
speck = noise2(0.006, 0.004, 1.5)

color, height, rough = np.zeros((NY, NX, 3)), np.zeros((NY, NX)), np.zeros((NY, NX))

# where each log ends: not quite level, nor all of one height. The lowest is level, as walls start there.
pitch = H / LOGS
low = [i * pitch + (0 if i == 0 else rng.uniform(-0.013, 0.013) + noise1(1.6) * 0.002) for i in range(LOGS)]
low = [np.broadcast_to(np.asarray(v, float), NX) for v in low] + [np.full(NX, H)]

for i in range(LOGS):
    j0, j1 = max(0, int(low[i].min() / M) - 2), min(NY, int(low[i + 1].max() / M) + 3)
    y = Y[j0:j1, None] - low[i][None, :]            # up from the bottom of this log's strip
    tall = (low[i + 1] - low[i])[None, :]
    mine = (y >= 0) & (y < tall)
    cut = lambda a: a[j0:j1]
    n1, n2, cl, wp, sp = cut(grain), cut(fibre), cut(cloud), cut(warp), cut(speck)

    # from the bottom up: the recessed strip, the slanted underside, the face
    a = STRIP * (1 + 0.16 * noise1(0.9))[None, :]
    b = a + BEVEL * (1 + 0.15 * noise1(0.6))[None, :]
    face_h = tall - b
    v = y - b - face_h / 2                          # from the middle of the face

    # the trunk: its pith wanders, and lies near the face or deeper
    pith = (rng.uniform(-0.03, 0.03) + 0.017 * noise1(1.5) + 0.004 * noise1(0.35))[None, :]
    deep = np.clip(rng.uniform(0.035, 0.05) + 0.017 * noise1(0.8) + 0.005 * noise1(0.25), 0.012, 0.09)[None, :]
    dy = v - pith + wp * 0.0035
    r = np.sqrt(dy ** 2 + deep ** 2)
    ring = rng.uniform(0.0046, 0.0062)
    F = r / ring

    # knots: the rings part around them
    knots = []
    for q in range(rng.integers(3, 6)):
        kx = (q + rng.uniform(0.1, 0.9)) / 5 * W + rng.uniform(0, W)
        near = int((kx % W) / M) % NX
        ky = float(np.clip(pith[0, near] + rng.normal(0, 0.035), -0.075, 0.075))
        knots.append((kx % W, ky, rng.uniform(0.013, 0.024) if rng.random() < 0.6 else rng.uniform(0.005, 0.01)))
    halo = np.zeros_like(v)
    for kx, ky, kr in knots:
        dx, dv = along(kx)[None, :], v - ky
        lean = rng.uniform(-0.25, 0.25)
        s = np.exp(-(np.abs(dx) / (kr * 4.2)) ** 1.5 - ((dv - lean * dx) / (kr * 2.0)) ** 2)
        F = F + s * kr / 0.0042 * (1 if ky > float(pith[0, int(kx / M) % NX]) else -1)
        halo = np.maximum(halo, s)

    # dark heartwood in the middle, with a wavy, fairly sharp edge that bulges around the knots
    wide = np.clip(rng.uniform(0.036, 0.06) + 0.016 * noise1(1.1), 0.012, 0.085)[None, :]
    heart = 1 - step(0.86, 1.16, np.abs(dy) / (wide + halo * 0.035) + n1 * 0.022)
    heart = heart * rng.uniform(0.78, 1.0)

    # each ring: slowly darker, then a quick step back
    ph = (F + wp * 0.5 + n1 * 0.05) % 1
    late = step(0.3, 0.86, ph) * (1 - step(0.9, 1.0, ph))
    seen = np.clip(ring * r / np.maximum(np.abs(dy), 1e-4) / 0.012, 0.25, 1)   # rings cut steeply are too fine to see
    tone = 1 + rng.normal(0, 0.055)
    sap = mix(np.broadcast_to(SAP, v.shape + (3,)), SAP2, np.clip(0.45 + cl * 0.28, 0, 1))
    c = sap * (1 + n1 * 0.045 + n2 * 0.035)[..., None]
    c = mix(c, SAP2 * 0.72, late * (0.2 + 0.32 * seen) * (0.7 + 0.3 * np.clip(cl + 0.5, 0, 1)))
    hc = mix(HEART * (1 + n1 * 0.06 + n2 * 0.05 + cl * 0.05)[..., None], RING, late * (0.35 + 0.6 * seen))
    c = mix(c, hc, heart)
    c = c * tone * (1 + np.array([0.03, 0, -0.05]) * rng.normal())

    h = (n1 * 0.00016 + n2 * 0.00014) - late * 0.00035 * seen
    ro = 0.62 + 0.06 * heart + n2 * 0.02

    for kx, ky, kr in knots:
        dx, dv = along(kx)[None, :], v - ky
        ang = np.arctan2(dv, dx)
        p0, p1 = rng.uniform(0, 7, 2)
        d = np.hypot(dx / 1.12, dv) / (kr * (1 + 0.06 * np.sin(2 * ang + p0) + 0.04 * np.sin(5 * ang + p1)))
        d = d + sp * 0.03
        k = 1 - step(0.92, 1.08, d)
        shade = np.exp(-np.maximum(d - 1, 0) ** 1.2 * 1.1) * (1 - k)
        c = mix(c, RING * 0.85, shade * 0.72)
        kc = rgb('#5e3a27') * (1 + 0.22 * np.sin(d * 15 + sp * 0.8) + sp * 0.07)[..., None]
        kc = mix(kc, rgb('#22120b'), np.exp(-((d - 0.98) / 0.1) ** 2) * 0.85)
        # small cracks from the middle of the knot
        for t in rng.uniform(0, 2 * np.pi, 3):
            w = np.abs(np.angle(np.exp(1j * (ang - t - 0.25 * np.sin(d * 5))))) * d
            line = (1 - step(0.03, 0.11, w)) * (1 - step(0.5, 0.85, d))
            kc = mix(kc, rgb('#170c07'), line * 0.8)
            h = h - line * k * 0.0015
        c = mix(c, kc, k)
        h = h + k * 0.0006 - np.exp(-((d - 1) / 0.08) ** 2) * 0.0012

    # drying cracks: long, along the grain, in slivers that overlap
    level = float(np.clip(np.mean(pith) + rng.normal(0, 0.012), -0.04, 0.04))
    at = rng.uniform(0, W)
    crack = np.zeros_like(v)
    for q in range(rng.integers(1, 3)):
        length = rng.uniform(0.7, 1.7)
        bend, slope = 0.006 * noise1(0.7) + 0.0011 * noise1(0.05), rng.uniform(-0.012, 0.012)
        pieces = max(3, int(length / 0.2))
        for t in range(pieces + 1):
            mid = at + (t / pieces - 0.5) * length + rng.normal(0, 0.03)
            half = rng.uniform(0.1, 0.24)
            dx = along(mid % W)
            full = np.clip(1 - np.abs(along(at % W)) / (length * 0.62), 0, 1) ** 0.6
            open_ = np.clip(1 - (dx / half) ** 2, 0, 1) ** 0.8 * rng.uniform(0.0016, 0.005) * full
            path = level + bend + slope * along(at % W) + dx * rng.uniform(-0.028, 0.004) + rng.normal(0, 0.0014)
            e = np.abs(v - path[None, :] + n2 * 0.00035)
            crack = np.maximum(crack, (1 - step(0.55, 1.15, e / np.maximum(open_[None, :], 1e-5))) * (open_[None, :] > 2e-4))
        at += rng.uniform(1.6, 2.6)
        level = float(np.clip(level + rng.normal(0, 0.03), -0.06, 0.06))
    c = mix(c, rgb('#150b07'), crack * 0.93)
    h = h - crack * 0.005
    ro = ro + crack * 0.25

    # the face is a little rounded, and darker right at its edges
    top, bottom = tall - y, y - b
    h = h - 0.004 * (np.abs(v) / (face_h / 2)) ** 4 - 0.006 * (1 - step(0, 0.012, top))
    c = c * (1 - 0.12 * np.exp(-np.maximum(bottom, 0) / 0.012) - 0.10 * np.exp(-top / 0.006))[..., None]

    # the slanted underside, which took more of the stain
    t = np.clip((b - y) / (b - a), 0, 1)            # 0 at the face, 1 at the strip
    under = (y < b).astype(float)
    bc = EDGE * (1 + n1 * 0.10 + n2 * 0.05 - 0.35 * t ** 2)[..., None]
    c, h, ro = mix(c, bc, under), np.where(y < b, -0.004 - 0.015 * t, h), np.where(y < b, 0.6, ro)
    # the strip: grey-brown, in the shadow of the log over it
    strip = (y < a).astype(float)
    sc = JOINT * (0.92 + n1 * 0.13 + n2 * 0.07 + cl * 0.05)[..., None]
    sc = sc * (1 - 0.62 * np.exp(-(a - y).clip(0) / 0.007) - 0.32 * np.exp(-y / 0.004))[..., None]
    c, h, ro = mix(c, sc, strip), np.where(y < a, -0.02 + n1 * 0.0004, h), np.where(y < a, 0.85, ro)

    color[j0:j1][mine], height[j0:j1][mine], rough[j0:j1][mine] = c[mine], h[mine], ro[mine]


def down(a):
    return a.reshape(NY // SS, SS, NX // SS, SS, -1).mean((1, 3)).squeeze()


# pictures start at the top
color, height, rough = down(np.clip(color, 0, 1) ** 2.2)[::-1] ** (1 / 2.2), down(blur(height, 1.0))[::-1], down(rough)[::-1]
k = 1 / (2 * M * SS)
n = np.stack([-(np.roll(height, -1, 1) - np.roll(height, 1, 1)) * k, (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * k, np.ones_like(height)], -1)
n = n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
for ext, a, q in (('c', color, 84), ('n', n, 86), ('r', rough, 78)):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    if ext == 'r':
        im = im.resize((im.width // 2, im.height // 2)).convert('RGB')
    im.save(os.path.join(TEX, f'logs_{ext}.webp'), quality=q, method=6)
