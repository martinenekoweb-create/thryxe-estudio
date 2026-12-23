"""Takes the subject of a picture out of its paper, so the dots of the page show around it.

Three kinds of picture, three ways: `flat` for a subject on one plain grey, `planet` for the white
globe on white and `shaded` for the block rendered by Blender, which comes with its silhouette.
All of them take RGB and return RGBA.
"""

from collections.abc import Iterable

import cv2
import numpy as np

Pixels = np.ndarray

# The measures below are pixels of the clips, which are this wide.
CLIP = 1072
# The blue air around the globe, once the white paper is taken from it.
AIR = (0, 178, 226)


def flat(image: Pixels, tolerance: float = 9) -> Pixels:
    """The paper is what looks like the upper left corner and is joined to it."""
    scale = image.shape[1] / CLIP
    pixels = image.astype(np.float32)
    size = round(24 * scale)
    corner = np.median(pixels[:size, :size].reshape(-1, 3), axis=0)
    distance = cv2.GaussianBlur(np.abs(pixels - corner).max(axis=2), (0, 0), 0.8 * scale)
    _, labels = cv2.connectedComponents((distance < tolerance).astype(np.uint8), connectivity=4)
    subject = (labels != labels[size // 2, size // 2]).astype(np.float32)
    # A bite of the outline goes too: that is where compression leaves its halo.
    smooth = cv2.GaussianBlur(subject, (0, 0), 2.2 * scale)
    alpha = np.clip((smooth - 0.62) * 2.6 + 0.5, 0, 1)
    return np.dstack([image, (alpha * 255).round().astype(np.uint8)])


def limb(images: Iterable[Pixels]) -> Pixels:
    """Where the globe ends in each row: the jump from white marble to blue air.

    The edge stays in its place while the globe turns, so all the pictures count for one line.
    """
    points = []
    height, scale = 0, 1.0
    for image in images:
        height, width = image.shape[:2]
        scale = width / CLIP
        step = max(3, round(6 * scale))
        red, blue = (cv2.GaussianBlur(image[..., c].astype(np.float32), (0, 0), 1.5 * scale) for c in (0, 2))
        drop = red[:, : -2 * step] - red[:, 2 * step :]
        drop[(blue - red)[:, 2 * step :] < 14] = 0
        first = width // 3
        rows = np.arange(0, height, max(1, round(4 * scale)))
        columns = first + drop[rows, first:].argmax(axis=1)
        strong = drop[rows, columns] > 16
        points.append(np.stack([rows[strong] / height * 2 - 1, (columns[strong] + step) / scale], axis=1))
    y, x = np.concatenate(points).T

    def lines(at: Pixels) -> Pixels:
        return np.vander(at, 5)

    pick = np.random.default_rng(7)
    best, votes = np.zeros(5), 0
    for _ in range(600):
        some = pick.choice(len(y), 7, replace=False)
        guess = np.linalg.lstsq(lines(y[some]), x[some], rcond=None)[0]
        found = int((np.abs(lines(y) @ guess - x) < 7).sum())
        if found > votes:
            best, votes = guess, found
    for _ in range(4):
        close = np.abs(lines(y) @ best - x) < 7
        best = np.linalg.lstsq(lines(y[close]), x[close], rcond=None)[0]
    print(f"edge of the globe: {votes / len(y):.0%} of the rows agree")
    return lines(np.linspace(-1, 1, height)) @ best * scale


def planet(image: Pixels, edge: Pixels) -> Pixels:
    """Marble inside the edge. Outside, the blue air over white becomes blue air over nothing."""
    scale = image.shape[1] / CLIP
    pixels = image.astype(np.float32)
    columns = np.arange(image.shape[1], dtype=np.float32)[None]
    inside = np.clip((edge[:, None] - columns) / scale / 1.5 + 0.5, 0, 1).astype(np.float32)
    air = np.clip(1 - cv2.GaussianBlur(pixels[..., 0], (0, 0), 3 * scale) / 250, 0, 1) * 0.8
    alpha = inside + (1 - inside) * air
    colour = np.where(inside[..., None] > 0.02, pixels, np.array(AIR, np.float32))
    return np.dstack([colour, alpha * 255]).round().clip(0, 255).astype(np.uint8)


def shaded(image: Pixels, silhouette: Pixels) -> Pixels:
    """What is outside the silhouette is paper in shadow, that is, black with some transparency."""
    pixels = image.astype(np.float32)
    paper = float(np.median(pixels[:12, :12]))
    cover = silhouette.astype(np.float32) / 255
    outside = (cover < 0.01).astype(np.float32)
    light = pixels.min(axis=2) / paper
    # Under the edge there is no shadow to measure: it is taken from its surroundings.
    near = cv2.GaussianBlur(light * outside, (0, 0), 3)
    weight = cv2.GaussianBlur(outside, (0, 0), 3)
    light = np.where(outside > 0, light, np.where(weight > 0.01, near / np.maximum(weight, 0.01), 1))
    behind = (1 - cover) * np.clip(light, 0, 1)
    alpha = 1 - behind
    alpha[alpha < 1.5 / 255] = 0
    front = np.clip(pixels - behind[..., None] * paper, 0, 255)
    colour = np.where(cover[..., None] > 0.01, front / np.maximum(alpha, 0.02)[..., None], 0)
    return np.dstack([colour, alpha * 255]).round().clip(0, 255).astype(np.uint8)


def fade(cut: Pixels, sides: tuple[int, int, int, int]) -> Pixels:
    """Lets go of the shadow before the picture ends: pixels at the left, top, right and bottom."""
    left, top, right, bottom = sides

    def ramp(length: int, start: int, end: int) -> Pixels:
        at = np.arange(length, dtype=np.float32) + 0.5
        weight = np.ones(length, dtype=np.float32)
        if start:
            weight *= np.clip(at / start, 0, 1)
        if end:
            weight *= np.clip((length - at) / end, 0, 1)
        return weight * weight * (3 - 2 * weight)

    weight = np.outer(ramp(cut.shape[0], top, bottom), ramp(cut.shape[1], left, right))
    out = cut.copy()
    out[..., 3] = (cut[..., 3] * weight).round()
    return out
