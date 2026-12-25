#!/usr/bin/env python3
"""Generates the floor and wall finishes that are not photo scans of their own (needs numpy and Pillow).

    python3 scripts/make-finishes.py [name …]

Writes public/tex/<key>_{c,n,r}.webp, all seamless. The wood is cut board by board from the veneer photos that are
there already (Poly Haven, CC0), so it has real grain; tiles, mosaics and plaster are drawn. The size of each tile in
metres is in src/pbr.ts (PBR) and has to match the one given here.
"""
import os
import sys
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
N = 1024


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def fnoise(rng, beta=2.0, lo=1, hi=1e9, sx=1.0, sy=1.0, n=N):
    """Seamless noise with a 1/f^beta spectrum between two frequencies (cycles per tile)."""
    f = np.hypot(np.fft.fftfreq(n)[None, :] * n * sx, np.fft.fftfreq(n)[:, None] * n * sy)
    amp = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1e-6) ** (beta / 2), 0)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * amp).real
    return a / a.std()


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None, :]
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2))).real


def normal(h, k):
    v = np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, np.ones_like(h)], -1)
    return v / np.linalg.norm(v, axis=-1, keepdims=True) * 0.5 + 0.5


def save(key, c, h, r, k=2.0):
    for ext, a, q in (('c', c, 82), ('n', normal(h, k), 86), ('r', r, 80)):
        a = np.clip(a, 0, 1)
        if a.ndim == 2:
            a = np.repeat(a[..., None], 3, 2)
        Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, f'{key}_{ext}.webp'), quality=q, method=6)
    print(key)


# ------------------------------------------------------------------ wood

class Wood:
    """Grain from a veneer photo that is `size` metres across, as brightness around 0, running along the rows' axis 0."""
    def __init__(self, key, size, turn=False):
        im = Image.open(os.path.join(TEX, f'{key}_c.webp')).convert('L')
        a = np.asarray(im, float) / 255
        if turn:
            a = a.T
        self.a = (a - blur(a, 120)) / a.mean()
        self.size = size

    def cut(self, rng, L, W, mpp, stretch=1.0):
        """A board L × W pixels at mpp metres a pixel, from a random place in the photo."""
        k = mpp / (self.size / self.a.shape[0])
        n = self.a.shape[0]
        y = (rng.integers(n) + np.arange(L) * k * stretch) % n
        x = (rng.integers(n) + np.arange(W) * k) % n
        if rng.random() < 0.5:
            x = x[::-1]
        y0, x0 = y.astype(int), x.astype(int)
        fy, fx = (y - y0)[:, None], (x - x0)[None, :]
        y1, x1 = (y0 + 1) % n, (x0 + 1) % n
        a = self.a
        return (a[np.ix_(y0, x0)] * (1 - fx) + a[np.ix_(y0, x1)] * fx) * (1 - fy) + (a[np.ix_(y1, x0)] * (1 - fx) + a[np.ix_(y1, x1)] * fx) * fy


def board(wood, rng, L, W, mpp, base, contrast, vary, warm=0.0, knots=0.0, stretch=1.0):
    """Colour of one board: its grain, its own tone, and knots (so many per metre)."""
    g = wood.cut(rng, L, W, mpp, stretch) * contrast
    y, x = np.mgrid[0:L, 0:W].astype(float)
    dark = np.zeros((L, W))
    for _ in range(rng.poisson(knots * L * mpp)):
        cy, cx, r = rng.random() * L, (0.15 + 0.7 * rng.random()) * W, (0.004 + 0.007 * rng.random()) / mpp
        d = np.hypot((y - cy) / 1.35, x - cx) / r
        dark += np.exp(-d ** 4) * 0.75 + np.exp(-((d - 1.15) / 0.3) ** 2) * 0.25
        halo = np.exp(-((y - cy) / (r * 5)) ** 2 - ((x - cx) / (r * 2.2)) ** 2)
        g = g - halo * 0.06 + np.sin(d * 5) * halo * 0.035
    tone = 1 + rng.normal() * vary
    c = base[None, None] * (tone + g)[..., None]
    c = c * (1 + np.array([0.5, 0, -0.8]) * rng.normal() * warm)
    # darker grain is also redder
    c = c * (1 + np.clip(-g, 0, 0.4)[..., None] * np.array([0.25, -0.05, -0.4]))
    k = np.clip(dark, 0, 1)[..., None] * 0.62
    return c * (1 - k) + rgb('#7a4520') * k * (0.8 + 0.4 * base.mean())


def planks(key, wood, size, across, base, seed, contrast=1.0, vary=0.05, warm=0.03, knots=0.0, lengths=(1.0, 1.0), gap=0.0015, joint=0.45, rough=0.6, stagger=None, groove=0.6):
    """Boards along V. `across`: how many fit in the tile; `lengths`: shortest and longest piece, as a share of the tile."""
    rng = np.random.default_rng(seed)
    mpp, W = size / N, N // across
    assert W * across == N, key
    c, h = np.zeros((N, N, 3)), np.ones((N, N))
    b = rgb(base)
    for i in range(across):
        x0 = i * W
        cuts, at = [], 0
        while at < N - 1:
            L = int(N * rng.uniform(*lengths))
            if N - at - L < N * lengths[0] * 0.6:
                L = N - at
            cuts.append(L)
            at += L
        col, line = np.concatenate([board(wood, rng, L, W, mpp, b, contrast, vary, warm, knots) for L in cuts]), np.ones((N, W))
        if len(cuts) > 1 or stagger:
            e = 0
            for L in cuts:
                line[e:e + max(1, round(gap / mpp))] = 0
                e += L
        line[:, :max(1, round(gap / mpp))] = 0
        off = rng.integers(N)
        c[:, x0:x0 + W], h[:, x0:x0 + W] = np.roll(col, off, 0), np.roll(line, off, 0)
    s = blur(h, 0.6)
    c = c * (1 - (1 - s)[..., None] * (1 - joint))
    g = c.mean(-1)
    save(key, c, blur(h, 0.9) * groove + (g - blur(g, 4)) * 0.4, rough + (g.mean() - g) * 0.35)


def herringbone(key, wood, base, seed, k=5, reps=4, contrast=0.8, vary=0.045):
    """Blocks 1 × k laid square to each other; the pattern repeats every 2k widths."""
    rng = np.random.default_rng(seed)
    n = 2 * k * (reps // 2)          # cells per tile
    P = N // n
    M = P * n
    size = n * 0.09
    c, h = np.zeros((M, M, 3)), np.ones((M, M))
    b = rgb(base)
    done = np.zeros((n, n), bool)
    for d in range(2 * n):
        for m in range(n):
            # one block lying and one standing, stepping along the diagonal
            for lying, (r, q) in ((True, (d, d + m * 2 * k)), (False, (d + 1, d + m * 2 * k))):
                cells = [(r % n, (q + i) % n) for i in range(k)] if lying else [((r + i) % n, q % n) for i in range(k)]
                if any(done[y, x] for y, x in cells):
                    continue
                t = board(wood, rng, k * P, P, size / M, b, contrast, vary, 0.02)
                e = np.ones((k * P, P))
                e[:1], e[-1:], e[:, :1], e[:, -1:] = 0, 0, 0, 0
                if lying:
                    t, e = t.transpose(1, 0, 2), e.T
                for i, (y, x) in enumerate(cells):
                    done[y, x] = True
                    s = (slice(None), slice(i * P, (i + 1) * P)) if lying else (slice(i * P, (i + 1) * P), slice(None))
                    c[y * P:(y + 1) * P, x * P:(x + 1) * P], h[y * P:(y + 1) * P, x * P:(x + 1) * P] = t[s], e[s]
    assert done.all(), f'{(~done).sum()} cells of {key} are empty'
    s = blur(h, 0.6)
    c = c * (1 - (1 - s)[..., None] * 0.45)
    save(key, c, blur(h, 0.8) * 0.5, 0.62 * np.ones((M, M)))
    print('  size', round(size, 3))


# ------------------------------------------------------------------ tiles

def field(rng, cid, base, vary, mottle, scale=(2, 60), n=N):
    """Tiles in one colour, each a little different, with clouds in the glaze or stone."""
    tone = rng.normal(size=cid.max() + 1)[cid] * vary
    return rgb(base)[None, None] * (1 + tone + fnoise(rng, 2.4, *scale) * mottle)[..., None]


def tiles(key, cols, rows, base, grout, seed, gap=3, bond=0.0, vary=0.02, mottle=0.02, scale=(2, 60), pillow=0.0, rough=0.25, groutrough=0.9, k=2.0, palette=None):
    """cols × rows tiles; `bond` shifts every other row by that share of a tile."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:N, 0:N] + 0.5
    r = np.floor(y / N * rows).astype(int)
    u = x / N * cols + (r % 2) * bond
    q = np.floor(u).astype(int) % cols
    du, dv = np.minimum(u % 1, 1 - u % 1) * N / cols, np.minimum(y / N * rows % 1, 1 - y / N * rows % 1) * N / rows
    m = blur((np.minimum(du, dv) > gap / 2).astype(float), 0.7)
    cid = r * cols + q
    c = field(rng, cid, base, vary, mottle, scale)
    if palette:
        c = np.array([rgb(p) for p in palette])[rng.integers(len(palette), size=cols * rows)][cid] * (c / rgb(base))
    h = m * 0.7 + np.clip(np.minimum(du, dv) / 12, 0, 1) ** 0.5 * pillow
    c = c * m[..., None] + rgb(grout) * (1 - m)[..., None] * (1 + fnoise(rng, 1, 20, 400) * 0.02)[..., None]
    save(key, c, blur(h, 0.7), rough * m + groutrough * (1 - m), k)


def voronoi(pts, metric=None):
    """Distance to the nearest and second-nearest of seamless points (in tile units), and which one."""
    y, x = (np.mgrid[0:N, 0:N] + 0.5) / N
    d1, d2, cid = np.full((N, N), 9.0), np.full((N, N), 9.0), np.zeros((N, N), int)
    for i, (px, py) in enumerate(pts):
        dx, dy = (x - px + 0.5) % 1 - 0.5, (y - py + 0.5) % 1 - 0.5
        d = np.hypot(dx, dy)
        near = d < d1
        d2 = np.where(near, d1, np.minimum(d2, d))
        cid = np.where(near, i, cid)
        d1 = np.where(near, d, d1)
    return d1, d2, cid


def hexagons():
    rng = np.random.default_rng(31)
    pts = [((i + (j % 2) / 2) / 7, (j + 0.5) / 8) for j in range(8) for i in range(7)]
    d1, d2, cid = voronoi(pts)
    m = blur(((d2 - d1) > 0.005).astype(float), 0.7)
    warp = fnoise(rng, 4.2, 1, 24)
    y, x = np.mgrid[0:N, 0:N] / N
    shift = rng.random((len(pts), 2))[cid] * 3
    vein = np.clip(1 - np.abs(np.sin(np.pi * (3 * (x + shift[..., 0]) + 2 * (y + shift[..., 1]) + warp * 0.3))) * 3.2, 0, 1) ** 2
    c = field(rng, cid, '#eeedea', 0.012, 0.012) - vein[..., None] * np.array([0.10, 0.098, 0.092])
    c = c * m[..., None] + rgb('#c4c2bd') * (1 - m)[..., None]
    save('hex-tile', c, m * 0.6, 0.3 * m + 0.85 * (1 - m))


def pebbles():
    """Broken-tile mosaic in greys and beige."""
    rng = np.random.default_rng(37)
    k = 22
    pts = [((i + 0.5 + (rng.random() - 0.5) * 0.75) / k, (j + 0.5 + (rng.random() - 0.5) * 0.75) / k) for j in range(k) for i in range(k)]
    d1, d2, cid = voronoi(pts)
    m = blur(((d2 - d1) > 0.0075).astype(float), 0.8)
    pal = np.array([rgb(p) for p in ('#dcd6cb', '#bdb5a8', '#8d8a86', '#6b6a69', '#a59a8a', '#efece5', '#4f5052')])
    c = pal[rng.integers(len(pal), size=len(pts))][cid] * (1 + fnoise(rng, 2, 4, 120) * 0.02)[..., None]
    c = c * m[..., None] + rgb('#cbc7be') * (1 - m)[..., None]
    save('pebble', c, m * 0.8, 0.5 * m + 0.9 * (1 - m))


def matting():
    """A dark entrance mat, wall to wall."""
    rng = np.random.default_rng(41)
    a = fnoise(rng, 0.6, 60, 420)
    save('mat', rgb('#3b3a39')[None, None] * (1 + a * 0.16 + fnoise(rng, 2, 1, 12) * 0.02)[..., None], blur(a, 0.8) * 0.35, 0.97 * np.ones((N, N)))


def lino():
    """Dark grey-brown linoleum in one piece: soft clouds and a fine speckle."""
    rng = np.random.default_rng(57)
    cloud, fine = fnoise(rng, 2.2, 2, 60), fnoise(rng, 0.8, 80, 420)
    save('lino', rgb('#786c63')[None, None] * (1 + cloud * 0.05 + fine * 0.025)[..., None], blur(fine, 1) * 0.05, 0.5 + np.clip(cloud, -2, 2) * 0.04)


# ------------------------------------------------------------------ walls

def limewash():
    rng = np.random.default_rng(43)
    cloud = fnoise(rng, 3.0, 1, 24) * 0.55 + fnoise(rng, 2.2, 6, 120, sx=1.6, sy=0.7) * 0.45
    save('limewash', rgb('#cdbdab')[None, None] * (1 + cloud * 0.035)[..., None] * (1 + cloud[..., None] * np.array([0, -0.004, -0.010])), blur(cloud, 1.5) * 0.12, 0.93 * np.ones((N, N)))


def wallpaper():
    """Structured wallpaper with vertical ridges, painted off-white."""
    rng = np.random.default_rng(47)
    a = blur(fnoise(rng, 1.2, 12, 260, sx=1, sy=0.16 ** -1 * 0.9), 0.8)
    a = a / a.std()
    save('wallpaper', rgb('#e9dfd2')[None, None] * (1 + np.clip(a, -2, 2) * 0.022)[..., None], a * 0.22, 0.93 * np.ones((N, N)))


def slats():
    """Oak slats on black felt: 24 to the tile, 27 mm wide with 13 mm between."""
    rng = np.random.default_rng(53)
    wood, W = Wood('veneer-oak', 1.83), N // 16
    c, h = np.zeros((N, N, 3)), np.zeros((N, N))
    on = round(W * 0.675)
    for i in range(16):
        col = board(wood, rng, N, on, 0.64 / N, rgb('#c39a69'), 0.8, 0.05, 0.02)
        # the photo does not wrap at this scale: fade the ends into each other
        f = np.linspace(0, 1, 96)[:, None, None]
        col[-96:] = col[-96:] * (1 - f) + col[:96][::-1] * f
        x = i * W + (W - on) // 2
        c[:, x:x + on], h[:, x:x + on] = col, 1
        c[:, x + on - 2:x + on] *= 0.6
        c[:, x:x + 2] *= 0.8
    m = h[..., None]
    c = c * m + rgb('#1d1c1b') * (1 - m) * (1 + fnoise(rng, 0.8, 40, 400) * 0.1)[..., None]
    save('slats', c, blur(h, 1.2), 0.62 * h + 0.98 * (1 - h), 6)


def panelling(key, wood, base, seed, contrast=0.7, vary=0.05, warm=0.05, rough=0.6):
    """Tongue-and-groove boards lying along U, 16 of 10 cm to the tile: rounded edges with a dark groove between them.
    A board is as long as the wall, so its grain closes on itself and shows no joint."""
    rng = np.random.default_rng(seed)
    size, W = 1.6, N // 16
    x = np.arange(W) + 0.5
    edge = np.minimum(x, W - x) * size / N                  # to the middle of the groove (m)
    face = np.clip((edge - 0.0018) / 0.0055, 0, 1)          # 0 in the groove, 1 on the flat of the board
    round_ = np.sqrt(1 - (1 - face) ** 2)
    c, h = np.zeros((N, N, 3)), np.zeros((N, N))
    for i in range(16):
        col = board(wood, rng, N, W, size / N, rgb(base), contrast, vary, warm, stretch=wood.size / size)
        c[:, i * W:(i + 1) * W] = col * (0.2 + 0.8 * round_ ** 0.8)[None, :, None]
        h[:, i * W:(i + 1) * W] = round_[None]
    c, h = c.transpose(1, 0, 2), h.T
    g = c.mean(-1)
    save(key, c, blur(h, 0.7) * 1.6 + (g - blur(g, 4)) * 0.35, rough + (1 - h) * 0.25)


OAK, WALNUT, FINE = ('veneer-oak', 1.83), ('veneer-walnut', 1.8), ('veneer-white-oak', 0.9)
ALL = {
    # boards 12 cm wide, long, with knots
    'pine': lambda: planks('pine', Wood(*OAK), 1.92, 16, '#d6a263', 3, contrast=0.75, knots=1.3, lengths=(1, 1), gap=0.0025, joint=0.35, rough=0.5),
    'pine-light': lambda: planks('pine-light', Wood(*OAK), 1.92, 16, '#dbbd98', 5, contrast=0.6, knots=1.1, lengths=(1, 1), gap=0.0025, joint=0.4, rough=0.72),
    # strips 7 cm wide
    'strip-oak': lambda: planks('strip-oak', Wood(*OAK), 1.12, 16, '#cb9a62', 7, contrast=0.8, vary=0.07, lengths=(0.25, 0.5), gap=0.0011, joint=0.6, rough=0.5, stagger=True, groove=0.25),
    'strip-dark': lambda: planks('strip-dark', Wood(*WALNUT), 1.12, 16, '#a5704a', 11, contrast=1.2, vary=0.10, warm=0.05, lengths=(0.25, 0.5), gap=0.0011, joint=0.55, rough=0.38, stagger=True, groove=0.25),
    'herringbone': lambda: herringbone('herringbone', Wood(*FINE), '#c9ad8c', 13),
    'hardwood-deck': lambda: planks('hardwood-deck', Wood(*WALNUT), 1.6, 16, '#8a4b30', 17, contrast=1.3, vary=0.1, warm=0.04, lengths=(1, 1), gap=0.006, joint=0.12, rough=0.62, groove=1.2),
    'grey-deck': lambda: planks('grey-deck', Wood(*FINE), 1.6, 16, '#8e8a84', 19, contrast=1.3, vary=0.08, warm=0.02, lengths=(1, 1), gap=0.006, joint=0.12, rough=0.9, groove=1.2),
    # 60 cm slate, 5 cm and 2.5 cm mosaics, 15 cm terracotta
    'dark-tile': lambda: tiles('dark-tile', 3, 3, '#4b4e52', '#36383a', 21, gap=3, vary=0.05, mottle=0.075, scale=(2, 200), rough=0.5),
    'mosaic-white': lambda: tiles('mosaic-white', 12, 12, '#dedddb', '#bdbab4', 23, gap=5, vary=0.025, mottle=0.008, rough=0.35),
    'mosaic-blue': lambda: tiles('mosaic-blue', 24, 24, '#33587f', '#8b9aa8', 25, gap=4, vary=0.09, mottle=0.02, rough=0.3),
    'terracotta': lambda: tiles('terracotta', 8, 8, '#bf9064', '#a89a87', 27, gap=6, vary=0.05, mottle=0.04, scale=(3, 160), rough=0.6),
    'hex-tile': hexagons, 'pebble': pebbles, 'mat': matting, 'lino': lino,
    # walls: 15 cm squares, 20 × 10 cm brick bond, 60 × 30 cm, 60 × 60 cm slate
    'wall-tile': lambda: tiles('wall-tile', 8, 8, '#eff1f1', '#cfd0ce', 33, gap=3, vary=0.007, mottle=0.004, pillow=0.35, rough=0.14, k=1.6),
    'wall-tile-dark': lambda: tiles('wall-tile-dark', 8, 8, '#eff1f1', '#5b5a58', 37, gap=4, vary=0.007, mottle=0.004, pillow=0.35, rough=0.14, k=1.6),
    'wall-metro': lambda: tiles('wall-metro', 6, 12, '#f1f1ef', '#d6d5d1', 35, gap=4, bond=0.5, vary=0.007, mottle=0.004, pillow=0.6, rough=0.16, k=1.8),
    'wall-grey': lambda: tiles('wall-grey', 3, 6, '#bdb7ae', '#a29d95', 39, gap=3, bond=0.5, vary=0.015, mottle=0.03, scale=(2, 120), rough=0.5),
    'wall-slate': lambda: tiles('wall-slate', 3, 3, '#5a5650', '#3c3a37', 45, gap=3, vary=0.06, mottle=0.11, scale=(2, 200), rough=0.5),
    'limewash': limewash, 'wallpaper': wallpaper, 'slats': slats,
    'panel': lambda: panelling('panel', Wood(*OAK), '#dcc8a8', 61, warm=0.025),
    'panel-dark': lambda: panelling('panel-dark', Wood(*WALNUT), '#80563b', 67, contrast=0.9, vary=0.06, warm=0.025),
}
for name in sys.argv[1:] or ALL:
    ALL[name]()
