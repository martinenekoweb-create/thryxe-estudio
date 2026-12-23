# /// script
# requires-python = ">=3.12"
# dependencies = ["imageio-ffmpeg>=0.6", "numpy>=2", "opencv-python-headless>=4.10", "pillow>=11.3"]
# ///
"""Still pictures of the scenes that move, without their background.

Each one shares its frame with the film made from it (pack.py), so one can take the place of the
other without a jump. The illustrations come from tools/brand/upscaled, and the block taken apart
from a render of teardown.py larger than those of the film, with its silhouette.

    uv run tools/sequences/stills.py                                          the illustrations
    uv run tools/sequences/stills.py anatomy-wide <picture.png> <mask.png>    the block, open
"""

import sys
from pathlib import Path

import cutout
import numpy as np
from pack import HANDS, SCENES
from PIL import Image

ROOT = Path(__file__).parents[2]
UPSCALED = ROOT / "tools/brand/upscaled"
ASSETS = ROOT / "src/assets"


def save(cut: np.ndarray, target: Path, width: int) -> None:
    image = Image.fromarray(cut)
    size = (width, round(image.height * width / image.width))
    image.resize(size, Image.Resampling.LANCZOS).save(target, quality=93, alpha_quality=95, method=6)
    print(target.stem, size, f"{target.stat().st_size / 1024:.0f} KB")


def illustration(name: str) -> np.ndarray:
    return np.asarray(Image.open(UPSCALED / f"{name}.jpg").convert("RGB"))


def main() -> None:
    if len(sys.argv) == 4:
        name, picture, mask = sys.argv[1:]
        image = np.asarray(Image.open(picture).convert("RGB"))
        cut = cutout.shaded(image, np.asarray(Image.open(mask).getchannel("A")))
        scene = SCENES[name]
        scale = image.shape[1] / scene.width
        left, top, right, bottom = (round(side * scale) for side in scene.fade)
        cut = cutout.fade(cut, (left, top, right, bottom))
        target = {"anatomy-wide": "open", "anatomy-narrow": "open-narrow"}[name]
        save(cut, ASSETS / f"anatomy/{target}.webp", image.shape[1])
        return
    save(cutout.flat(illustration("head")), ASSETS / "brand/head.webp", 1440)
    globe = illustration("globe")
    save(cutout.planet(globe, cutout.limb([globe])), ASSETS / "brand/globe.webp", 1125)
    hands = illustration("hands")
    # Same crop as the film, over a frame 1072 px wide.
    left, right = (round(hands.shape[1] * side / cutout.CLIP) for side in (HANDS[0], HANDS[2]))
    save(cutout.flat(hands[:, left:right]), ASSETS / "brand/hands.webp", 1240)


if __name__ == "__main__":
    main()
