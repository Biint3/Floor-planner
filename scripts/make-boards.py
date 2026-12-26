#!/usr/bin/env python3
"""Draws spruce: the finish "Whitewashed boards", and the wood of stained posts and beams (needs numpy and Pillow).

    python3 scripts/make-boards.py

Writes public/tex/panel-white_{c,n,r}.webp, seamless: boards 14 cm wide lying along U, 16 of them on a tile of
4.48 x 2.24 m (PBR in src/pbr.ts has the same size). Each board is sawn from a trunk of its own: the grain is the cut
through its year rings, which gives the long pointed arches of spruce, and it flows around the knots.
And spruce_{c,n,r}.webp: the same wood without joints and nearly without colour, to be tinted, 4.48 x 0.56 m.
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
LONG, BOARD, SIZE = 3072, 96, 4.48
ROWS, MPP = 16, SIZE / LONG
rng = np.random.default_rng(12)
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
BASE, LATE, KNOT, GROOVE = rgb('#e8ddd0'), rgb('#c9ad88'), rgb('#8a6d50'), rgb('#6f5a45')


def wander(waves, n=LONG):
    """A line that closes on itself, made of a few slow waves, about -1 to 1."""
    t = np.arange(n) / n * 2 * np.pi
    y = sum(rng.normal() / k ** 0.8 * np.sin(k * t + rng.uniform(0, 7)) for k in range(1, waves + 1))
    return y / (np.abs(y).max() + 1e-9)


def blur(a, ry, rx):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None, :]
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi ** 2 * ((ry * fy) ** 2 + (rx * fx) ** 2))).real


def around(d, n):
    return (d + n / 2) % n - n / 2


def board(n=BOARD, closed=False):
    """One board of n rows: its colour, how much of each spot is late wood, and how dark its knots are. `closed`: its two
    long sides fit together."""
    y, x = (np.arange(n) + 0.5) * MPP, np.arange(LONG) * MPP
    Y, X = np.meshgrid(y, x, indexing='ij')
    wide = n * MPP
    # knots sit in whorls: a few together, then half a metre of clear wood
    knots = []
    for at in np.arange(rng.uniform(0, 0.5), SIZE - 0.15, 0.56) + rng.uniform(-0.12, 0.12):
        for _ in range(rng.choice([0, 1, 2, 3], p=[0.12, 0.33, 0.33, 0.22])):
            knots.append((at + rng.normal() * 0.025, rng.uniform(0.04, 0.96) * wide, rng.uniform(0.0022, 0.0062)))
    flow, dark, ring = np.zeros_like(X), np.zeros_like(X), np.zeros_like(X)
    for kx, ky, r in knots:
        dx, dy = around(X - kx, SIZE), around(Y - ky, wide) if closed else Y - ky
        # the rings bend out around it
        flow += np.sign(dy) * r * 1.5 * np.exp(-(dx / (r * 5)) ** 2) * np.exp(-np.abs(dy) / (r * 3.5))
        d = np.hypot(dx * rng.uniform(0.85, 1.25), dy * rng.uniform(0.6, 1)) / r
        dark = np.maximum(dark, 1 / (1 + np.exp(np.minimum((d - 1) * 7, 50))) * rng.uniform(0.55, 1))
        ring += np.exp(-((d - 1.25) / 0.35) ** 2) * 0.3 + np.exp(-(dx / (r * 6)) ** 2 - (dy / (r * 2.5)) ** 2) * 0.22
    # the middle of the trunk lies behind the board, further away here and nearer there
    mid = wide * rng.uniform(-0.1, 1.1) + 0.012 * wander(3)
    deep = 0.03 + 0.012 * wander(4) + rng.uniform(0, 0.035)
    off = Y - flow - mid
    if closed:
        off = wide / np.pi * np.sin(np.pi * off / wide)
    r = np.sqrt(off ** 2 + deep ** 2) + 0.0006 * wander(24)
    step = rng.uniform(0.0036, 0.0058)
    p = (r / step + 0.35 * np.sin(r * 700 + rng.uniform(0, 7))) % 1
    late = np.clip(p, 0, 1) ** 2.4 * (1 - np.clip((p - 0.93) / 0.07, 0, 1))
    late *= 0.65 + 0.35 * np.clip(blur(rng.standard_normal(X.shape), 6, 260) * 60, -1, 1)
    fibre = blur(rng.standard_normal(X.shape), 0.5, 26)
    fibre /= fibre.std()
    tone = 1 + rng.normal() * 0.018
    c = BASE * tone * (1 + np.array([0.4, 0, -0.9]) * rng.normal() * 0.012)
    k = np.clip(late * 0.5 + fibre * 0.03 + ring, 0, 1)[..., None]
    c = c * (1 - k) + LATE * k
    d = dark[..., None] * 0.8
    c = c * (1 - d) + KNOT * d
    return c, late, dark


def main():
    rows = [board() for _ in range(ROWS)]
    c, grain = np.concatenate([r[0] for r in rows]), np.concatenate([r[1] + r[2] * 0.5 for r in rows])
    # tongue and groove: a narrow gap with the edges beside it just eased
    e = (np.arange(BOARD) + 0.5) * MPP
    edge = np.minimum(e, BOARD * MPP - e)
    face = np.tile(np.clip((edge - 0.0008) / 0.0028, 0, 1), ROWS)[:, None]
    flat = np.sqrt(1 - (1 - face) ** 2) * np.ones((1, LONG))
    shade = (1 - np.clip(flat, 0, 1))[..., None] * 0.85
    c = c * (1 - shade) + GROOVE * shade
    save('panel-white', c, blur(flat, 0.6, 0.6) * 1.5 - grain * 0.05, 0.72 - 0.08 * grain + 0.2 * (1 - flat))

    _, late, dark = board(384, True)
    c = 0.86 * (1 - 0.42 * late)[..., None] * np.array([1, 0.97, 0.94])
    c = c * (1 - 0.6 * dark[..., None])
    save('spruce', c, -late * 0.25, 0.75 + 0.15 * late)
    print('average of spruce', c.mean())


def save(key, c, h, r, k=2.0):
    v = np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, np.ones_like(h)], -1)
    n = v / np.linalg.norm(v, axis=-1, keepdims=True) * 0.5 + 0.5
    r = np.repeat(r[..., None], 3, 2)
    for ext, a, q, size in (('c', c, 84, None), ('n', n, 84, None), ('r', r, 70, (LONG // 2, h.shape[0] // 2))):
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
        (im.resize(size, Image.LANCZOS) if size else im).save(os.path.join(TEX, f'{key}_{ext}.webp'), quality=q, method=4)


main()
