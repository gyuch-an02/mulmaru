"""Lays the frames of burn.py on one sheet, assets/fire.webp, for src/client/gfx/flame.ts.

    python pack.py IN.npz ../../assets/fire.webp      needs numpy, scipy, pillow

Above: 8 by 8 pictures, red how thick the flame is, green how hot. Below, a quarter as fine: where the
flame is going by the next picture (red to the right, green up; half is still), to glide between two pictures.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

CELL, WIDE, TALL, MOVES, THICK = (112, 168), 0.9, 1.35, 0.25, 11.0   # must agree with SHEET in flame.ts
q = np.load(sys.argv[1]); a, fade, fps = q['a'], int(q['fade']), float(q['fps']); n = len(a) - fade
dx = float(q['wide']) / a.shape[3]; a = a.copy(); a[:, 1:4] *= a[:, :1]           # what is averaged is weighed by the glow
for i in range(fade): a[i] = a[n + i] * (1 - i / fade) + a[i] * (i / fade)       # the end runs into the beginning
a = a[:n]; w, h = int(round(WIDE / dx)), int(round(TALL / dx)); x0 = (a.shape[3] - w) // 2; a = a[:, :, a.shape[2] - h:, x0:x0 + w]
def fit(f, size): return np.clip(zoom(f, (size[1] / f.shape[0], size[0] / f.shape[1]), order=1, grid_mode=True, mode='nearest'), None, None)
def spread(f, by): return gaussian_filter(f, by)
W, H = CELL; sheet = np.zeros((H * 8 + H * 2, W * 8, 3)); sheet[H * 8:] = .5; edge = np.ones((H, W)); k = np.arange(W); edge *= np.clip(np.minimum(k, W - 1 - k) / 8, 0, 1); edge *= np.clip(np.arange(H) / 56, 0, 1)[:, None]
for i, f in enumerate(a):
    r, c = divmod(i, 8); g = fit(f[0], CELL); heat = fit(spread(f[1], 1), CELL) / (fit(spread(f[0], 1), CELL) + 1e-6)
    sheet[r * H:(r + 1) * H, c * W:(c + 1) * W, 0] = (1 - np.exp(-np.maximum(g, 0) * THICK)) * edge; sheet[r * H:(r + 1) * H, c * W:(c + 1) * W, 1] = heat
    s = (W // 4, H // 4); m = sum(spread(f[0], b) * 9. ** -j for j, b in enumerate((2, 6, 16))) + 1e-9
    for ch, size in ((2, WIDE), (3, TALL)): v = sum(spread(f[ch], b) * 9. ** -j for j, b in enumerate((2, 6, 16))) / m; sheet[H * 8 + r * s[1]:H * 8 + (r + 1) * s[1], c * s[0]:(c + 1) * s[0], ch - 2] = fit(v, s) / fps / size / MOVES / 2 + .5
im = Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype('uint8')); im.save(sys.argv[2], lossless=False, quality=92, method=6); print(im.size, 'moves most', abs(sheet[H * 8:, :W * 2] - .5).max() * 2)
