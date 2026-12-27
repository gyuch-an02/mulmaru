"""Paints a picture taken in the game stroke by stroke, as a painter would, and films it for the loading screen: pencil lines on
bare paper, a thin wash, then ever finer brushes, with one spot (the dog) finished last.
Writes OUT_DIR/frames/0000.jpg ... and OUT_DIR/load.webp; tools/ui/film.mjs makes the film of them.
Usage: python tools/ui/timelapse.py picture.png OUT_DIR [left,top,right,bottom of the last spot, in pixels of 1600x900]   (needs numpy and opencv-python)"""
import os
import sys

import cv2
import numpy as np

W, H, FPS = 1600, 900, 30
PAPER = np.array([192, 218, 230], np.float32)  # #e6dac0, as blue, green, red
INK = np.array([32, 44, 62], np.float32)
SKETCH = (0.1, 1.7)  # seconds the pencil is at work
# brush radius, seconds from and to, how far apart strokes lie (in radii), longest path (in radii), hairs, frames a stroke takes, how much paper shines through
BRUSHES = [(62, 1.2, 2.7, 0.8, 9, 26, 12, 0.42), (30, 2.3, 4.1, 0.75, 9, 15, 8, 0.1), (14, 3.5, 5.6, 0.8, 9, 8, 5, 0), (7, 4.9, 6.9, 0.95, 9, 5, 3, 0), (3.2, 6.0, 7.7, 1.6, 10, 3, 2, 0), (1.6, 6.9, 7.9, 2.6, 11, 2, 1, 0)]
LAST = (7.2, 8.6)  # the last spot gets its fine strokes here
END = 9.0


def smooth(im, s):
    return cv2.GaussianBlur(im, (0, 0), s)


def flow(grey, s):
    """The way a brush would run at each point: along edges, and evenly between them."""
    gx, gy = cv2.Sobel(grey, cv2.CV_32F, 1, 0), cv2.Sobel(grey, cv2.CV_32F, 0, 1); a, b, c = smooth(gx * gx, s), smooth(gx * gy, s), smooth(gy * gy, s)
    return 0.5 * np.arctan2(2 * b, a - c) + np.pi / 2


def strokes(im, r, step, longest, rng, was):
    """Curved strokes of one brush over the parts of the picture that `was`, what is painted so far, gets wrong."""
    ref = smooth(im, max(0.6, r * 0.5)); way = flow(ref.mean(2), max(2.5, r * 0.9)); off = np.abs(ref - was).sum(2); cell = max(2, int(r * step)); out = []
    for y0 in range(0, H, cell):
        for x0 in range(0, W, cell):
            x, y = x0 + rng.random() * cell, y0 + rng.random() * cell; i, j = min(H - 1, int(y)), min(W - 1, int(x))
            if r < 20 and off[i, j] < 26:
                continue
            col = ref[i, j]; path = [(x, y)]; a = way[i, j] + (np.pi if rng.random() < 0.5 else 0); n = int(longest * (0.6 + rng.random() * 0.6))
            for k in range(n):
                x += np.cos(a) * r; y += np.sin(a) * r; i, j = int(y), int(x)
                if not (0 <= i < H and 0 <= j < W) or (k > 1 and np.abs(ref[i, j] - col).sum() > np.abs(was[i, j] - ref[i, j]).sum() * 0.8 + 18):
                    break
                path.append((x, y)); b = way[i, j]; b += np.pi if np.cos(b - a) < 0 else 0; a += np.arctan2(np.sin(b - a), np.cos(b - a)) * 0.7
            if len(path) == 1:
                path.append((x0 + np.cos(a) * r * 0.8 + rng.random(), y0 + np.sin(a) * r * 0.8))
            out.append((np.array(path, np.float32), col))
    return out


def dab(cv, path, col, r, hairs, rng_row, thin, starts=True, ends=True):
    """Draws part of a stroke, hair by hair, so the bristles show."""
    d = np.gradient(path, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-4); side = np.stack([-d[:, 1], d[:, 0]], 1); w = max(1, int(round(r * 2.5 / hairs)))
    for h in range(hairs):
        o = ((h + 0.5) / hairs * 2 - 1) * r; c = col * (1 + rng_row[h] * 0.075); c = c * (1 - thin) + PAPER * thin; p = path + side * o; far = r * (0.75 * np.sqrt(1 - (o / r) ** 2) + 0.3 * rng_row[h])
        if starts:
            p[0] -= d[0] * far
        if ends:
            p[-1] += d[-1] * r * (0.75 * np.sqrt(1 - (o / r) ** 2) + 0.3 * rng_row[-1 - h])
        pts = (p * 8).astype(np.int32)
        cv2.polylines(cv, [pts], False, [float(v) for v in np.clip(c, 0, 255)], w, cv2.LINE_AA, 3)


def pencil(im):
    """Outlines worth drawing, long ones first, each a run of points."""
    grey = cv2.bilateralFilter(im.astype(np.uint8), 11, 60, 9).astype(np.float32).mean(2); found = []
    for soft, lo, hi, least in ((7, 5, 11, 130), (2.2, 14, 34, 70), (1.6, 40, 90, 30)):  # the lie of the land, then the shapes, then what is in them
        e = cv2.Canny(smooth(grey, soft).astype(np.uint8), lo, hi); cs, _ = cv2.findContours(e, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); found += [c[:len(c) // 2 + 1, 0].astype(np.float32) for c in cs if len(c) > least * 2]
    return [np.stack([cv2.GaussianBlur(c[:, k:k + 1], (1, 9), 0)[:, 0] for k in (0, 1)], 1) for c in found]


def main(src, out, last):
    im = cv2.resize(cv2.imread(src), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32); im = np.clip((im - 128) * 1.06 + 131, 0, 255); rng = np.random.default_rng(5); frames = int(END * FPS); jobs = [[] for _ in range(frames)]
    l, t, r1, b = last; in_last = lambda p: l < p[0] < r1 and t < p[1] < b  # noqa: E731
    was = np.tile(PAPER, (H, W, 1)).astype(np.float32); sheet = was.copy()
    for n, (r, t0, t1, step, longest, hairs, takes, thin) in enumerate(BRUSHES):
        made = strokes(im, r, step, longest, rng, was); order = rng.permutation(len(made)); reach = []
        for k in order:
            path, col = made[k]; x, y = path[0]; far = (y / H * 0.72 + abs(x / W - 0.55) * 0.35) if n < 3 else rng.random(); at = t0 + (t1 - t0) * np.clip(far * 0.8 + rng.random() * 0.25, 0, 1)
            if n > 2 and in_last(path[0]):
                at = LAST[0] + (LAST[1] - LAST[0]) * ((n - 3) * 0.28 + rng.random() * 0.36)
            reach.append((at, path, col, rng.standard_normal(hairs)))
        reach.sort(key=lambda q: q[0])
        for at, path, col, row in reach:
            dab(was, path, col, r, hairs, row, thin); f0 = int(at * FPS); m = len(path) - 1
            for k in range(takes):
                a, z = int(m * k / takes), int(np.ceil(m * (k + 1) / takes))
                if z > a and f0 + k < frames:
                    jobs[f0 + k].append((n, path[a:z + 1], col, r, hairs, row, thin, a == 0, z == m))
        was = smooth(was, 0.6); print('brush', r, len(made), flush=True)
    lines = pencil(im); lines.sort(key=lambda c: c[:, 1].mean() * 0.6 + abs(c[:, 0].mean() - 900) * 0.3 - len(c) * 0.4); marks = [[] for _ in range(frames)]; print('pencil lines', len(lines))
    for k, c in enumerate(lines):
        f0 = (SKETCH[0] + (SKETCH[1] - SKETCH[0]) * k / len(lines)) * FPS; takes = max(2, min(14, len(c) // 30))
        for q in range(takes):
            a, z = len(c) * q // takes, len(c) * (q + 1) // takes + 1; marks[min(frames - 1, int(f0 + q))].append(c[a:z])
    fine = (rng.random((H, W)) - 0.5).astype(np.float32); grain = (smooth(fine, 0.8) * 1.7 + smooth(fine, 2.5) * 2.5)[..., None]; drawn = np.zeros((H, W), np.float32)
    os.makedirs(f'{out}/frames', exist_ok=True); shots = {}
    for f in range(frames):
        for c in marks[f]:
            for shift in (0, 1.3):  # the pencil goes over a line twice
                cv2.polylines(drawn, [((c + shift) * 8).astype(np.int32)], False, 0.42 + 0.3 * float(rng.random()), 1, cv2.LINE_AA, 3)
        for n, *stroke in sorted(jobs[f], key=lambda q: q[0]):
            dab(sheet, *stroke)
        fade = float(np.clip((4.6 - f / FPS) / 2.2, 0, 1)); a = (drawn * fade)[..., None]; pic = (sheet * (1 - a) + INK * a) * (1 + grain * 0.12); pic = np.clip(pic, 0, 255).astype(np.uint8); cv2.imwrite(f'{out}/frames/{f:04d}.jpg', pic, [cv2.IMWRITE_JPEG_QUALITY, 95])
        if f % 30 == 0 or f == frames - 1:
            shots[f] = cv2.resize(pic, (800, 450), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{out}/load.webp', pic, [cv2.IMWRITE_WEBP_QUALITY, 74]); keys = sorted(shots); row = [np.hstack([shots[q] for q in keys[i:i + 2]]) for i in range(0, len(keys) - len(keys) % 2, 2)]
    if os.environ.get('SHEET'):
        cv2.imwrite(os.environ['SHEET'], np.vstack(row))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], tuple(map(int, sys.argv[3].split(','))) if len(sys.argv) > 3 else (0, 0, 0, 0))
