"""Turns pictures taken in the game into the painted backgrounds of its screens, and makes the brushed edges they share.
Usage: python tools/ui/paint.py OUT name=picture.png[@left,top,share] ...   (left, top and share crop it, from 0 to 1; needs numpy and opencv-python)"""
import sys
import cv2
import numpy as np

W, H = 1600, 900


def dabs(im, r):
    """Kuwahara: each point takes the calmest of the eight patches round it, which leaves flat dabs with firm edges."""
    f = im.astype(np.float32); grey = f.mean(2); k = 2 * r + 1; mean = cv2.blur(f, (k, k)); g = cv2.blur(grey, (k, k)); var = cv2.blur(grey * grey, (k, k)) - g * g
    best = np.full(grey.shape, np.inf, np.float32); out = f.copy(); yy, xx = np.mgrid[0:f.shape[0], 0:f.shape[1]].astype(np.float32)
    for a in np.arange(8) * np.pi / 4:
        x, y = xx + np.float32(np.cos(a) * r), yy + np.float32(np.sin(a) * r); v = cv2.remap(var, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); m = cv2.remap(mean, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); on = v < best; best[on] = v[on]; out[on] = m[on]
    return out


def cloud(rng, h, w, sx, sy):
    """Smooth noise from 0 to 1 whose grains are sx by sy."""
    n = cv2.resize(rng.random((int(h / sy) + 3, int(w / sx) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return np.clip(n, 0, 1)


def painting(src, dst, x=0, y=0, k=1):
    im = cv2.imread(src); h, w = im.shape[:2]; im = im[int(y * h):int((y + k) * h), int(x * w):int((x + k) * w)]; im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if k > .8 else cv2.INTER_CUBIC); rng = np.random.default_rng(3)
    # The brush never follows an edge exactly: shift the picture a little along slow noise before each layer.
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); im = cv2.remap(im, xx + (cloud(rng, H, W, 46, 46) - .5) * 13, yy + (cloud(rng, H, W, 46, 46) - .5) * 13, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    big, small = dabs(im, 9), dabs(im, 4); edge = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(im, (0, 0), 2).astype(np.float32).mean(2), cv2.CV_32F)), (0, 0), 5); k = np.clip(edge * .9, 0, 1)[..., None]; out = big * (1 - k) + small * k
    out *= (1 + (cloud(rng, H, W, 150, 7) - .5) * .09 + (cloud(rng, H, W, 3, 3) - .5) * .05)[..., None]; cv2.imwrite(dst, np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])


def alpha(dst, a):
    a = (np.clip(a, 0, 1) * 255).astype(np.uint8); cv2.imwrite(dst, np.dstack([np.full_like(a, 255)] * 3 + [a]), [cv2.IMWRITE_WEBP_QUALITY, 82])


def edges(out):
    """A sheet with a dry-brushed rim; and one wide stroke for buttons."""
    rng = np.random.default_rng(8); n = 600; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); d = np.minimum(np.minimum(xx, n - 1 - xx), np.minimum(yy, n - 1 - yy)); side = 1 / (1 + np.exp((np.minimum(yy, n - 1 - yy) - np.minimum(xx, n - 1 - xx)) / 14))
    ragged = (cloud(rng, n, n, 70, 5) * side + cloud(rng, n, n, 5, 70) * (1 - side)) * 15 + cloud(rng, n, n, 34, 34) * 9 + cloud(rng, n, n, 3, 3) * 4; alpha(f'{out}/edge.webp', (d - ragged) / 2.5 + .2)
    w, h = 420, 96; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); hair = cloud(rng, h, w, 300, 2.2); ends = cloud(rng, h, w, 9999, 9) * .7 + cloud(rng, h, w, 9999, 3) * .3; top = np.minimum(yy, h - 1 - yy) - 3 - cloud(rng, h, w, 60, 40) * 9; left = xx - 4 - ends * 26; right = w - 1 - xx - 4 - (cloud(rng, h, w, 9999, 11) * .7 + cloud(rng, h, w, 9999, 3) * .3) * 42
    alpha(f'{out}/stroke.webp', np.minimum(np.minimum(top / 2, left / 4), right / 5) * np.clip(1.55 - hair * np.clip((xx / w - .45) * 2.2, 0, 1) * 1.5, 0, 1))


if __name__ == '__main__':
    out = sys.argv[1]; edges(out)
    for a in sys.argv[2:]:
        name, src = a.split('=', 1); src, _, cut = src.partition('@'); painting(src, f'{out}/{name}.webp', *map(float, filter(None, cut.split(','))))
