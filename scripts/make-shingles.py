#!/usr/bin/env python3
"""Generates the wooden shingles of a roof (needs numpy and Pillow).

    python3 scripts/make-shingles.py

Writes public/tex/shingles_{c,n,r}.webp, seamless: rows of split shingles in uneven widths, stained a warm red-brown,
each row lapping over the one below it. The grain comes from the walnut veneer photo that is there already (Poly Haven,
CC0). Up the roof is up the picture. The tile is 1.92 m square (see PBR in src/pbr.ts).
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
SIZE, N, SS, ROWS = 1.92, 1024, 2, 12
P = N * SS
M = SIZE / P                    # metres a pixel
R = P / ROWS                    # pixels a row
rng = np.random.default_rng(12)
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def noise(lx, ly, beta=1.5):
    """Seamless noise with features of about lx by ly metres."""
    f = np.hypot(np.fft.rfftfreq(P, M)[None, :] * lx, np.fft.fftfreq(P, M)[:, None] * ly)
    amp = (1 + f * f) ** (-beta)
    amp[0, 0] = 0
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((P, P))) * amp, s=(P, P))
    return a / a.std()


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), s=a.shape)


veneer = np.asarray(Image.open(os.path.join(TEX, 'veneer-walnut_c.webp')).convert('L').resize((P, P), Image.LANCZOS), float) / 255
veneer = (veneer - blur(veneer, 200)) / veneer.mean()
fibre, cloud, weather = noise(0.0022, 0.09, 1.3), noise(0.25, 0.25, 2), noise(0.5, 0.9, 2)

TONES = [rgb(h) for h in ('#8d5236', '#7c452d', '#9a5e3e', '#6f3f2b', '#a56a48', '#855038')]
GREY = rgb('#8a7565')
color, height, rough = np.zeros((P, P, 3)), np.zeros((P, P)), np.zeros((P, P))
x = np.arange(P)
# the picture repeats: the lowest row also lies over the topmost one
first, under = np.zeros((P, P), bool), np.ones((P, P))
for row in range(ROWS):
    # joints, never right over those of the row below
    while True:
        w = rng.uniform(0.085, 0.175, 40)
        w = w[:int(np.searchsorted(np.cumsum(w), SIZE))]
        e = np.concatenate([[0], np.cumsum(w / w.sum())]) * P + rng.uniform(0, P)
        if row == 0 or np.abs((e[:, None] - last[None, :] + P / 2) % P - P / 2).min() * M > 0.012 or rng.random() < 0.02:
            break
    last = e
    for i in range(len(w)):
        a, b = e[i], e[i + 1]
        u = (x - a) % P                             # across this shingle
        cols = np.where(u < b - a)[0]
        uu, W = u[cols][None, :], b - a
        drop = rng.normal(0, 0.0035) / M            # not all hang equally low
        lo = int(row * R + drop)
        slant = (uu / W - 0.5) * rng.normal(0, 0.003) / M
        v = np.arange(-8 * SS, int(R) + 10 * SS)[:, None] - slant     # up from its lower edge
        ys = (lo + np.arange(-8 * SS, int(R) + 10 * SS)) % P
        inside = v >= 0
        g = veneer[np.ix_((ys * 1 + rng.integers(P)) % P, (cols + rng.integers(P)) % P)]
        f, cl, wt = fibre[np.ix_(ys, cols)], cloud[np.ix_(ys, cols)], weather[np.ix_(ys, cols)]
        c = (0.62 * TONES[rng.integers(len(TONES))] + 0.38 * TONES[0]) * (1 + rng.normal(0, 0.055))
        c = c[None, None] * (1 + g * 0.9 + f * 0.085 + cl * 0.03)[..., None]
        # sun and rain wear the lower end, which is greyer and drier
        worn = np.clip(0.16 + wt * 0.10 + rng.normal(0, 0.07) + 0.12 * np.exp(-v * M / 0.03), 0, 0.5)
        c = c * (1 - worn[..., None]) + GREY * (1 + f * 0.1)[..., None] * worn[..., None]
        side = np.minimum(uu, W - uu) * M
        gap = np.clip(1 - side / 0.0028, 0, 1) ** 0.5
        edge = np.exp(-np.maximum(v, 0) * M / 0.0022)
        c = c * (1 - 0.35 * edge - 0.86 * gap)[..., None]
        # thick at the lower end, thinner up the roof where the next row lies on it
        h = 0.013 - 0.010 * np.clip(v / R, 0, 1.1) + f * 0.00035 + g * 0.0012 - gap * 0.012 - 0.0025 * np.clip(1 - side / 0.004, 0, 1) ** 2
        # rows are laid from the bottom up, and each lies over the one below: what is under its edge is in its shade
        sel = np.broadcast_to(inside, h.shape)
        yy, xx = np.meshgrid(ys, cols, indexing='ij')
        if row == ROWS - 1:
            sel = sel & ~first[yy, xx]
        color[yy[sel], xx[sel]], height[yy[sel], xx[sel]] = c[sel], h[sel]
        rough[yy[sel], xx[sel]] = (0.82 + f * 0.03 + worn * 0.15)[sel]
        shade = np.clip(1 + v * M / 0.011, 0, 1) * (v < 0)
        if row == 0:
            first[yy[sel], xx[sel]] |= (np.broadcast_to(v, h.shape) < R / 2)[sel]
            under[yy, xx] *= 1 - 0.62 * shade
        else:
            color[yy, xx] *= 1 - 0.62 * shade[..., None]
color *= under[..., None]


def down(a):
    return a.reshape(N, SS, N, SS, -1).mean((1, 3)).squeeze()


color, height, rough = down(np.clip(color, 0, 1) ** 2.2)[::-1] ** (1 / 2.2), down(blur(height, 1.0))[::-1], down(rough)[::-1]
k = 1 / (2 * M * SS)
n = np.stack([-(np.roll(height, -1, 1) - np.roll(height, 1, 1)) * k, (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * k, np.ones_like(height)], -1)
n = n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
for ext, a, q in (('c', color, 84), ('n', n, 86), ('r', rough, 78)):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    if ext == 'r':
        im = im.resize((N // 2, N // 2)).convert('RGB')
    im.save(os.path.join(TEX, f'shingles_{ext}.webp'), quality=q, method=6)
