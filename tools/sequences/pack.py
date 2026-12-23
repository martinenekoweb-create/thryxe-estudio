# /// script
# requires-python = ">=3.12"
# dependencies = ["imageio-ffmpeg>=0.6", "numpy>=2", "pillow>=11.3"]
# ///
"""Packs a film into one file that the site can move back and forth with the scroll.

Every frame is an AVIF picture. The file is: length of the header (4 bytes, little endian), the
header in JSON (width, height, type and bytes of each frame) and the frames, one after another.
src/scripts/sequence/player.ts reads it.

    uv run tools/sequences/pack.py                                       the three clips
    uv run tools/sequences/pack.py head-wide globe-narrow                only some of them
    uv run tools/sequences/pack.py anatomy-wide --frames <folder>        frames rendered by Blender
"""

import argparse
import io
import json
import struct
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import imageio_ffmpeg
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "src/assets/sequences"


@dataclass(frozen=True)
class Scene:
    source: str
    width: int
    quality: int
    every: int = 1
    reverse: bool = False
    # Left, top, right and bottom, in pixels of the source.
    crop: tuple[int, int, int, int] | None = None
    # Grey of the section, 0 to 255. The background of each frame is brought to it.
    ground: int | None = None
    # Width of the fade to that grey on each side: left, top, right and bottom.
    fade: tuple[int, int, int, int] = (0, 0, 0, 0)
    # The upper corner where that background can be measured.
    corner: Literal["left", "right"] = "left"


HANDS = (252, 0, 832, 1888)
SCENES = {
    "head-wide": Scene("head", 800, 46, every=2, ground=201, fade=(12, 12, 0, 0)),
    "head-narrow": Scene("head", 520, 46, every=2, ground=201, fade=(12, 12, 0, 0)),
    "globe-wide": Scene(
        "globe",
        760,
        44,
        every=2,
        reverse=True,
        ground=255,
        fade=(0, 0, 90, 0),
        corner="right",
    ),
    "globe-narrow": Scene(
        "globe",
        560,
        44,
        every=2,
        reverse=True,
        ground=255,
        fade=(0, 0, 90, 0),
        corner="right",
    ),
    "hands-wide": Scene(
        "hands",
        580,
        48,
        every=3,
        reverse=True,
        crop=HANDS,
        ground=239,
        fade=(12, 0, 12, 0),
    ),
    "hands-narrow": Scene(
        "hands",
        400,
        46,
        every=3,
        reverse=True,
        crop=HANDS,
        ground=239,
        fade=(12, 0, 12, 0),
    ),
    "anatomy-wide": Scene("anatomy-wide", 1440, 50, ground=239, fade=(90, 20, 90, 30)),
    "anatomy-narrow": Scene(
        "anatomy-narrow", 760, 50, ground=239, fade=(70, 20, 70, 40)
    ),
}


def extract(clip: Path, folder: Path) -> None:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    command = [ffmpeg, "-loglevel", "error", "-i", str(clip), str(folder / "%04d.png")]
    subprocess.run(command, check=True)


def ramp(length: int, start: int, end: int) -> np.ndarray:
    """1 in the middle, down to 0 over `start` pixels at one side and `end` at the other."""
    at = np.arange(length, dtype=np.float32) + 0.5
    weight = np.ones(length, dtype=np.float32)
    if start:
        weight *= np.clip(at / start, 0, 1)
    if end:
        weight *= np.clip((length - at) / end, 0, 1)
    return weight * weight * (3 - 2 * weight)


def encode(path: Path, scene: Scene) -> tuple[tuple[int, int], bytes]:
    image = Image.open(path).convert("RGB")
    if scene.crop:
        image = image.crop(scene.crop)
    if scene.ground is not None:
        pixels = np.asarray(image).astype(np.float32)
        patch = pixels[:24, :24] if scene.corner == "left" else pixels[:24, -24:]
        corner = patch.reshape(-1, 3).mean(axis=0)
        level = np.clip(pixels * (scene.ground / corner), 0, 255) - scene.ground
        left, top, right, bottom = scene.fade
        height, width = level.shape[:2]
        level *= np.outer(ramp(height, top, bottom), ramp(width, left, right))[
            ..., None
        ]
        image = Image.fromarray((level + scene.ground + 0.5).astype(np.uint8))
    size = (scene.width, round(image.height * scene.width / image.width / 2) * 2)
    buffer = io.BytesIO()
    image.resize(size, Image.Resampling.LANCZOS).save(
        buffer, "AVIF", quality=scene.quality, speed=4, subsampling="4:2:0"
    )
    return size, buffer.getvalue()


def pack(name: str, frames: Path) -> None:
    scene = SCENES[name]
    paths = sorted(frames.glob("*.png"))[:: scene.every]
    if not paths:
        raise SystemExit(f"{name}: no frames in {frames}")
    if scene.reverse:
        paths.reverse()
    with ThreadPoolExecutor(4) as pool:
        pictures = list(pool.map(lambda path: encode(path, scene), paths))
    (width, height), _ = pictures[0]
    header = json.dumps(
        {
            "width": width,
            "height": height,
            "type": "image/avif",
            "sizes": [len(data) for _, data in pictures],
        },
        separators=(",", ":"),
    ).encode()
    OUT.mkdir(parents=True, exist_ok=True)
    target = OUT / f"{name}.bin"
    target.write_bytes(
        struct.pack("<I", len(header)) + header + b"".join(data for _, data in pictures)
    )
    print(
        f"{name}: {len(pictures)} frames of {width}x{height}, {target.stat().st_size / 1024:.0f} KB"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("names", nargs="*", metavar="scene", help=", ".join(SCENES))
    parser.add_argument(
        "--frames", type=Path, help="folder with the frames, for scenes without a clip"
    )
    args = parser.parse_args()
    if unknown := set(args.names) - set(SCENES):
        parser.error(f"unknown scene: {', '.join(sorted(unknown))}")
    clips = {path.stem: path for path in (HERE / "clips").glob("*.mp4")}
    names = args.names or [
        name for name, scene in SCENES.items() if scene.source in clips
    ]
    by_source: dict[str, list[str]] = {}
    for name in names:
        by_source.setdefault(SCENES[name].source, []).append(name)
    for source, group in by_source.items():
        if args.frames:
            for name in group:
                pack(name, args.frames)
            continue
        with tempfile.TemporaryDirectory() as folder:
            extract(clips[source], Path(folder))
            for name in group:
                pack(name, Path(folder))


if __name__ == "__main__":
    main()
