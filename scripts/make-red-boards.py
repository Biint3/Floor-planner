#!/usr/bin/env python3
"""Generates the red-painted board wall of barns and sheds (needs numpy and Pillow).

    python3 scripts/make-red-boards.py

Writes public/tex/red-boards_{c,n,r}.webp, seamless: rough-sawn upright boards with a narrow strip nailed over every
joint, painted in a matt iron-oxide red that has worn a little along the grain. The light and the shadow of the strips
are in the relief; only the dirt in the corners is in the colour. The tile is 1.92 m square (see PBR in src/pbr.ts).
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
S, BOARDS, STRIP, PROUD = 1.92, 12, 0.044, 0.02
N = 2048                        # drawn at twice the size
M = S / N
rng = np.random.default_rng(7)


def noise(lx, ly, beta=1.6):
    f = np.hypot(np.fft.rfftfreq(N, M)[None, :] * lx, np.fft.fftfreq(N, M)[:, None] * ly)
    amp = (1 + f * f) ** (-beta)
    amp[0, 0] = 0
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((N, N))) * amp, s=(N, N))
    return a / a.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
x = (np.arange(N) + 0.5) * M
pitch = S / BOARDS
i = np.floor(x / pitch).astype(int)
u = x - (i + 0.5) * pitch                       # from the middle of the strip, which covers a joint
edge = STRIP / 2 + rng.uniform(-0.002, 0.002, BOARDS)[i]
strip = step(0.0012, -0.0012, np.abs(u) - edge)[None, :]
board = np.floor(x / pitch + 0.5).astype(int) % BOARDS
own = lambda spread: rng.normal(0, spread, BOARDS)
tone = (own(0.035)[board] * (1 - strip[0]) + own(0.045)[i] * strip[0])[None, :]

grain, fibre, cloud, saw = noise(0.0035, 0.3), noise(0.0018, 0.06), noise(0.06, 0.4, 2), noise(0.03, 0.0025)
# each board and strip has a grain of its own
for g in (grain, fibre):
    for b in range(BOARDS):
        on, turn = (board == b) & (strip[0] < 0.5), (i == b) & (strip[0] >= 0.5)
        g[:, on], g[:, turn] = np.roll(g, rng.integers(N), 0)[:, on], np.roll(g, rng.integers(N), 0)[:, turn]

value = 1 + tone + 0.045 * grain + 0.035 * fibre + 0.05 * cloud + 0.012 * saw
corner = np.exp(-np.clip(np.abs(u) - edge, 0, None) / 0.005)[None, :] * (1 - strip)
value = value * (1 - 0.62 * corner)
color = rgb('#8a3b2c') * value[..., None]
worn = step(1.5, 3.2, grain + 0.5 * cloud)[..., None] * 0.35      # greyish wood where the paint is thin
color += (rgb('#8d6a5b') - color) * worn

# nails, two rows a tile, sunk in the strips
y = (np.arange(N) + 0.5) * M
nail = np.zeros((N, N))
for b in range(BOARDS):
    for row in (0.35, 1.31):
        cx, cy = (b + 0.5) * pitch + rng.uniform(-0.004, 0.004), row + rng.uniform(-0.01, 0.01)
        nail = np.maximum(nail, step(0.0042, 0.0025, np.hypot(x[None, :] - cx, y[:, None] - cy)))
color *= (1 - 0.45 * nail)[..., None]

height = strip * PROUD + 0.0004 * grain + 0.00025 * fibre + 0.00015 * saw - 0.001 * nail
dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * M)
dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * M)
dx, dy = np.clip(dx, -1.6, 1.6), np.clip(dy, -1.6, 1.6)
n = np.stack([-dx, dy, np.ones_like(dx)], -1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
rough = np.clip(0.93 + 0.02 * cloud - 0.03 * fibre, 0, 1)


def save(name, a, quality):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((N // 2, N // 2), Image.LANCZOS).save(
        os.path.join(TEX, f'red-boards_{name}.webp'), quality=quality, method=6)


save('c', color, 84)
save('n', n * 0.5 + 0.5, 86)
save('r', np.repeat(rough[..., None], 3, -1), 60)
