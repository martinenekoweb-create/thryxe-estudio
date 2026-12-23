# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy>=2", "pillow>=11.3"]
# ///
"""Still pictures of the scenes that move, from the enlarged illustrations in upscaled/.

Each one shares its frame with the film made from it (tools/sequences/pack.py), so one can take the
place of the other without a jump, and its background with the section it lives in.

    uv run tools/brand/stills.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "src/assets/brand"

# name: grey of the section, width of the result and, of its width, the part that is kept.
STILLS: dict[str, tuple[int | None, int, tuple[float, float]]] = {
    "head": (201, 1440, (0.0, 1.0)),
    "globe": (None, 1125, (0.0, 1.0)),
    # Same crop as HANDS in pack.py, over a frame 1072 px wide.
    "hands": (239, 1240, (252 / 1072, 832 / 1072)),
}

for name, (ground, width, (left, right)) in STILLS.items():
    image = Image.open(HERE / "upscaled" / f"{name}.jpg").convert("RGB")
    image = image.crop((round(image.width * left), 0, round(image.width * right), image.height))
    if ground is not None:
        pixels = np.asarray(image).astype(np.float32)
        corner = pixels[:40, :40].reshape(-1, 3).mean(axis=0)
        image = Image.fromarray(np.clip(pixels * (ground / corner) + 0.5, 0, 255).astype(np.uint8))
    size = (width, round(image.height * width / image.width))
    image.resize(size, Image.Resampling.LANCZOS).save(OUT / f"{name}.webp", quality=93, method=6)
    print(name, size, f"{(OUT / f'{name}.webp').stat().st_size / 1024:.0f} KB")
