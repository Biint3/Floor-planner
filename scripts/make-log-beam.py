#!/usr/bin/env python3
"""Draws the skin of a peeled pine log, for round ceiling beams (needs numpy and Pillow).

    python3 scripts/make-log-beam.py

Writes public/tex/log_{c,n,r}.webp: 4.48 m along U and once around a log of 24 cm (0.75 m) along V, seamless both ways and
nearly without colour, to be tinted (PBR in src/pbr.ts has the same size). A log is not quite round: where the drawknife
went a little deeper it came into an older year ring. So the rings show on it like the contour lines on a map.
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
W, H, LONG, ROUND = 3072, 512, 4.48, 0.75
rng = np.random.default_rng(7)
X, Y = np.meshgrid((np.arange(W) + 0.5) / W * LONG, (np.arange(H) + 0.5) / H * ROUND)


def noise(along, across):
    """Smooth hills of about this size (m), closing on themselves, with a spread of 1."""
    fy, fx = np.fft.fftfreq(H, ROUND / H)[:, None], np.fft.fftfreq(W, LONG / W)[None, :]
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((H, W))) * np.exp(-2 * np.pi ** 2 * ((across * fy) ** 2 + (along * fx) ** 2))).real
    return a / a.std()


def gap(d, n):
    return (d + n / 2) % n - n / 2


# how deep the surface lies, in year rings
deep = 2.6 * noise(0.30, 0.055) + 1.1 * noise(0.085, 0.022) + 0.30 * noise(0.022, 0.009) + 0.10 * noise(0.012, 0.0035)
dark, halo = np.zeros_like(X), np.zeros_like(X)
for at in np.arange(0.2, LONG, 0.56):  # whorls of knots
    for _ in range(rng.integers(1, 4)):
        kx, ky, r = at + rng.normal() * 0.04, rng.uniform(0, ROUND), rng.uniform(0.006, 0.014)
        dx, dy = gap(X - kx, LONG), gap(Y - ky, ROUND)
        d = np.hypot(dx * 0.8, dy) / r
        deep += 3.2 * np.exp(-(dx / (r * 5)) ** 2 - (dy / (r * 2.2)) ** 2)
        dark = np.maximum(dark, 1 / (1 + np.exp(np.minimum((d - 1) * 8, 50))) * rng.uniform(0.6, 1))
        halo += 0.3 * np.exp(-((d - 1.3) / 0.4) ** 2)
p = deep % 1
late = np.clip(p / 0.78, 0, 1) ** 2.6 * (1 - np.clip((p - 0.86) / 0.14, 0, 1))
# a wide band is paler, close rings run together
slope = np.hypot(*np.gradient(deep))
late *= 0.62 + 0.38 * np.clip(slope / np.percentile(slope, 60), 0, 1)
late *= np.clip(0.85 + 0.2 * noise(0.2, 0.04), 0.45, 1.1)
fibre = noise(0.05, 0.0008)
# drying cracks: thin, and never quite straight
crack = np.zeros_like(X)
for _ in range(5):
    x0, l, y0 = rng.uniform(0, LONG), rng.uniform(0.5, 1.3), rng.uniform(0, ROUND)
    t = gap(X - x0, LONG) / (l / 2)
    line = y0 + 0.006 * np.sin(t * 2.3 + x0) + 0.0012 * np.sin(t * 17 + y0 * 9)
    crack = np.maximum(crack, np.clip(1.4 - np.abs(gap(Y - line, ROUND)) / (0.0016 * np.sqrt(np.clip(1 - t ** 2, 0, 1)) + 1e-5), 0, 1) * (np.abs(t) < 1))

tone = 0.9 * (1 + 0.035 * noise(0.5, 0.12) + 0.02 * fibre)
k = np.clip(late * 0.85 + halo, 0, 1)[..., None]
c = tone[..., None] * (np.array([1, 0.985, 0.96]) * (1 - k) + np.array([0.68, 0.50, 0.34]) * k)
c = c * (1 - 0.62 * dark[..., None] * np.array([0.85, 1, 1.1])) * (1 - 0.7 * crack[..., None])
h = 1.2 * noise(0.12, 0.03) - 0.22 * late - 1.6 * crack + 0.05 * fibre
v = np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)), np.roll(h, -1, 0) - np.roll(h, 1, 0), np.ones_like(h)], -1)
n = v / np.linalg.norm(v, axis=-1, keepdims=True) * 0.5 + 0.5
r = np.repeat((0.78 - 0.12 * late + 0.15 * crack)[..., None], 3, 2)
for ext, a, q, size in (('c', c, 84, None), ('n', n, 84, None), ('r', r, 70, (W // 2, H // 2))):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    (im.resize(size, Image.LANCZOS) if size else im).save(os.path.join(TEX, f'log_{ext}.webp'), quality=q, method=4)
print('average, linear', (np.clip(c, 0, 1) ** 2.2).mean().round(3))
