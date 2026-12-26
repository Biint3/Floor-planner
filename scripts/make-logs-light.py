#!/usr/bin/env python3
"""The log wall of the outside in a lighter stain, for inside (needs numpy and Pillow).

    python3 scripts/make-logs-light.py

Reads public/tex/logs_c.webp (scripts/make-logs.py) and writes logs-light_c.webp: the same logs, knots and cracks. The
light in a room makes wood darker and redder than its picture, so the picture is lighter and paler than it looks there.
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
STAIN = np.array([1.75, 2.55, 3.9])  # how much lighter in red, green and blue

a = (np.asarray(Image.open(os.path.join(TEX, 'logs_c.webp')).convert('RGB')) / 255) ** 2.2 * STAIN
# the brightest streaks level off instead of burning out
a = np.where(a > 0.5, 0.5 + 0.4 * np.tanh((a - 0.5) / 0.4), a)
a = a ** (1 / 2.2)
print('average', (a.mean((0, 1)) * 255).round())
Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, 'logs-light_c.webp'), quality=84, method=6)
