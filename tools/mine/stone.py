"""Bake sixteen weathered basalt surfaces and the impact mask. numpy, scipy, Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom

out = Path(__file__).resolve().parents[2] / "mine/art"
out.mkdir(exist_ok=True)
rng = np.random.default_rng(131)
n = 256
y, x = np.mgrid[:n, :n]


def noise(size):
    return zoom(rng.normal(size=(size, size)), n / size, order=2)


def crack(draw, start, end, width, depth=2):
    v = end - start
    if np.linalg.norm(v) < 5:
        draw.line([tuple(start), tuple(end)], int(min(255, width * 225)), max(1, round(width)))
        return
    mid = start + v * 0.5 + np.array([-v[1], v[0]]) * rng.normal(0, 0.116)
    crack(draw, start, mid, width, depth)
    crack(draw, mid, end, width * 0.92, depth)
    if depth and np.linalg.norm(v) > 22 and rng.random() < 0.43:
        crack(draw, mid, mid + np.roll(v, 1) * rng.uniform(-0.6, 0.6), width * 0.61, depth - 1)


def tile(i):
    # The hairline fissures displace both the pigment and the tangent normal.
    broad = noise(4) * 0.65 + noise(9) * 0.35 + noise(21) * 0.18
    grain = noise(64) * 0.48 + noise(128) * 0.33 + noise(256) * 0.36
    ridge = np.abs(broad + grain * 0.055)
    fleck = np.maximum(0, grain - 1.0)
    veins = np.exp(-ridge * 23)
    mask = Image.new("L", (n, n))
    for j in range(i % 4 + 1):
        origin = np.array([rng.uniform(0, n), rng.choice([0, n])])
        end = np.array([rng.uniform(0, n), rng.uniform(50, 211)])
        crack(ImageDraw.Draw(mask), origin, end, rng.uniform(1.35, 3.6))
    fissure = gaussian_filter(np.array(mask, float) / 255, 0.52)
    edge = np.minimum.reduce([x, y, n-x, n-y]) + noise(33) * 2.0 + grain * 2
    chips = np.clip(1 - edge / 16, 0, 1)
    pit = np.clip(-grain - 0.88, 0, 1)
    height = (broad * 3 + grain * 0.36 + noise(33) * 0.5 - pit * 1.7
              - fissure * 4 - gaussian_filter(fissure, 3) * 3 - chips * 6)
    dy, dx = np.gradient(gaussian_filter(height, 0.85))
    normal = np.stack([-dx, dy, np.ones_like(dx)], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    pigment = (0.56 + broad * 0.067 + grain * 0.074 + fleck * 0.25 + veins * 0.14
               - pit * 0.22 + chips * 0.25 - fissure * 0.59 - gaussian_filter(fissure, 2) * 0.29)
    return np.stack([pigment, normal[:, :, 0]*0.5+0.5, normal[:, :, 1]*0.5+0.5], -1)


def save(name, data):
    Image.fromarray(np.uint8(np.clip(data * 255, 0, 255))).save(out / name)


save("basalt.png", np.vstack([np.hstack([tile(i*4+j) for j in range(4)]) for i in range(4)]))
mask = Image.new("L", (n, n))
for angle in np.arange(0, 6.27, 0.83):
    crack(ImageDraw.Draw(mask), np.array([128, 128]), 128 + np.array([np.cos(angle), np.sin(angle)]) * 183, 5, 3)
save("impact.png", gaussian_filter(np.array(mask, float) / 255, 0.55))
r = np.hypot(x - 128, y - 128) / 127
save("halo.png", np.maximum(1 - r, 0) ** 3)
save("dust.png", np.clip(1-r, 0, 1) ** 1.5 * (0.75 + 0.24*noise(9) + 0.12*noise(22)))
