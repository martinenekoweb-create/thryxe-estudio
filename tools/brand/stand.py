"""The stand where the games are shown: the picture of the studio without the logos that were painted on the wall,
with a larger screen, and with the dots of the wall drawn again so that they stay sharp. The logos and the film go on
top of it, in the page. There are two plates, one for wide windows and another for phones, and `places.json` says
where the screen, the logos and the words are in each one, as fractions of the plate.

    uv run --no-project --with numpy --with scipy --with opencv-python-headless --with pillow python tools/brand/stand.py
"""

import json
from pathlib import Path

import cv2
import numpy as np
from numpy.typing import NDArray
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).parent
OUT = HERE.parent.parent / "src" / "assets" / "stand"

# Everything is measured in dots of the original picture, 1920 x 1280
SHARP = 2
LEFT, TOP, RIGHT, BOTTOM = 370, 366, 1405, 905
PAINTED = [
    (626, 490, 976, 594),
    (602, 598, 828, 744),
    (862, 550, 1080, 742),
    (1174, 670, 1405, 838),
    (1182, 820, 1206, 905),
]
FURNITURE = [(1048, 788, 1190, 905), (1234, 860, 1405, 905), (1364, 828, 1405, 905)]
BEZEL = 7
Floats = NDArray[np.float64]
Box = tuple[int, int, int, int]


def smooth(low: float, high: float, value: Floats) -> Floats:
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def spread(values: Floats, weight: Floats) -> Floats:
    """A soft version of the values, also where there is nothing to look at: from what is nearest."""
    result, sure = np.zeros_like(values), np.zeros_like(values)
    for sigma in (9, 22, 55, 140):
        known = ndimage.gaussian_filter(weight, sigma)
        here = ndimage.gaussian_filter(values * weight, sigma) / np.maximum(known, 1e-6)
        share = (1 - sure) * smooth(0.12, 0.5, known) if sigma < 140 else 1 - sure
        result += here * share
        sure += share
    return result


def dots(density: Floats, seed: int) -> Floats:
    """Draws the pattern of the studio with that much ink, four times as fine as the picture, and gives the ink back
    at SHARP: rows of dots where there is little of it, and a maze where there is a lot."""
    fine = SHARP * 2
    luck = np.random.default_rng(seed)
    high, wide = density.shape
    ink = cv2.resize(density, (wide * fine, high * fine), interpolation=cv2.INTER_CUBIC)
    y, x = np.mgrid[0 : high * fine, 0 : wide * fine] / fine
    one, two = 0.108 * x + 0.1071 * y, 0.108 * x - 0.1071 * y
    rows = np.cos(2 * np.pi * one) + np.cos(2 * np.pi * two)
    noise = luck.standard_normal(ink.shape)
    maze = ndimage.gaussian_filter(noise, 0.62 * fine) - ndimage.gaussian_filter(noise, 1.12 * fine)
    maze /= maze.std()
    mixed = smooth(0.10, 0.36, ink)
    field = rows * (1 - mixed) + maze * mixed
    # A dot has a smallest size: with less ink than that there are fewer dots, not smaller ones, and clean paper in the end
    least = 0.055
    ink = np.where(ink < least, least * smooth(0.018, least, ink), ink)
    table = luck.random((512, 512))
    chance = table[np.rint(one).astype(int) % 512, np.rint(two).astype(int) % 512]
    ink = np.where(
        ink < least, np.where(chance < ink / least, least, 0), ink * (0.86 + 0.28 * chance * (1 - mixed) + 0.14 * mixed)
    )
    # How high the field has to be for that much of it to be ink
    steps = np.linspace(0, 1, 41)
    limits = np.empty_like(steps)
    for i, step in enumerate(steps):
        near = field[np.abs(mixed - smooth(0.10, 0.36, np.array(step))) < 0.06]
        limits[i] = np.quantile(near, 1 - step) if near.size > 5000 else np.nan
    known = np.isfinite(limits)
    limits = np.interp(steps, steps[known], limits[known])
    black = np.where(ink > 0, field > np.interp(ink, steps, limits), False).astype(np.float64)
    return cv2.resize(black, (wide * SHARP, high * SHARP), interpolation=cv2.INTER_AREA)


def largest(mask: NDArray[np.bool_], least: int) -> NDArray[np.bool_]:
    """Only what is large: the dots of the wall go, the furniture stays."""
    names, _ = ndimage.label(mask, structure=np.ones((3, 3)))
    sizes = np.bincount(names.ravel())
    sizes[0] = 0
    return np.isin(names, np.flatnonzero(sizes >= least))


def shade(plate: Floats, box: Box, down: float, blur: float, strength: float, inside: Box) -> None:
    x0, y0, x1, y1 = (v * SHARP for v in box)
    shadow = np.zeros(plate.shape[:2])
    shadow[y0:y1, x0:x1] = 1
    shadow = ndimage.shift(ndimage.gaussian_filter(shadow, blur * SHARP), (down * SHARP, 0), order=1)
    left, top, right, bottom = (v * SHARP for v in inside)
    plate[top:bottom, left:right] *= 1 - strength * shadow[top:bottom, left:right, None]


def screen(plate: Floats, box: Box, wall: Box) -> None:
    """A large flat screen on the wall. It is seen from the front, so there is only a frame and its shadow."""
    shade(plate, box, 16, 15, 0.42, wall)
    shade(plate, box, 4, 3.5, 0.40, wall)
    x0, y0, x1, y1 = (v * SHARP for v in box)
    plate[y0:y1, x0:x1] = np.linspace(44, 17, y1 - y0)[:, None, None]
    plate[y0 : y0 + SHARP, x0:x1] = 118
    plate[y0:y1, x0 : x0 + 1] = 74
    plate[y0:y1, x1 - 1 : x1] = 74
    rim = BEZEL * SHARP
    plate[y0 + rim - 2 : y1 - rim + 2, x0 + rim - 2 : x1 - rim + 2] = 4


def share(box: tuple[float, float, float, float], width: float, height: float) -> list[float]:
    """Left, top, width and height, as fractions of the plate."""
    x0, y0, x1, y1 = box
    return [round(v, 5) for v in (x0 / width, y0 / height, (x1 - x0) / width, (y1 - y0) / height)]


def save(plate: Floats, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    picture = Image.fromarray(np.clip(plate, 0, 255).round().astype(np.uint8))
    picture.save(OUT / f"{name}.webp", quality=88, method=6)
    print(name, picture.size, f"{(OUT / f'{name}.webp').stat().st_size / 1024:.0f} KB")


def main() -> None:
    small = np.asarray(Image.open(HERE / "stand" / "original.webp").convert("RGB")).astype(np.float64)
    grey = small @ [0.299, 0.587, 0.114]

    # The leg of the old screen stood on the floor: the floor beside it takes its place
    for y in range(BOTTOM - 2, 934):
        a, b = small[y, 1178], small[y, 1207]
        t = np.linspace(0, 1, 28)[:, None]
        small[y, 1179:1207] = a * (1 - t) + b * t + (small[y, 1207:1235] - small[y, 1207:1235].mean(0)) * 0.6

    # The old screen could also be seen through the glass: what is beside it goes on up to the edge
    beside = ndimage.gaussian_filter1d(grey[655:830, 1462:1496].mean(1), 5)
    hole = np.zeros((175, 60))
    hole[14:158, 0:46] = 1
    soft = ndimage.gaussian_filter(hole, (4, 5))
    soft[:, :8] = soft[:, 8:9]
    grain = np.random.default_rng(3).normal(0, 2.2, hole.shape)
    small[655:830, 1406:1466] = (
        small[655:830, 1406:1466] * (1 - soft[:, :, None]) + ((beside[:, None] + grain) * soft)[:, :, None]
    )

    small[655:830, 1404:1408] = small[655:830, 1404:1408].mean(2, keepdims=True)

    # How much ink each part of the wall has, and how bright its paper is
    wall = grey[TOP:BOTTOM, LEFT:RIGHT]
    seen = np.ones_like(wall)
    for x0, y0, x1, y1 in PAINTED + FURNITURE:
        seen[y0 - TOP : y1 - TOP, x0 - LEFT : x1 - LEFT] = 0
    ink = spread(np.clip((234 - wall) / 226, 0, 1), seen)
    guess = ndimage.gaussian_filter(1 - ndimage.minimum_filter(seen, 25), 12)
    ink = ink * (1 - guess) + ndimage.gaussian_filter(ink, 26) * guess
    paper = spread(wall, seen * (ink < 0.01) * (wall > 200)) * (1 + 0.05 * smooth(0.04, 0.3, ink))

    # The furniture in front of the wall is the one of the picture
    kept = np.zeros(grey.shape, dtype=bool)
    x0, y0, x1, y1 = 1048, 788, 1183, 956
    kept[y0:y1, x0:x1] |= largest(grey[y0:y1, x0:x1] < 150, 90)
    x0, y0, x1, y1 = 1364, 829, 1405, 872
    kept[y0:y1, x0:x1] |= largest(grey[y0:y1, x0:x1] < 130, 60)
    x0, y0, x1, y1 = 1238, 862, 1405, 960
    kept[y0:y1, x0:x1] |= ndimage.binary_fill_holes(
        largest(ndimage.binary_closing(grey[y0:y1, x0:x1] < 222, iterations=2), 900)
    )
    kept[:TOP] = kept[:, :LEFT] = False
    front = ndimage.gaussian_filter(
        cv2.resize(
            ndimage.binary_dilation(kept).astype(np.float64), None, fx=SHARP, fy=SHARP, interpolation=cv2.INTER_CUBIC
        ),
        0.8,
    )
    front = np.clip(front, 0, 1)[:, :, None]

    large = cv2.resize(small, None, fx=SHARP, fy=SHARP, interpolation=cv2.INTER_LANCZOS4)
    large = np.clip(large + 0.5 * (large - cv2.GaussianBlur(large, (0, 0), 1.6)), 0, 255)
    tint = small[420:440, 400:560].reshape(-1, 3).mean(0) / grey[420:440, 400:560].mean()

    def painted(ink: Floats, paper: Floats, seed: int) -> Floats:
        high, wide = ink.shape
        lit = cv2.resize(paper, (wide * SHARP, high * SHARP), interpolation=cv2.INTER_CUBIC)
        return (lit * (1 - 0.965 * dots(ink, seed)))[:, :, None] * tint

    # ---- Wide: the picture as it is, a little closer
    plate = large.copy()
    plate[TOP * SHARP : BOTTOM * SHARP, LEFT * SHARP : RIGHT * SHARP] = painted(ink, paper, 7)
    box: Box = (702, 400, 1392, 794)
    screen(plate, box, (LEFT, TOP, RIGHT, BOTTOM))
    plate = plate * (1 - front) + large * front
    x0, y0, x1, y1 = 262, 110, 1662, 1276
    save(plate[y0 * SHARP : y1 * SHARP, x0 * SHARP : x1 * SHARP], "wide")
    wide, high = x1 - x0, y1 - y0
    places = {
        "wide": {
            "size": [wide, high],
            "screen": share(
                (box[0] + BEZEL - x0, box[1] + BEZEL - y0, box[2] - BEZEL - x0, box[3] - BEZEL - y0), wide, high
            ),
            "wall": share((LEFT - x0, TOP - y0, RIGHT - x0, BOTTOM - y0), wide, high),
            "logos": [share((400 - x0, y - y0, 676 - x0, y + 146 - y0), wide, high) for y in (400, 562, 724)],
            "words": share((box[0] - x0, 970 - y0, box[2] - x0, 1050 - y0), wide, high),
            "controls": share((box[0] - x0, 1057 - y0, box[2] - x0, 1111 - y0), wide, high),
            "glow": share((box[0] - 110 - x0, BOTTOM - y0, RIGHT + 90 - x0, 1052 - y0), wide, high),
        }
    }

    # ---- Tall, for phones: the same stand with a higher wall, the screen above and the logos below it
    wide, sky, tall = 780, 216, 820
    x0 = 622
    stretch = lambda field: cv2.resize(
        field[:, x0 - LEFT : x0 - LEFT + wide], (wide, tall), interpolation=cv2.INTER_CUBIC
    )
    part = slice(x0 * SHARP, (x0 + wide) * SHARP)
    above, below = large[(TOP - sky) * SHARP : TOP * SHARP, part], large[BOTTOM * SHARP :, part]
    plate = np.concatenate([above, painted(stretch(ink), stretch(paper), 8), below])
    box = (24, sky + 40, wide - 24, sky + 40 + round((wide - 48 - BEZEL * 2) * 9 / 16) + BEZEL * 2)
    screen(plate, box, (0, sky, wide, sky + tall))
    move = (sky + tall - BOTTOM) * SHARP
    base = (TOP + 380) * SHARP
    veil, thing = front[base:, part], large[base:, part]
    plate[base + move : base + move + len(veil)] = (
        plate[base + move : base + move + len(veil)] * (1 - veil) + thing * veil
    )
    high = plate.shape[0] // SHARP
    save(cv2.resize(plate, (wide * 3 // 2, high * 3 // 2), interpolation=cv2.INTER_AREA), "tall")
    places["tall"] = {
        "size": [wide, high],
        "screen": share((box[0] + BEZEL, box[1] + BEZEL, box[2] - BEZEL, box[3] - BEZEL), wide, high),
        "wall": share((0, sky, wide, sky + tall), wide, high),
        "logos": [share((x, box[3] + 26, x + 236, box[3] + 26 + 196), wide, high) for x in (18, 272, 526)],
        "words": share((32, sky + tall + 58, wide - 32, sky + tall + 206), wide, high),
        "glow": share((-120, sky + tall, wide + 120, sky + tall + 170), wide, high),
    }
    (OUT / "places.json").write_text(json.dumps(places, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
