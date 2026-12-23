# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy>=2", "opencv-python-headless>=4.10"]
# ///
"""The fabric of the brand poster without its lettering, for the opening screen.

Everything is measured in pixels of the poster, as in src/lib/poster.ts. Sources, in fabric/:

    poster.jpg   the original, 704 x 1024
    middle.jpg   the same fabric cleaned of letters, enlarged. Only its middle is good
    wide.jpg     1280 x 1024 units, with new fabric at both sides
    tall.jpg     900 x 1600 units, with new fabric all around

It also writes two small pictures of the box around the word: veil.webp, what the poster shows
through its letters, which are behind some veils; and depth.webp, how far each point is from the
edge of its letter, so the light can eat them evenly.

    uv run tools/brand/fabric.py
"""

import re
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).parent
SOURCES = HERE / "fabric"
OUT = HERE.parents[1] / "src/assets/brand"
GEOMETRY = (HERE.parents[1] / "src/lib/poster.ts").read_text(encoding="utf-8")

# Left, top, width and height of each picture, in units of its canvas, and its width in pixels.
CROPS = {
    "cloth-wide": ("wide", (0, 0, 1280, 1024), 2560),
    # Only what a normal desktop window shows, so it can be sharper with fewer bytes.
    "cloth-mid": ("wide", (114.5, 245.9, 1072, 592), 2880),
    "cloth-tall": ("tall", (0, 0, 900, 1600), 1440),
}
VEIL = (28, 410, 640, 172)
VEIL_SCALE = 2


def read(name: str) -> np.ndarray:
    path = SOURCES / f"{name}.jpg"
    picture = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if picture is None:
        raise ValueError(f"{path} is not a picture")
    return picture.astype(np.float32)


def write(name: str, picture: np.ndarray, quality: int) -> None:
    grey = np.clip(picture + 0.5, 0, 255).astype(np.uint8)
    _, data = cv2.imencode(".webp", grey, [cv2.IMWRITE_WEBP_QUALITY, quality])
    data.tofile(OUT / f"{name}.webp")
    print(name, grey.shape[::-1], f"{len(data) / 1024:.0f} KB")


def blur(picture: np.ndarray, sigma: float) -> np.ndarray:
    return cv2.GaussianBlur(picture, (0, 0), sigma, borderType=cv2.BORDER_REPLICATE)


def join_wide() -> np.ndarray:
    """Fine detail from middle.jpg where it is good; tones and sides from wide.jpg."""
    middle = read("middle")
    height, width = middle.shape
    wide = cv2.resize(read("wide"), (width, height), interpolation=cv2.INTER_LANCZOS4)
    unit = width / 1280
    inside = np.zeros((height, width), np.float32)
    inside[:, round(310 * unit) : round(970 * unit)] = 1
    weight = cv2.GaussianBlur(inside, (0, 0), 7 * unit)
    weight = np.clip((weight - 0.5) * 2, 0, 1)
    detail = middle - blur(middle, 6 * unit)
    return wide * (1 - weight) + (blur(wide, 6 * unit) + detail) * weight


def letters(scale: int) -> np.ndarray:
    """Mask of the word, from the path in poster.ts."""
    block = GEOMETRY.split("THRYXE_PATH = [")[1].split("]")[0]
    shapes: list[np.ndarray] = []
    at = np.zeros(2)
    control = np.zeros(2)
    points: list[np.ndarray] = []

    def curve(b: np.ndarray, c: np.ndarray, d: np.ndarray) -> None:
        t = np.linspace(0, 1, 24)[1:, None]
        points.extend((1 - t) ** 3 * at + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t**2 * c + t**3 * d)

    for kind, text in re.findall(r"([MLHVCSZ])([^MLHVCSZ']*)", block):
        numbers = np.array([float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", text)])
        if kind == "Z":
            shapes.append(np.array(points))
            points = []
        elif kind in "HV":
            for number in numbers:
                at = np.array([number, at[1]] if kind == "H" else [at[0], number])
                points.append(at)
        elif kind in "ML":
            for x, y in numbers.reshape(-1, 2):
                at = np.array([x, y])
                points.append(at)
        else:
            size = 6 if kind == "C" else 4
            for row in numbers.reshape(-1, size):
                pairs = row.reshape(-1, 2)
                first = pairs[0] if kind == "C" else 2 * at - control
                curve(first, pairs[-2], pairs[-1])
                control, at = pairs[-2], pairs[-1]
    left, top, width, height = VEIL
    mask = np.zeros((height * scale, width * scale), np.uint8)
    moved = [np.round((shape - (left, top)) * scale * 16).astype(np.int32) for shape in shapes]
    cv2.fillPoly(mask, moved, 255, shift=4)
    return mask


def veil() -> np.ndarray:
    left, top, width, height = VEIL
    poster = read("poster")[top : top + height, left : left + width]
    size = (width * VEIL_SCALE, height * VEIL_SCALE)
    picture = cv2.bilateralFilter(cv2.resize(poster, size, interpolation=cv2.INTER_CUBIC), 7, 9, 3)
    # The edge of each letter is a blend with the fabric: keep a little away from it.
    core = cv2.erode(letters(VEIL_SCALE), np.ones((5, 5), np.uint8)).astype(np.float32) / 255
    # Outside the letters it goes on, softer and softer, for when the veils move.
    filled = picture * core
    known = core.copy()
    for sigma in (1.5, 3, 6, 12, 24, 60):
        near = blur(core, sigma)
        fresh = np.clip(near * 6, 0, 1) * (1 - known)
        filled += blur(picture * core, sigma) / np.maximum(near, 1e-6) * fresh
        known += fresh
    return filled / np.maximum(known, 1e-6)


def depth() -> np.ndarray:
    """From 4 px outside the letters (black) to 14 px inside (white), in pixels of the poster."""
    scale = 4
    mask = letters(scale)
    inside = cv2.distanceTransform(mask, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    outside = cv2.distanceTransform(255 - mask, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    distance = cv2.resize((inside - outside) / scale, VEIL[2:], interpolation=cv2.INTER_AREA)
    return (np.clip(distance, -4, 14) + 4) / 18 * 255


def main() -> None:
    canvases = {"wide": (join_wide(), 1280), "tall": (read("tall"), 900)}
    for name, (source, (x, y, w, h), pixels) in CROPS.items():
        canvas, units = canvases[source]
        scale = canvas.shape[1] / units
        size = (pixels, round(pixels * h / w))
        # Exact to a fraction of a pixel: the letters have to fall on their own veils.
        grid = np.array([[w / size[0] * scale, 0, x * scale], [0, h / size[1] * scale, y * scale]], np.float32)
        if grid[0, 0] > 1:
            canvas = blur(canvas, 0.45 * float(grid[0, 0]))
        flags = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP
        write(
            name,
            cv2.warpAffine(canvas, grid, size, flags=flags, borderMode=cv2.BORDER_REPLICATE),
            90,
        )
    write("veil", veil(), 82)
    write("depth", depth(), 92)


if __name__ == "__main__":
    main()
