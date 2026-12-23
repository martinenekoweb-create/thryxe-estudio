# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy>=2", "opencv-python-headless>=4.10"]
# ///
"""Draws the slogan of the studio in the lettering of its reference: fat, round and out of focus.

Each letter is a few strokes with round ends. What it writes is not the letters but how much ink
there is at each point: src/scripts/slogan.ts turns it into dots of any size.

    uv run tools/brand/slogan.py                   both drawings
    uv run tools/brand/slogan.py preview.png       and how they look once printed
"""

import sys
from pathlib import Path
from typing import NamedTuple

import cv2
import numpy as np

HERE = Path(__file__).parent


class Drawing(NamedTuple):
    path: Path
    lines: tuple[str, ...]
    # Between letters, in heights of a capital letter.
    gap: float
    # Thickness of the strokes, compared with the reference.
    weight: float


DRAWINGS = (
    # The foot of the page.
    Drawing(HERE.parents[1] / "src/assets/brand/slogan.webp", ("ORIGINAL", "GAMES.", "BUILT TO", "COMPETE."), 0.06, 1),
    # The picture for sharing, see scripts/brand-assets.ts. White on black looks fatter, so this one is thinner.
    Drawing(HERE / "slogan/share.webp", ("ORIGINAL GAMES.", "BUILT TO COMPETE."), 0.11, 0.86),
)
# Everything below is measured in heights of a capital letter.
LEADING = 1.13
SPACE = 0.42
# Paper around the letters, so their halo is never cut.
MARGIN = 0.3
BLUR = 0.068
# Pixels of a capital letter: while drawing and in the result. src/lib/slogan.ts repeats the second.
FINE = 320
COARSE = 48

type Point = tuple[float, float]
type Stroke = tuple[float, list[Point]]


def arc(cx: float, cy: float, rx: float, ry: float, start: float, end: float, power: float = 2.5) -> list[Point]:
    """Part of a squarish ellipse. Degrees from the right, clockwise, because y goes down."""
    points = []
    for angle in np.radians(np.linspace(start, end, 60)):
        c, s = float(np.cos(angle)), float(np.sin(angle))
        points.append(
            (cx + rx * np.sign(c) * abs(c) ** (2 / power), cy + ry * np.sign(s) * abs(s) ** (2 / power))
        )
    return points


def curve(points: list[Point]) -> list[Point]:
    """A smooth line through all the points."""
    p = np.array([points[0], *points, points[-1]], dtype=float)
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, 16, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            out.append(
                tuple(
                    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
                )
            )
    return [*out, points[-1]]


# Width of each letter and its strokes: thickness and centre line.
GLYPHS: dict[str, tuple[float, list[Stroke]]] = {
    "A": (1.02, [(0.27, [(0.145, 0.865), *arc(0.51, 0.47, 0.335, 0.335, 180, 360, 2.2), (0.875, 0.865)]),
                 (0.2, [(0.2, 0.645), (0.82, 0.645)])]),
    "B": (0.95, [(0.29, [(0.155, 0.145), (0.155, 0.855)]),
                 (0.22, [(0.15, 0.115), *arc(0.55, 0.3, 0.255, 0.185, 270, 450), (0.15, 0.485)]),
                 (0.22, [(0.15, 0.485), *arc(0.57, 0.687, 0.27, 0.2, 270, 450), (0.15, 0.885)])]),
    "C": (0.96, [(0.28, arc(0.53, 0.5, 0.39, 0.36, 318, 42))]),
    "E": (0.86, [(0.3, [(0.155, 0.145), (0.155, 0.855)]),
                 (0.225, [(0.15, 0.115), (0.735, 0.115)]),
                 (0.215, [(0.15, 0.5), (0.68, 0.5)]),
                 (0.225, [(0.15, 0.885), (0.745, 0.885)])]),
    "G": (1.0, [(0.27, [*arc(0.51, 0.5, 0.37, 0.362, 318, 90), (0.6, 0.862), (0.86, 0.8), (0.865, 0.6)]),
                (0.21, [(0.61, 0.57), (0.89, 0.57)])]),
    "I": (0.33, [(0.31, [(0.165, 0.15), (0.165, 0.85)])]),
    "L": (0.8, [(0.31, [(0.16, 0.15), (0.16, 0.84)]), (0.25, [(0.16, 0.875), (0.675, 0.875)])]),
    "M": (1.32, [(0.28, [(0.145, 0.86), (0.145, 0.15)]), (0.28, [(1.175, 0.86), (1.175, 0.15)]),
                 (0.24, [(0.145, 0.14), (0.66, 0.7), (1.175, 0.14)])]),
    "N": (1.05, [(0.28, [(0.145, 0.86), (0.145, 0.15)]), (0.28, [(0.905, 0.86), (0.905, 0.15)]),
                 (0.25, [(0.145, 0.14), (0.905, 0.86)])]),
    "O": (1.04, [(0.28, arc(0.52, 0.5, 0.38, 0.36, 0, 360))]),
    "P": (0.95, [(0.31, [(0.155, 0.15), (0.155, 0.85)]),
                 (0.24, [(0.15, 0.125), *arc(0.55, 0.345, 0.275, 0.22, 270, 450), (0.15, 0.565)])]),
    "R": (0.98, [(0.31, [(0.155, 0.15), (0.155, 0.85)]),
                 (0.24, [(0.15, 0.125), *arc(0.55, 0.335, 0.275, 0.21, 270, 450), (0.15, 0.545)]),
                 (0.28, [(0.55, 0.6), (0.815, 0.86)])]),
    "S": (0.94, [(0.25, curve([(0.79, 0.27), (0.68, 0.155), (0.47, 0.125), (0.25, 0.165), (0.15, 0.3), (0.24, 0.43),
                               (0.47, 0.495), (0.7, 0.56), (0.79, 0.69), (0.69, 0.835), (0.46, 0.875), (0.25, 0.84),
                               (0.14, 0.72)]))]),
    "T": (0.92, [(0.31, [(0.46, 0.15), (0.46, 0.85)]), (0.245, [(0.13, 0.125), (0.79, 0.125)])]),
    "U": (1.0, [(0.29, [(0.145, 0.145), (0.145, 0.5), *arc(0.5, 0.5, 0.355, 0.355, 180, 0), (0.855, 0.5), (0.855, 0.145)])]),
    ".": (0.36, [(0.33, [(0.18, 0.835), (0.18, 0.836)])]),
}  # fmt: skip


def width_of(line: str, gap: float) -> float:
    return sum(SPACE if c == " " else GLYPHS[c][0] + gap for c in line) - gap


def tone(lines: tuple[str, ...], gap: float, weight: float) -> np.ndarray:
    wide = max(width_of(line, gap) for line in lines) + MARGIN * 2
    high = 1 + LEADING * (len(lines) - 1) + MARGIN * 2
    # Four bits of subpixel for the centre lines.
    sheet = np.zeros((round(high * FINE), round(wide * FINE)), np.uint8)
    for row, line in enumerate(lines):
        x, y = MARGIN, MARGIN + row * LEADING
        for letter in line:
            if letter == " ":
                x += SPACE
                continue
            width, strokes = GLYPHS[letter]
            for thickness, points in strokes:
                path = np.array([((px + x) * FINE * 16, (py + y) * FINE * 16) for px, py in points])
                thick = round(thickness * weight * FINE)
                cv2.polylines(sheet, [path.round().astype(np.int32)], False, 255, thick, cv2.LINE_AA, 4)
            x += width + gap
    ink = cv2.GaussianBlur(sheet.astype(np.float32) / 255, (0, 0), BLUR * FINE)
    size = (round(wide * COARSE), round(high * COARSE))
    return cv2.resize(ink, size, interpolation=cv2.INTER_AREA)


def printed(ink: np.ndarray, height: int, dots: float) -> np.ndarray:
    """The same dots as the site, to look at the letters without opening it."""
    over = 3
    scale = height * over / COARSE
    pitch = height * over / dots
    h, w = round(ink.shape[0] * scale), round(ink.shape[1] * scale)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    c, s = np.cos(np.radians(10)), np.sin(np.radians(10))
    u, v = (x * c + y * s) / pitch, (-x * s + y * c) / pitch
    far = np.full((h, w), 9, np.float32)
    for i in range(2):
        for j in range(2):
            cu, cv = np.floor(u - 0.5) + 0.5 + i, np.floor(v - 0.5) + 0.5 + j
            px, py = (cu * c - cv * s) * pitch / scale - 0.5, (cu * s + cv * c) * pitch / scale - 0.5
            t = cv2.remap(ink, px.astype(np.float32), py.astype(np.float32), cv2.INTER_LINEAR)
            far = np.minimum(far, np.hypot(u - cu, v - cv) - 0.72 * np.sqrt(t) * (t > 0.004))
    page = np.where(far < 0, 0, 239).astype(np.uint8)
    return cv2.resize(page, (w // over, h // over), interpolation=cv2.INTER_AREA)


def main() -> None:
    pages = []
    for path, lines, gap, weight in DRAWINGS:
        ink = tone(lines, gap, weight)
        _, data = cv2.imencode(".webp", (ink * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
        path.parent.mkdir(exist_ok=True)
        data.tofile(path)
        print(path.name, ink.shape[::-1], f"{len(data) / 1024:.1f} KB")
        pages.append(printed(ink, *((150, 24) if len(lines) > 2 else (76, 17))))
    if len(sys.argv) > 1:
        wide = max(page.shape[1] for page in pages)
        pages = [cv2.copyMakeBorder(p, 0, 0, 0, wide - p.shape[1], cv2.BORDER_CONSTANT, value=239) for p in pages]
        cv2.imencode(".png", np.vstack(pages))[1].tofile(sys.argv[1])


if __name__ == "__main__":
    main()
