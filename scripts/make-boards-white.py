#!/usr/bin/env python3
"""The whitewashed boards painted white (needs numpy and Pillow).

    python3 scripts/make-boards-white.py

Reads public/tex/panel-white_c.webp (scripts/make-boards.py) and writes panel-pure_c.webp: the same boards and joints,
with the grain and the knots only just showing through the paint. The wood around it throws warm light on a wall, so the
white is a neutral one.
"""
import os
import numpy as np
from PIL import Image

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tex')
WHITE = np.array([0.965, 0.968, 0.965])

a = np.asarray(Image.open(os.path.join(TEX, 'panel-white_c.webp')).convert('RGB')) / 255
rows = np.median(a, 1, keepdims=True).mean(2, keepdims=True)  # the joints are dark all along the board
joint = np.clip((0.8 - rows) / 0.3, 0, 1)
wood = np.clip(a / np.median(a, (0, 1)), 0, 1.06)
c = WHITE * wood ** (0.24 + 0.4 * joint)
print('average', (c.mean((0, 1)) * 255).round(), 'joints', round(float(joint.max()), 2))
Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, 'panel-pure_c.webp'), quality=84, method=6)
