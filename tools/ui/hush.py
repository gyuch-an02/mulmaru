"""Takes the steady noise out of a recording: python tools/ui/hush.py <folder> <name> <from> <to> ...
Between <from> and <to> (seconds) only noise is heard. Reads <name>.f32 (44.1 kHz, one channel, floats), writes <name>_hush.wav."""
import sys, wave
import numpy as np
from scipy.ndimage import uniform_filter
from scipy.signal import istft, stft

R, O = 44100, dict(nperseg=4096, noverlap=3072)
folder, rest = sys.argv[1], sys.argv[2:]
for name, a, z in zip(rest[::3], map(float, rest[1::3]), map(float, rest[2::3])):
    x = np.fromfile(f'{folder}/{name}.f32', '<f4')
    _, t, Z = stft(x, R, **O)
    m = np.abs(Z)
    noise = m[:, (t > a) & (t < z)].mean(1, keepdims=True)
    # ponytail: a little noise (0.06) is left in, or what remains of it twitters
    keep = uniform_filter(np.maximum(1 - (1.6 * noise / (m + 1e-9)) ** 2, 0.06), (3, 5))
    y = istft(Z * keep, R, **O)[1]
    with wave.open(f'{folder}/{name}_hush.wav', 'wb') as w:
        w.setparams((1, 2, R, 0, 'NONE', ''))
        w.writeframes((np.clip(y / np.abs(y).max() * 0.9, -1, 1) * 32767).astype('<i2').tobytes())
