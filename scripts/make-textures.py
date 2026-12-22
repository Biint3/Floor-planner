#!/usr/bin/env python3
"""Generates the texture maps the furniture uses that are not photo scans (needs numpy and Pillow).

    python3 scripts/make-textures.py

Writes public/tex/<key>_{c,n,r}.webp: leather, boucle, chunky knit, wicker, Carrara marble,
brushed steel, a woven paper-cord seat and a leaf. All but the seat and the leaf tile seamlessly.
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'tex')
rng = np.random.default_rng(7)


def norm(a):
    a = a - a.min()
    return a / a.max()


def fnoise(n, beta=2.0, lo=1, hi=1e9, sx=1.0, sy=1.0):
    """Seamless noise with a 1/f^beta spectrum between two frequencies (cycles per tile)."""
    fy = np.fft.fftfreq(n)[:, None] * n * sy
    fx = np.fft.fftfreq(n)[None, :] * n * sx
    f = np.hypot(fx, fy)
    amp = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1e-6) ** (beta / 2), 0)
    ph = np.fft.fft2(rng.standard_normal((n, n)))
    a = np.fft.ifft2(ph * amp).real
    return a / a.std()


def blur(a, r):
    n0, n1 = a.shape
    fy, fx = np.fft.fftfreq(n0)[:, None], np.fft.fftfreq(n1)[None, :]
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2))).real


def cells(n, k, jitter=0.9):
    """Seamless Voronoi: distance to the nearest and second-nearest of k*k jittered points, and the cell id."""
    pts = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1) + 0.5 + (rng.random((k, k, 2)) - 0.5) * jitter
    y, x = np.mgrid[0:n, 0:n] * (k / n)
    cx, cy = x.astype(int), y.astype(int)
    d1, d2, cid = np.full((n, n), 9.0), np.full((n, n), 9.0), np.zeros((n, n), int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = (cx + dx) % k, (cy + dy) % k
            p = pts[iy, ix]
            d = np.hypot(p[..., 0] + (cx + dx - ix) - x, p[..., 1] + (cy + dy - iy) - y)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            cid = np.where(near, iy * k + ix, cid)
            d1 = np.where(near, d, d1)
    return d1, d2, cid


def normal(h, strength, wrap=True):
    if wrap:
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    else:
        dy, dx = np.gradient(h)
        dx, dy = dx * 2 * strength, dy * 2 * strength
    v = np.stack([-dx, dy, np.ones_like(h)], -1)
    v /= np.linalg.norm(v, axis=-1, keepdims=True)
    return v * 0.5 + 0.5


def save(key, c=None, n=None, r=None, q=82):
    for k, a in (('c', c), ('n', n), ('r', r)):
        if a is None:
            continue
        a = np.clip(a, 0, 1)
        if a.ndim == 2:
            a = np.repeat(a[..., None], 3, 2)
        Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, f'{key}_{k}.webp'), quality=88 if k == 'n' else q, method=6)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def leather():
    n = 512
    d1, d2, _ = cells(n, 46)
    e1, e2, _ = cells(n, 15)
    pebble = np.clip((d2 - d1) * 2.2, 0, 1) ** 0.6
    crease = np.clip((e2 - e1) * 3.5, 0, 1) ** 0.5
    h = blur(pebble * 0.7 + crease * 0.6, 0.8) + fnoise(n, 1.5, 4, 200) * 0.02
    k = norm(h)
    c = 0.86 + 0.14 * k + fnoise(n, 2.4, 1, 12) * 0.018
    save('leather', c, normal(h, 1.6), 0.62 - 0.2 * k)


def boucle():
    n = 512
    d1, _, cid = cells(n, 26, 1.0)
    e1, _, _ = cells(n, 41, 1.0)
    # curly loops: each blob gets a little ring turned its own way
    ring = np.exp(-((d1 - 0.34) / 0.13) ** 2) + 0.75 * np.exp(-((e1 - 0.3) / 0.14) ** 2)
    h = blur(ring + (1 - np.clip(d1, 0, 1)) * 0.8, 1.2)
    k = norm(h)
    tone = rng.random(26 * 26)[cid]
    save('boucle', 0.72 + 0.28 * k + (tone - 0.5) * 0.05, normal(h, 3.2), 0.9 + 0.1 * k)


def knit():
    n = 512
    cols, rows = 8, 10
    y, x = np.mgrid[0:n, 0:n] / n
    u = (x * cols) % 1 - 0.5
    v = y * rows + np.abs(u) * 1.25       # the V of a stocking stitch
    f = v % 1 - 0.5
    side = np.clip(1 - (np.abs(np.abs(u) - 0.25) / 0.25) ** 2.2, 0, 1)
    h = side * np.sqrt(np.clip(1 - (f / 0.5) ** 2, 0, 1))
    ply = np.sin((f * 3 + np.abs(u) * 6) * np.pi * 2) * 0.06 * h
    h = blur(h + ply, 1.2) + fnoise(n, 1.2, 20, 256) * 0.012
    k = norm(h)
    save('knit', 0.6 + 0.4 * k, normal(h, 5), 0.95 * np.ones_like(k))


def wicker():
    n = 512
    m = 8
    y, x = np.mgrid[0:n, 0:n] / n * m
    cell = (np.floor(x) + np.floor(y)) % 2
    fx, fy = x % 1 - 0.5, y % 1 - 0.5
    hz = np.sqrt(np.clip(1 - (((fy * 2) % 1 - 0.5) / 0.5) ** 2, 0, 1)) * np.cos(fx * np.pi) ** 0.6
    vt = np.sqrt(np.clip(1 - (((fx * 2) % 1 - 0.5) / 0.5) ** 2, 0, 1)) * np.cos(fy * np.pi) ** 0.6
    h = np.where(cell > 0, hz, vt)
    grain = np.where(cell > 0, fnoise(n, 1, 8, 256, sx=6), fnoise(n, 1, 8, 256, sy=6)) * 0.03
    h = blur(np.nan_to_num(h), 1.0) + grain
    k = norm(h)
    c = rgb('#7b552c') * (1 - k[..., None]) + rgb('#d2a468') * k[..., None]
    save('wicker', c + fnoise(n, 2, 1, 40)[..., None] * 0.02, normal(h, 5), 0.75 * np.ones_like(k))


def marble():
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    wx, wy = fnoise(n, 3.4, 1, 60) * 0.075, fnoise(n, 3.4, 1, 60) * 0.075

    def veins(kx, ky, sharp, mask_lo):
        s = np.abs(np.sin(np.pi * (kx * (x + wx) + ky * (y + wy))))
        return np.clip(1 - s * sharp, 0, 1) ** 1.6 * np.clip(fnoise(n, 3, 1, 8) * 0.5 + mask_lo, 0, 1)

    v = veins(2, 1, 9, 0.55) * 0.8 + veins(1, -2, 14, 0.35) * 0.55 + veins(3, 2, 26, 0.4) * 0.4
    soft = blur(v, 14) * 1.6 + norm(fnoise(n, 3.2, 1, 30)) * 0.22
    c = rgb('#f3f2ef')[None, None] - (np.clip(v, 0, 1)[..., None] * (rgb('#f3f2ef') - rgb('#8b8c90')) * 0.75) - soft[..., None] * np.array([0.13, 0.125, 0.115])
    c += fnoise(n, 0.5, 60, 512)[..., None] * 0.006
    save('marble', c, None, 0.2 + 0.12 * np.clip(v, 0, 1) + fnoise(n, 2, 2, 40) * 0.012)


def steel():
    n = 512
    s = fnoise(n, 0.6, 2, 256, sx=60, sy=1)
    s = s * 0.6 + fnoise(n, 1.2, 1, 256, sx=25) * 0.5
    save('steel', 0.93 + s * 0.008, normal(s * 0.006, 1.5), 0.36 + s * 0.03)


def cord():
    """A woven paper-cord seat: cords run square to each edge and meet along the diagonals."""
    n = 512
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    # which edge a point belongs to; the middle seam runs across the seat
    side = np.abs(x) > np.abs(y)
    t = np.where(side, y, x)
    k = 38
    f = (t * k) % 1 - 0.5
    h = np.sqrt(np.clip(1 - (f / 0.5) ** 2, 0, 1))
    along = np.where(side, x, y)
    h += np.sin((along * 60 + f * 2.5) * np.pi * 2) * 0.05
    seam = np.exp(-((np.abs(x) - np.abs(y)) / 0.012) ** 2)
    h = blur(h * (1 - seam * 0.8), 0.7)
    kk = norm(h)
    cid = np.floor(t * k).astype(int)
    tone = np.random.default_rng(3).random(200)[cid % 200] * 0.06
    c = rgb('#8d7348') * (1 - kk[..., None]) + rgb('#dcc593') * kk[..., None] + (tone - 0.03)[..., None]
    save('cord', c, normal(h, 2.2, False), 0.85 * np.ones_like(kk))


def leaf():
    """A single broad leaf in 0..1 (x across, base at the bottom): pale midrib and arching side veins."""
    H, W = 512, 256
    y, x = (np.mgrid[0:H, 0:W] + 0.5)
    v, u = 1 - y / H, x / W * 2 - 1
    mid = np.exp(-(u / (0.035 * (1.15 - v))) ** 2)
    s = (v - np.abs(u) * 0.42 + 0.08 * u ** 2) * 11
    f = np.abs(s % 1 - 0.5)
    vein = np.exp(-(f / 0.055) ** 2) * (1 - np.abs(u) * 0.5)
    fine = np.exp(-((np.abs((s * 4) % 1 - 0.5)) / 0.12) ** 2) * 0.25
    ns = fnoise(512, 2.2, 2, 80)[:, :W]
    puff = np.sin(np.clip(f * 2, 0, 1) * np.pi / 2)
    g = rgb('#2f5d25')[None, None] * (0.92 + 0.22 * puff[..., None]) + ns[..., None] * np.array([0.012, 0.018, 0.006])
    pale = rgb('#93b56a')
    w = np.clip(mid * 0.9 + vein * 0.4 + fine * 0.15, 0, 1)[..., None]
    c = g * (1 - w) + pale * w
    h = puff * 0.8 - mid * 0.6
    save('leaf', c, normal(blur(h, 1.5), 2.2, False), 0.42 + 0.1 * vein)


for fn in (leather, boucle, knit, wicker, marble, steel, cord, leaf):
    fn()
    print(fn.__name__)
