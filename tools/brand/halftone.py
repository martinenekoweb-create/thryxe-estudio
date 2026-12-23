# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy>=2", "opencv-python-headless>=4.10"]
# ///
"""Takes apart the dot pattern of the studio, halftone/source.webp, so the site can draw it again.

It writes src/assets/brand/tone.webp, how much ink there is at each point once the dots are gone,
and prints the shape of the grid: two families of rows whose spacing and angle change from corner
to corner. Those numbers live in src/scripts/halftone/shaders.ts, which prints the dots back, sharp
at any size.

    uv run tools/brand/halftone.py
"""

from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).parent
SOURCE = HERE / "halftone/source.webp"
OUT = HERE.parents[1] / "src/assets/brand/tone.webp"

SHRINK = 8
# Part of the height that is shared by the end and the beginning, so the pattern can repeat.
OVERLAP = 0.22
WINDOW = 256


def read(path: Path) -> np.ndarray:
    picture = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if picture is None:
        raise ValueError(f"{path} is not a picture")
    return picture.astype(np.float32) / 255


def peak(spectrum: np.ndarray, near: tuple[float, float]) -> tuple[float, float]:
    """Frequency of the strongest wave close to the given one, finer than a step of the spectrum."""
    middle = spectrum.shape[0] // 2
    size = spectrum.shape[0]
    x, y = (round(v * size) + middle for v in near)
    reach = round(size * 0.02)
    patch = spectrum[y - reach : y + reach + 1, x - reach : x + reach + 1]
    row, column = np.unravel_index(patch.argmax(), patch.shape)
    y, x = y - reach + int(row), x - reach + int(column)
    block = spectrum[y - 1 : y + 2, x - 1 : x + 2] ** 2
    steps = np.array([-1, 0, 1])
    total = block.sum()
    return (
        (x - middle + (block.sum(0) * steps).sum() / total) / size,
        (y - middle + (block.sum(1) * steps).sum() / total) / size,
    )


def grid(picture: np.ndarray) -> None:
    """Fits the phase of each family of rows to a quadratic: phase = k.p + p.H.p / 2."""
    height, width = picture.shape
    window = np.hanning(WINDOW)[:, None] * np.hanning(WINDOW)[None]
    pad = WINDOW * 4
    half = WINDOW // 2
    # Seen in the middle of the picture: spacing in px and angle of the two families.
    start = {"a": (9.5, 87.0), "b": (8.7, 23.0)}
    for name, (spacing, angle) in start.items():
        centre = (
            float(np.cos(np.radians(angle)) / spacing),
            float(np.sin(np.radians(angle)) / spacing),
        )
        found: dict[tuple[int, int], tuple[float, float]] = {}
        columns = list(range(half, width - half + 1, 109))
        rows = list(range(half, height - half + 1, 124))
        order = sorted(
            ((x, y) for y in rows for x in columns),
            key=lambda p: np.hypot(p[0] - width / 2, p[1] - height / 2),
        )
        for x, y in order:
            # From the closest place already measured, since the grid turns little by little.
            seed = centre
            if found:
                seed = found[min(found, key=lambda p: np.hypot(p[0] - x, p[1] - y))]
            patch = picture[y - half : y + half, x - half : x + half]
            patch = (patch - patch.mean()) * window
            spectrum = np.abs(np.fft.fftshift(np.fft.fft2(patch, (pad, pad))))
            found[(x, y)] = peak(spectrum, seed)
        lines, values = [], []
        for (x, y), (kx, ky) in found.items():
            px, py = x - width / 2, y - height / 2
            lines += [[1, 0, px, py, 0], [0, 1, 0, px, py]]
            values += [kx, ky]
        fit, *_ = np.linalg.lstsq(np.array(lines), np.array(values), rcond=None)
        error = np.abs(np.array(lines) @ fit - values).mean() / np.hypot(fit[0], fit[1])
        kx, ky, hxx, hxy, hyy = (float(v) for v in fit)
        print(
            f"{name}: k = ({kx:.5f}, {ky:.5f})  H = ({hxx:.3e}, {hxy:.3e}, {hyy:.3e})  "
            f"spacing {1 / np.hypot(kx, ky):.2f} px  error {error:.2%}"
        )


def tone(picture: np.ndarray) -> np.ndarray:
    ink = cv2.GaussianBlur(1 - picture, (0, 0), 6.5, borderType=cv2.BORDER_REFLECT)
    size = (round(ink.shape[1] / SHRINK), round(ink.shape[0] / SHRINK))
    ink = cv2.resize(ink, size, interpolation=cv2.INTER_AREA)
    shared = round(ink.shape[0] * OVERLAP)
    weight = np.linspace(0, 1, shared, dtype=np.float32)[:, None]
    weight = weight * weight * (3 - 2 * weight)
    ink[:shared] = ink[:shared] * weight + ink[-shared:] * (1 - weight)
    return ink[:-shared]


def main() -> None:
    picture = read(SOURCE)
    grid(picture)
    ink = np.clip(tone(picture) * 255 + 0.5, 0, 255).astype(np.uint8)
    _, data = cv2.imencode(".webp", ink, [cv2.IMWRITE_WEBP_QUALITY, 92])
    data.tofile(OUT)
    print("tone", ink.shape[::-1], f"{len(data) / 1024:.1f} KB, from {picture.shape[::-1]}")


if __name__ == "__main__":
    main()
