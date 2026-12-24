#!/usr/bin/env python3
"""Generates the texture maps the furniture uses that are not photo scans (needs numpy and Pillow).

    python3 scripts/make-textures.py [name ...]

Writes public/tex/<key>_{c,n,r}.webp: leather, boucle, chunky knit, wicker, Carrara marble,
brushed steel, a woven paper-cord seat, a leaf, floors of travertine and limestone, the skins of
fruit and bread, speckled stoneware, and teak. All but the seat and the leaf tile seamlessly.
"""
import math
import os
import sys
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



def slabs(n, nx, ny, joint, shift=0.0):
    """Slab layout over one tile: distance to the nearest joint (in slab heights), and the slab each point is on."""
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n
    row = np.floor(y * ny).astype(int)
    u = (x * nx + row * shift) % nx
    col = np.floor(u).astype(int)
    fx, fy = np.abs((u % 1) - 0.5), np.abs((y * ny) % 1 - 0.5)
    d = np.minimum((0.5 - fx) / nx, (0.5 - fy) / ny) * n
    return np.clip(1 - d / joint, 0, 1), row * nx + col


def per_slab(a, cid, count):
    """Every slab is cut from another place of the stone."""
    n = a.shape[0]
    y, x = np.mgrid[0:n, 0:n]
    r = np.random.default_rng(11)
    ox, oy, fl = r.integers(0, n, count), r.integers(0, n, count), r.integers(0, 2, count)
    xx = np.where(fl[cid] > 0, -x, x)
    return a[(y + oy[cid]) % n, (xx + ox[cid]) % n]


def travertine():
    """Vein-cut travertine, filled: long bands, softer clouds, and small filled holes along the bands. 2.4 m, slabs of 120 x 60 cm."""
    n = 2048
    joint, cid = slabs(n, 2, 4, 2.2, 0.5)
    y, x = np.mgrid[0:n, 0:n] / n
    warp = fnoise(n, 3.0, 1, 40, sx=3) * 0.012
    line = fnoise(n, 1.7, 3, 500, sx=30, sy=1)
    line = line[(np.mgrid[0:n, 0:n][0] + (warp * n).astype(int)) % n, np.mgrid[0:n, 0:n][1]]
    fine = fnoise(n, 1.0, 60, 900, sx=14)
    cloud = fnoise(n, 3.0, 1, 30, sx=2.5)
    hole = np.clip(fnoise(n, 1.2, 40, 400, sx=4) + line * 0.7 - 2.5, 0, 1)
    band, holes = per_slab(line * 0.55 + cloud * 0.45, cid, 8), per_slab(hole, cid, 8)
    band = np.tanh(band * 0.7)
    grain = per_slab(fine, cid, 8)
    tone = np.random.default_rng(5).random(8)[cid]
    c = rgb('#d6c9b6')[None, None] + band[..., None] * np.array([0.045, 0.053, 0.062]) + grain[..., None] * np.array([0.009, 0.01, 0.011])
    c += ((tone - 0.5) * 0.045)[..., None]
    c = c * (1 - holes[..., None] * 0.22)
    c = c * (1 - joint[..., None] * 0.34)
    h = -blur(holes, 1) * 0.5 - blur(joint, 0.8) * 1.6 + grain * 0.012
    save('travertine', c, normal(h, 1.0), 0.34 + holes * 0.3 + joint * 0.45 + grain * 0.012 - band * 0.03)


def limestone():
    """Honed limestone in large slabs (100 x 100 cm, a 2 m tile): nearly plain, with soft clouds, specks and a few fossils."""
    n = 2048
    joint, cid = slabs(n, 2, 2, 2.6)
    cloud = fnoise(n, 2.6, 1, 60)
    grain = fnoise(n, 0.8, 80, 1000)
    speck = np.clip(fnoise(n, 1.0, 120, 700) - 2.3, 0, 1)
    shell = np.clip(fnoise(n, 1.4, 25, 200, sx=2.2) - 2.7, 0, 1)
    cloud, grain, speck, shell = (per_slab(a, cid, 4) for a in (cloud, grain, speck, shell))
    tone = np.random.default_rng(9).random(4)[cid]
    c = rgb('#cfc8bb')[None, None] + cloud[..., None] * np.array([0.013, 0.014, 0.016]) + grain[..., None] * 0.008 + ((tone - 0.5) * 0.03)[..., None]
    c = c * (1 - speck[..., None] * 0.18) + shell[..., None] * 0.07
    c = c * (1 - joint[..., None] * 0.3)
    save('limestone', c, normal(-blur(joint, 0.8) * 1.6 + grain * 0.01, 1.0), 0.46 + joint * 0.35 + cloud * 0.015 + speck * 0.1)


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def food():
    """One picture with the skins of the fruit and the bread, in 4 x 4 squares (furn/food.ts reads it by square number).
    Fruit: across is once around, up is from the bottom to the stem. Loaf: seen from above."""
    n = 512
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n
    v = 1 - y
    C, N, S = np.zeros((4 * n, 4 * n, 3)), np.tile([0.5, 0.5, 1.0], (4 * n, 4 * n, 1)), np.full((4 * n, 4 * n), 0.6)

    def put(i, c, h, r, bump=1.0):
        s = np.s_[i // 4 * n:(i // 4 + 1) * n, i % 4 * n:(i % 4 + 1) * n]
        C[s], N[s], S[s] = np.clip(c, 0, 1), normal(h, bump), np.clip(r, 0, 1)

    def dots(k, size, keep, squash=1.0):
        d, _, cid = cells(n, k, 1.0)
        on = np.random.default_rng(k).random(k * k)[cid] < keep
        return np.clip(1 - d / size, 0, 1) * on

    soft, mid, fine = fnoise(n, 2.6, 1, 12), fnoise(n, 2.0, 3, 60), fnoise(n, 1.0, 40, 256)
    streak = fnoise(n, 1.6, 4, 200, sx=1, sy=9)
    stem, foot = np.exp(-((1 - v) / 0.09) ** 2), np.exp(-(v / 0.07) ** 2)

    def apple(base, blush, amount):
        t = np.clip(0.5 + soft * 0.28 + streak * 0.17 + amount, 0, 1) * (1 - stem * 0.75) * (1 - foot * 0.6)
        c = mix(rgb(base) * (1 + mid[..., None] * 0.03), rgb(blush) * (1 + streak[..., None] * 0.09), t)
        spots = dots(26, 0.16, 0.6)
        c = mix(c, rgb('#e6d29a'), spots * 0.45)
        return mix(c, rgb('#8b6a35'), stem ** 3 * 0.7 + np.clip(mid * stem, 0, 1) * 0.6 + foot ** 4 * 0.6), fine * 0.012 - spots * 0.05

    c, h = apple('#d3b552', '#a5211d', 0.42); put(0, c, h, 0.3 + mid * 0.02)
    c, h = apple('#9cb443', '#7fa02f', 0.05); put(1, c, h, 0.32 + mid * 0.02)

    def citrus(deep, light, k, pit):
        d1, d2, _ = cells(n, k, 0.9)
        pore = np.clip(1 - d1 / 0.36, 0, 1) ** 1.5
        h = -pore * pit + np.clip(d2 - d1, 0, 0.5) * 0.35 * pit + mid * 0.05
        c = mix(rgb(light), rgb(deep), 0.5 + soft * 0.22 + mid * 0.08) * (1 - pore * 0.13)[..., None]
        return c, blur(h, 0.7)

    c, h = citrus('#dd6a12', '#ec8a22', 52, 0.55)
    put(2, mix(c, rgb('#7c7a35'), stem ** 6 * 0.9), h, 0.42 + mid * 0.02, 2.2)
    c, h = citrus('#e2b21c', '#f0cd45', 44, 0.4)
    put(3, mix(c, rgb('#b5b03c'), (stem + foot) ** 2 * 0.6), h, 0.38 + mid * 0.02, 2.0)
    c, h = citrus('#4f7a22', '#7d9e38', 50, 0.35)
    put(5, mix(c, rgb('#b5b566'), foot * 0.5), h, 0.36 + mid * 0.02, 2.0)

    # pear: green to yellow with fine russet freckles, brown around the stem
    freck = dots(60, 0.3, 0.75)
    c = mix(rgb('#a7ab45'), rgb('#cdb556'), 0.5 + soft * 0.35)
    c = mix(c, rgb('#b8763f'), np.clip(soft[:, ::-1] * 0.35 - 0.1, 0, 0.5))
    c = mix(c, rgb('#8d6a35'), freck * 0.55 + np.clip(stem * 1.2 + mid * 0.3 * stem, 0, 0.9) + foot ** 2 * 0.6)
    put(4, c, fine * 0.02 + freck * 0.03, 0.46 + freck * 0.12)

    # banana: along is up, with darker edges, freckles and brown ends
    ridge = np.abs(((x * 5) % 1) - 0.5) * 2
    c = mix(rgb('#e3b838'), rgb('#efcf5c'), 0.5 + soft * 0.3) * (1 - 0.07 * np.clip(ridge * 6 - 5, 0, 1))[..., None]
    c = mix(c, rgb('#9fa03c'), np.clip((v - 0.78) * 4, 0, 0.75))
    freck = dots(34, 0.22, 0.22) + np.clip(dots(9, 0.09, 0.4) * 2, 0, 1)
    c = mix(c, rgb('#5a3a1c'), np.clip(freck * 0.75 + np.clip(v * 30 - 28.4, 0, 1) + np.clip(1.6 - v * 40, 0, 1), 0, 0.92))
    put(9, c, fine * 0.015 + streak * 0.01, 0.48 + freck * 0.1)

    # crust: baked brown, a pale torn cut with a dark crisp edge, flour rings from the basket, blisters
    X, Z = x * 2 - 1, y * 2 - 1
    R = np.hypot(X * 0.96, Z)
    line = 0.16 * np.cos(X * 1.5) - 0.06
    inn = np.clip((0.8 - np.abs(X)) * 6, 0, 1)
    off = (Z - line) / 0.2
    gap = np.exp(-(off / 0.75) ** 4) * inn
    lip = np.exp(-((off + 0.95) / 0.17) ** 2) * inn
    leafs = np.zeros((n, n))
    for i in range(6):
        cx, side = -0.55 + (i % 3) * 0.5 + 0.1 * (i // 3), -1 if i < 3 else 1
        dx, dz = X - cx, Z - (line + side * 0.46)
        a = side * 0.7
        p, q = dx * math.cos(a) + dz * math.sin(a), -dx * math.sin(a) + dz * math.cos(a)
        leafs += np.exp(-(q / 0.022) ** 2) * np.clip(1 - np.abs(p) / 0.16, 0, 1) ** 0.5
    bliss = dots(38, 0.42, 0.5) ** 1.5
    bake = 0.5 + soft * 0.13 + mid * 0.12 - 0.35 * np.clip(R - 0.72, 0, 1) * 2
    c = mix(rgb('#c98a45'), rgb('#7a3d17'), bake)
    c = mix(c, rgb('#4a220e'), lip * 0.8 + bliss * 0.25)
    tear = np.clip(0.55 + fnoise(n, 1.8, 6, 120, sx=1, sy=2.5) * 0.25, 0, 1)
    c = mix(c, mix(rgb('#c4884a'), rgb('#ecd3a2'), tear), gap * 0.95)
    c = mix(c, rgb('#dcb47c'), np.clip(leafs, 0, 1) * 0.8)
    rings = np.clip(np.sin(R * 40 + mid * 0.6) * 1.4 - 0.15, 0, 1) * np.clip(0.75 + fine * 0.35 + mid * 0.35, 0, 1) * (1 - gap) * (1 - lip)
    c = mix(c, rgb('#eadcc3'), rings * 0.5 * np.clip((R - 0.2) * 3, 0, 1))
    h = mid * 0.10 + bliss * 0.18 + lip * 0.9 + gap * (tear - 0.5) * 1.6 - gap * 0.35 - np.clip(leafs, 0, 1) * 0.5 + fine * 0.05
    put(6, c, blur(h, 0.8), 0.72 - bliss * 0.1 + rings * 0.2, 2.4)

    # crumb: the cut face of the loaf, holes of all sizes, crust at the rim
    holes = np.zeros((n, n)); deep = np.zeros((n, n))
    for k, size, keep in ((9, 0.42, 0.35), (18, 0.42, 0.6), (40, 0.42, 0.75)):
        d1, _, cid = cells(n, k, 1.0)
        rr = np.random.default_rng(k + 3).random(k * k)[cid]
        o = np.clip((size * (0.4 + rr * 0.8) - d1) * 9, 0, 1) * (rr > 1 - keep)
        holes = np.maximum(holes, o); deep = np.maximum(deep, o * size * (0.4 + rr) * 9 / k)
    rim = np.clip((np.hypot(X, Z) - 0.9) * 14, 0, 1)
    c = mix(rgb('#ecdcb8'), rgb('#dcc394'), 0.4 + mid * 0.2 + fine * 0.1)
    c = mix(c, rgb('#b8935a'), holes * 0.55)
    c = mix(c, rgb('#7d441c'), rim)
    put(8, c, blur(-deep * 1.2 + fine * 0.05, 0.8), np.full((n, n), 0.92), 2.2)
    # bottom and sides: plain floured crust
    c = mix(mix(rgb('#b9783c'), rgb('#86491f'), 0.5 + soft * 0.2 + mid * 0.15), rgb('#e6d6b8'), np.clip(0.15 + mid * 0.2 + fine * 0.15, 0, 0.6))
    put(7, c, mid * 0.12 + fine * 0.05, np.full((n, n), 0.85), 1.6)
    save('food', C, N, S, 84)


def glaze():
    """Stoneware: a hand-thrown body with faint rings, iron specks and a glaze that pools a little. Neutral, to be tinted."""
    n = 512
    ring = fnoise(n, 1.4, 6, 60, sx=60, sy=1)
    cloud, fine = fnoise(n, 2.4, 2, 30), fnoise(n, 0.8, 60, 256)
    d1, _, cid = cells(n, 46, 1.0)
    rr = np.random.default_rng(2).random(46 * 46)[cid]
    speck = np.clip((0.06 + rr * 0.24 - d1) * 9, 0, 1) * (rr > 0.7)
    c = (0.9 + cloud * 0.022 + ring * 0.012 + fine * 0.006)[..., None] * np.ones(3)
    c = c * (1 - speck[..., None] * np.array([0.26, 0.31, 0.36]))
    save('glaze', c, normal(ring * 0.1 + cloud * 0.12 + speck * 0.12 + fine * 0.01, 0.9), 0.5 + cloud * 0.05 + speck * 0.15 + ring * 0.02)


def veneer_teak():
    """Oiled teak from the figure of the walnut veneer photo: far more contrast, dark streaks along the grain and open pores."""
    n = 1024
    photo = np.asarray(Image.open(os.path.join(OUT, 'veneer-walnut_c.webp')).convert('RGB').resize((n, n))).astype(float) / 255
    lum = photo.mean(2)
    figure = (lum - blur(lum, 60)) / lum.std()
    streak = fnoise(n, 1.3, 3, 260, sy=45)
    fine = fnoise(n, 0.7, 60, 500, sy=30)
    pore = np.clip(fnoise(n, 0.4, 120, 512, sy=22) - 1.9, 0, 1)
    v = np.clip(0.52 + figure * 0.1 + streak * 0.085 + fine * 0.035 - pore * 0.3, 0, 1)[..., None]
    dark, mid, light = rgb('#4a2816'), rgb('#8f5530'), rgb('#bd8250')
    c = np.where(v < 0.5, dark + (mid - dark) * v * 2, mid + (light - mid) * (v - 0.5) * 2)
    h = figure * 0.2 + streak * 0.15 + fine * 0.2 - pore * 1.5
    save('veneer-teak', c, normal(h, 0.5), 0.6 - 0.12 * v[..., 0] + pore * 0.2)


for fn in (leather, veneer_teak, boucle, knit, wicker, marble, steel, cord, leaf, travertine, limestone, food, glaze):
    if len(sys.argv) > 1 and fn.__name__ not in sys.argv[1:]:
        continue
    fn()
    print(fn.__name__)
