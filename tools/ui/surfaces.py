"""Packs photographed surfaces (Poly Haven, CC0) into assets/surfaces.webp for src/client/gfx/surface.ts.

  python tools/ui/surfaces.py <folder with NAME.Diffuse.jpg and NAME.nor_gl.jpg>

The game keeps its own colours, so of each photograph only four grey planes are kept: how light a spot is beside
its surroundings, whether it is redder or greener than the rest, and the tilt of the surface to the right and up.
Every surface is a row of four squares, in the order of LAYERS.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

S = 512
# name, how much of its broad light and shade is taken out and how much of its broad bumps, so that repeats do not show from afar
LAYERS = [('coast_sand_01', 1, 1), ('forest_ground_04', 1, 0.6), ('forest_leaves_02', 0.8), ('brown_mud_leaves_01', 0.8), ('snow_02', 1, 0.7), ('rock_face_03', 0.6),
          ('mossy_rock', 0.6), ('pine_bark', 0.6), ('bark_brown_02', 0.8), ('palm_tree_bark', 0.8), ('jolcham_oak_bark_01', 0.8), ('cliff_side', 0.5)]

# Spots one knows again on every repeat (a stone, a stick, a hollow): x, y and size, and the plain spot that is laid over them.
HEAL = {'coast_sand_01': [(468, 72, 62, 230, 170), (42, 425, 55, 190, 250), (22, 70, 55, 340, 170), (290, 340, 26, 370, 260), (485, 498, 26, 330, 250)]}


def blur(a, wide):
    """Soft average that wraps round at the edges, like the surface itself."""
    f = np.fft.fftfreq(S) * S
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * wide / S) ** 2 * (f[:, None] ** 2 + f[None] ** 2))).real


def planes(folder, name, flat, even=0.0):
    def load(kind):
        im = Image.open(folder / f'{name}.{kind}.jpg').convert('RGB')
        return np.asarray(im.resize((S, S), Image.Resampling.LANCZOS), dtype=float) / 255
    wide = S / (24 if even else 9)
    c, n = load('Diffuse') ** 2.2, load('nor_gl')
    light = c @ [0.2126, 0.7152, 0.0722] + 1e-3
    light /= light.mean() * (1 - flat) + blur(light, wide) * flat
    red = np.log((c[..., 0] + 2e-3) / (c[..., 1] + 2e-3))
    red -= red.mean() * (1 - flat) + blur(red, wide) * flat
    tilt = [n[..., i] - n[..., i].mean() - (blur(n[..., i], S / 48) - n[..., i].mean()) * even + 0.5 for i in (0, 1)]
    # A single mound or stone that stands out would be seen again and again: it is pressed down to what is usual here.
    here = np.sqrt(blur(sum((t - 0.5) ** 2 for t in tilt), S / 40).clip(1e-6))
    press = 1 - even + even * np.minimum(1, np.median(here) / here)
    tilt = [(t - 0.5) * press + 0.5 for t in tilt]
    out = [np.clip(q, 0, 1) for q in (light / 2.5, red * 0.5 + 0.5, *tilt)]
    y, x = np.mgrid[:S, :S]
    for a, b, r, u, v in HEAL.get(name, []):
        far = np.hypot((x - a + S / 2) % S - S / 2, (y - b + S / 2) % S - S / 2) / r
        k = np.clip((1 - far) * 3, 0, 1)
        out = [q * (1 - k) + np.roll(q, (b - v, a - u), (0, 1)) * k for q in out]
    return np.hstack(out)


if __name__ == '__main__':
    out = np.vstack([planes(Path(sys.argv[1]), *l) for l in LAYERS])
    to = Path(__file__).parents[2] / 'assets/surfaces.webp'
    Image.fromarray((out * 255).round().astype('uint8')).convert('RGB').save(to, quality=82, method=6)
    print(to, out.shape, round(to.stat().st_size / 1e6, 2), 'MB')
