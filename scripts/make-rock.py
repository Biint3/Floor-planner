#!/usr/bin/env python3
"""Generates the rock tiles for floors and walls (needs numpy and Pillow).

    python3 scripts/make-rock.py

Writes public/tex/rock-tile_{c,n,r}.webp, seamless: large tiles of dark slate with rust-gold patches and thin pale
veins, after a photo of real ones. Every tile is a slab of its own, so nothing has to run on over a joint. The sheet is
3.6 × 3.6 m (see PBR in src/pbr.ts): 3 × 6 tiles of 120 × 60 cm, laid joint over joint.
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
SIZE, N, COLS, ROWS = 3.6, 2048, 3, 6
M = SIZE / N                    # metres a pixel
FH, FW = 512, 1024              # a slab is worked out a little larger than its tile, and cut to size
JOINT = 0.0035
rng = np.random.default_rng(64)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def noise(size, beta=2.6, finest=0.0, along=1.0):
    """Clouds about `size` metres across, with ever finer detail down to `finest`; `along` stretches them lengthwise."""
    fx, fy = np.fft.rfftfreq(FW, M)[None, :] * along, np.fft.fftfreq(FH, M)[:, None]
    f = np.hypot(fx, fy) * size
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((FH, FW))) * (1 + f ** 2) ** (-beta / 2) * np.exp(-(f / size * finest) ** 2), (FH, FW))
    return (a - a.mean()) / a.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, k):
    return a + (b - a) * k[..., None]


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), a.shape)


def crack(img, y, x, heading, length, strength, depth=0):
    """A vein that wanders from a point, thins out and splits."""
    turn, i = 0.0, 0
    n = int(length / M)
    jag = heading
    while i < n:
        if i % 9 == 0:
            turn = rng.normal() * 0.3
            jag += (heading - jag) * 0.5 + turn
        y, x = y + np.sin(jag), x + np.cos(jag)
        iy, ix = int(np.floor(y)), int(np.floor(x))
        if not (0 <= iy < FH - 1 and 0 <= ix < FW - 1):
            return
        s, fy, fx = strength * (1 - i / n) ** 0.6 * (0.55 + 0.45 * np.sin(i * 0.05 + heading * 9) ** 2), y - iy, x - ix
        for dy, dx, k in ((0, 0, (1 - fy) * (1 - fx)), (0, 1, (1 - fy) * fx), (1, 0, fy * (1 - fx)), (1, 1, fy * fx)):
            img[iy + dy, ix + dx] = max(img[iy + dy, ix + dx], s * k)
        if depth < 3 and rng.random() < 0.011:
            crack(img, y, x, jag + rng.choice([-1, 1]) * rng.uniform(0.35, 1.0), length * rng.uniform(0.2, 0.5), s * 0.75, depth + 1)
        i += 1


def slab(rust, veins, tone):
    """Colour, height and roughness of one tile. `rust`: about the share of it that is rusty."""
    cloud, fine, grit = noise(0.35, 2.4, 0.003, 1.5), noise(0.05, 1.7, 0.0, 1.7), noise(0.006, 1.4, 0.0, 1.5)
    c = mix(rgb('#2c3031'), rgb('#7a7b78'), step(-4.2, 4.4, cloud * 0.75 + fine * 0.6 + grit * 0.75))
    c = mix(c, rgb('#584f40'), step(0.0, 2.0, noise(0.3, 2.4, 0.0, 1.5)) * 0.6)    # brownish parts
    c = mix(c, rgb('#8a8c8a'), step(0.9, 2.8, noise(0.3, 1.9, 0.0, 1.8) + grit * 0.3) * 0.55)   # pale, misty parts
    c = c * tone
    h = cloud * 0.10 + fine * 0.16 + grit * 0.10

    # rust: where a field of clouds is high. Its edge is crisp in some places and fades out in others
    # and it gathers along the sides of the slab, as in the photo
    yy, xx = np.mgrid[0:FH, 0:FW]
    side = np.maximum(np.abs(yy / FH - 0.5) * 2, (np.abs(xx / FW - 0.5) * 2) ** 2)
    f = noise(0.9, 3.0, 0.0, 1.9) + (side - 0.5) * 1.1 + noise(0.12, 2.4, 0.0, 1.6) * 0.13 + noise(0.02, 1.8) * 0.035
    at = np.quantile(f, 1 - rust)
    soft = 0.05 + 0.9 * step(-0.3, 1.5, noise(0.4, 3))
    k = step(at - soft * 0.5, at + soft * 0.5, f)
    stain = step(at - 0.75, at + 0.1, f) * (1 - k)
    c = mix(c, rgb('#5f4a30'), stain * 0.7 * step(-0.8, 1.2, noise(0.12, 2.2)))
    r1, r2 = noise(0.16, 2.2, 0.0, 2.2), noise(0.02, 1.6, 0.0, 1.8)
    gold = mix(rgb('#674b2c'), rgb('#a5845a'), step(-2.3, 2.0, r1 + r2 * 0.5 + grit * 0.5))
    gold = mix(gold, rgb('#9d8b6b'), step(0.3, 2.0, noise(0.2, 2.2, 0.0, 1.8)) * 0.7)
    # slate showing through, as pits and flakes that lie along the tile
    flakes = noise(0.03, 1.8, 0.0, 2.4) + noise(0.3, 2.8, 0.0, 1.8) * 1.2
    pits = step(1.2, 2.3, flakes)
    k = k * (1 - pits * 0.88)
    c = mix(c, gold, k * (0.86 + 0.08 * np.clip(fine, -1, 1)))
    rim = np.exp(-((f - at) / 0.05) ** 2) * (soft < 0.3)
    c = c * (1 - rim * 0.12)[..., None]
    h = h + k * 0.35 - pits * step(at, at + 0.2, f) * 0.5

    # veins, with fainter hair cracks around them
    v = np.zeros((FH, FW))
    for _ in range(veins):
        a = rng.uniform(-0.9, 0.9) + rng.choice([0, np.pi])
        crack(v, rng.uniform(0.05, 0.6) * FH, rng.uniform(0.1, 0.6) * FW, a, rng.uniform(0.5, 1.3), rng.uniform(0.6, 1.0))
    for _ in range(veins * 3):
        crack(v, rng.random() * FH, rng.random() * FW, rng.uniform(0, 6.28), rng.uniform(0.08, 0.35), rng.uniform(0.2, 0.5), 2)
    line = np.clip(v * 0.75 + blur(v, 1.0) * 1.3, 0, 1)
    halo = np.clip(blur(v, 7) * 5, 0, 1) * step(-0.6, 1.4, noise(0.06, 2))
    c = mix(c, rgb('#8d9293'), halo * 0.5 * (1 - k * 0.6))
    c = mix(c, rgb('#c9ccc8'), line * 0.95 * (1 - k * 0.55))
    # specks of mica
    c = mix(c, rgb('#a9aca6'), step(3.1, 4.2, noise(0.004, 1.2)) * 0.6)
    # the light in the rooms deepens dark colours and adds colour of its own, so the sheet is lighter and greyer than the photo
    c = np.clip(c, 0, 1) ** 0.7
    c = mix(np.broadcast_to(c.mean(-1, keepdims=True), c.shape), c, np.full(k.shape, 0.7))
    return c, h - line * 0.2, 0.58 + 0.12 * k - 0.05 * line + grit * 0.02


def main():
    c, h, r = np.zeros((N, N, 3)), np.zeros((N, N)), np.zeros((N, N))
    y, x = np.mgrid[0:N, 0:N] + 0.5
    # some tiles are nearly all slate, some half rust: spread so that every row and column has both
    share = np.array([[.03, .30, .10], [.24, .02, .38], [.08, .20, .03], [.42, .06, .16], [.02, .27, .09], [.18, .04, .32]])
    for j in range(ROWS):
        for i in range(COLS):
            y0, y1, x0, x1 = round(j * N / ROWS), round((j + 1) * N / ROWS), round(i * N / COLS), round((i + 1) * N / COLS)
            sc, sh, sr = slab(share[j, i], int(rng.integers(2, 6)), rng.uniform(0.88, 1.12))
            s = (slice(60, 60 + y1 - y0), slice(100, 100 + x1 - x0))
            c[y0:y1, x0:x1], h[y0:y1, x0:x1], r[y0:y1, x0:x1] = sc[s], sh[s], sr[s]
    d = np.minimum(np.abs((x / N * COLS + 0.5) % 1 - 0.5) * N / COLS, np.abs((y / N * ROWS + 0.5) % 1 - 0.5) * N / ROWS) * M
    m = np.clip((d - JOINT / 2) / M + 0.5, 0, 1)
    c = mix(np.broadcast_to(rgb('#8b8a84'), c.shape), c, m)
    h, r = h * m - (1 - m) * 1.2, r * m + 0.9 * (1 - m)
    half = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3))
    h, r = half(h), half(r)
    n = np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)), np.roll(h, -1, 0) - np.roll(h, 1, 0), np.ones_like(h)], -1)
    n = n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
    for ext, a, q in (('c', c, 70), ('n', n, 78), ('r', np.repeat(r[..., None], 3, 2), 70)):
        p = os.path.join(TEX, f'rock-tile_{ext}.webp')
        Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(p, quality=q, method=6)
        print(p, os.path.getsize(p) // 1024, 'kB')


main()
