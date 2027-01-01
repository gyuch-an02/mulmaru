"""Burns a wood fire in a box of air and keeps the pictures of it, which pack.py lays on one sheet.

The way games make fire (EmberGen, Houdini): a fluid is simulated once, its glow is photographed from the
front, and the game plays the frames on cards that turn to the eye. This is such a simulation in 3D.

    python burn.py OUT.npz [cells across, 96]      needs numpy, scipy, numba
"""
import sys, time
import numpy as np, scipy.fft as sf
from numba import njit, prange, set_num_threads

OUT, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 96
WIDE, TALL, FPS, SUB = 1.1, 1.9, 24, 4       # metres, pictures a second, steps between two pictures
WARM, FRAMES, FADE = 1.6, 64, 16             # seconds before the first picture, pictures in the loop, pictures that overlap where it closes
RISE, BURN, COOL, CURL = 8.5, 1.0, 2.6, 2.5   # lift of hot gas (m/s2), how fast fuel is used up (1/s), how fast the plume cools, strength of small whirls
DX, NY = WIDE / N, int(round(TALL / WIDE * N / 8)) * 8
DT = 1 / FPS / SUB
f32 = np.float32

@njit(parallel=True, fastmath=True)
def trace(a, u, v, w, k, out):
    """What was here a moment ago, `k` cells per unit of speed away."""
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for l in range(Z):
                x = i - u[i, j, l] * k; y = j - v[i, j, l] * k; z = l - w[i, j, l] * k
                y = min(max(y, 0.0), Y - 1.001)
                i0 = int(np.floor(x)); j0 = int(y); l0 = int(np.floor(z)); fx = x - i0; fy = y - j0; fz = z - l0
                i1 = (i0 + 1) % X; i0 %= X; l1 = (l0 + 1) % Z; l0 %= Z; j1 = j0 + 1
                out[i, j, l] = ((a[i0, j0, l0] * (1 - fx) + a[i1, j0, l0] * fx) * (1 - fy) + (a[i0, j1, l0] * (1 - fx) + a[i1, j1, l0] * fx) * fy) * (1 - fz) + ((a[i0, j0, l1] * (1 - fx) + a[i1, j0, l1] * fx) * (1 - fy) + (a[i0, j1, l1] * (1 - fx) + a[i1, j1, l1] * fx) * fy) * fz

@njit(parallel=True, fastmath=True)
def sharpen(a, fwd, back, out):
    """MacCormack: takes back half of what the two traces lost, within what lies around."""
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for l in range(Z):
                c = fwd[i, j, l]; lo = hi = c
                for q in (fwd[i - 1, j, l], fwd[(i + 1) % X, j, l], fwd[i, max(j - 1, 0), l], fwd[i, min(j + 1, Y - 1), l], fwd[i, j, l - 1], fwd[i, j, (l + 1) % Z]):
                    lo = min(lo, q); hi = max(hi, q)
                m = 0.15 * (hi - lo); out[i, j, l] = min(max(c + 0.5 * (a[i, j, l] - back[i, j, l]), lo - m), hi + m)

def carry(a, u, v, w):
    k = DT / DX; f = np.empty_like(a); b = np.empty_like(a); o = np.empty_like(a); trace(a, u, v, w, k, f); trace(f, u, v, w, -k, b); sharpen(a, f, b, o); return o

def dif(a, ax): return (np.roll(a, -1, ax) - np.roll(a, 1, ax)) * f32(0.5 / DX)
kx, ky, kz = [2 * np.pi * np.fft.fftfreq(n) for n in (N, NY)] + [2 * np.pi * np.fft.rfftfreq(N)]
LAP = ((2 * np.cos(kx) - 2)[:, None, None] + (2 * np.cos(ky) - 2)[None, :, None] + (2 * np.cos(kz) - 2)[None, None, :]).astype(f32); LAP[0, 0, 0] = 1

def still(u, v, w, swell):
    """Takes out what would squeeze the air, apart from the swelling of what burns."""
    d = (np.roll(u, -1, 0) - u) + (np.roll(v, -1, 1) - v) + (np.roll(w, -1, 2) - w) - swell * f32(DX)
    p = sf.rfftn(d, workers=4) / LAP; p[0, 0, 0] = 0; p = sf.irfftn(p, s=d.shape, workers=4).astype(f32)
    u -= p - np.roll(p, 1, 0); v -= p - np.roll(p, 1, 1); w -= p - np.roll(p, 1, 2)

rng = np.random.default_rng(7)
x, y, z = np.meshgrid((np.arange(N) + .5) * DX - WIDE / 2, (np.arange(NY) + .5) * DX, (np.arange(N) + .5) * DX - WIDE / 2, indexing='ij', sparse=True)
far = np.sqrt(x * x + z * z)
# The wood gives off gas in patches that come and go: round the leaning logs and between the coals.
spots = [(0.25 * np.sqrt((i + .5) / 11) * np.cos(i * 2.4), 0.25 * np.sqrt((i + .5) / 11) * np.sin(i * 2.4), 0.06 + 0.04 * rng.random(), rng.random() * 6.28, 2.2 + 4 * rng.random(), 0.06 + 0.16 * rng.random()) for i in range(11)]
side = np.clip((WIDE / 2 - np.maximum(abs(x), abs(z))) / 0.12, 0, 1); calm = (np.minimum(side, np.clip((TALL - y) / 0.2, 0, 1)) * np.clip((y + .01) / 0.05, 0, 1)).astype(f32)
S = (N, NY, N); u, v, w, gas, hot = [np.zeros(S, f32) for _ in range(5)]

def step(t):
    global u, v, w, gas, hot
    c = [(u + np.roll(u, -1, 0)) * f32(.5), (v + np.roll(v, -1, 1)) * f32(.5), (w + np.roll(w, -1, 2)) * f32(.5)]
    gas, hot, u, v, w = carry(gas, *c), carry(hot, *c), carry(u, *c), carry(v, *c), carry(w, *c)
    src = np.zeros(S, f32)
    for a, b, r, ph, om, top in spots:
        on = max(0., .62 + .38 * np.sin(om * t + ph) + .25 * np.sin(om * 2.3 * t + ph * 3)); q = np.exp(-((x - a * (1 - y)) ** 2 + (z - b * (1 - y)) ** 2) / r ** 2) * np.clip((top - y) / .03, 0, 1) * on; src = np.maximum(src, q.astype(f32))
    gas = np.maximum(gas - f32(BURN * DT), 0); gas += (src - gas) * np.clip(src * f32(14 * DT), 0, 1); np.clip(gas, 0, 1, gas)
    lit = np.clip(gas / .18, 0, 1); hot += (lit - hot) * np.clip(lit * f32(20 * DT), 0, 1); hot *= f32(np.exp(-COOL * DT)) + (1 - f32(np.exp(-COOL * DT))) * lit; np.clip(hot, 0, 1, hot)
    v += f32(RISE * DT) * hot
    ox, oy, oz = dif(w, 1) - dif(v, 2), dif(u, 2) - dif(w, 0), dif(v, 0) - dif(u, 1); m = np.sqrt(ox * ox + oy * oy + oz * oz); gx, gy, gz = dif(m, 0), dif(m, 1), dif(m, 2); l = np.sqrt(gx * gx + gy * gy + gz * gz) + f32(1e-3); k = f32(CURL * DX * DT) * np.clip(hot * 2, 0, 1) / l
    u += k * (gy * oz - gz * oy); v += k * (gz * ox - gx * oz); w += k * (gx * oy - gy * ox)
    u *= calm; v *= calm; w *= calm; hot *= np.clip(calm + .5, 0, 1); still(u, v, w, src * f32(2.5))

def smooth(a, b, q): q = np.clip((q - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)

def photo():
    """From the front: how much glow lies along the eye's way, how hot it looks, and where it is going."""
    sheet = smooth(.02, .16, gas) * (1 - .78 * smooth(.3, .85, gas)); glow = sheet.sum(2) * DX; heat = (sheet * np.clip(.25 + 1.5 * np.minimum(gas, .5), 0, 1)).sum(2) * DX; s = glow + 1e-5
    return np.stack([glow, heat / s, (u * sheet).sum(2) * DX / s, (v * sheet).sum(2) * DX / s, hot.sum(2) * DX]).astype(f32)

T0, n, out = time.time(), 0, []
for _ in range(int(WARM / DT)): step(n * DT); n += 1
print('warm', round(time.time() - T0), 's, fastest', round(float(v.max()), 2), 'm/s', flush=True)
for f in range(FRAMES + FADE):
    for _ in range(SUB): step(n * DT); n += 1
    out.append(photo())
np.savez_compressed(OUT, a=np.stack(out).transpose(0, 1, 3, 2)[:, :, ::-1], fade=FADE, fps=FPS, wide=WIDE, tall=TALL); print('done', round(time.time() - T0), 's', 'fastest', round(float(v.max()), 2))
