# /// script
# requires-python = ">=3.12"
# dependencies = ["imageio-ffmpeg>=0.6", "numpy>=2", "opencv-python-headless>=4.10", "pillow>=11.3"]
# ///
"""Packs a film into one file that the site can move back and forth with the scroll.

Every frame is an AVIF picture without its background. The file is: length of the header (4 bytes,
little endian), the header in JSON (width, height, type and bytes of each frame) and the frames, one
after another. src/scripts/sequence/player.ts reads it.

    uv run tools/sequences/pack.py                            the three clips
    uv run tools/sequences/pack.py head-wide globe-narrow     only some of them
    uv run tools/sequences/pack.py anatomy-wide --frames <folder> --masks <folder>
                                                              frames rendered by Blender
"""

import argparse
import io
import json
import struct
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import partial
from pathlib import Path
from typing import Literal

import cutout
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
    # How the subject comes out of its background. See cutout.py.
    way: Literal["flat", "planet", "shaded"]
    every: int = 1
    reverse: bool = False
    # Left, top, right and bottom, in pixels of the source.
    crop: tuple[int, int, int, int] | None = None
    fade: tuple[int, int, int, int] = (0, 0, 0, 0)


HANDS = (252, 0, 832, 1888)
SCENES = {
    "head-wide": Scene("head", 800, 46, "flat", every=2),
    "head-narrow": Scene("head", 520, 46, "flat", every=2),
    "globe-wide": Scene("globe", 760, 44, "planet", every=2, reverse=True),
    "globe-narrow": Scene("globe", 560, 44, "planet", every=2, reverse=True),
    "hands-wide": Scene("hands", 580, 48, "flat", every=3, reverse=True, crop=HANDS),
    "hands-narrow": Scene("hands", 400, 46, "flat", every=3, reverse=True, crop=HANDS),
    "anatomy-wide": Scene("anatomy-wide", 1440, 50, "shaded", fade=(90, 20, 90, 30)),
    "anatomy-narrow": Scene("anatomy-narrow", 760, 50, "shaded", fade=(70, 20, 70, 40)),
}


def extract(clip: Path, folder: Path) -> None:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run([ffmpeg, "-loglevel", "error", "-i", str(clip), str(folder / "%04d.png")], check=True)


def read(path: Path, scene: Scene) -> np.ndarray:
    image = Image.open(path).convert("RGB")
    return np.asarray(image.crop(scene.crop) if scene.crop else image)


def encode(
    scene: Scene, masks: Path | None, edge: np.ndarray | None, path: Path
) -> tuple[tuple[int, int], bytes]:
    image = read(path, scene)
    if scene.way == "flat":
        cut = cutout.flat(image)
    elif scene.way == "planet":
        assert edge is not None
        cut = cutout.planet(image, edge)
    else:
        assert masks is not None
        cut = cutout.shaded(image, np.asarray(Image.open(masks / path.name).getchannel("A")))
    cut = cutout.fade(cut, scene.fade)
    size = (scene.width, round(cut.shape[0] * scene.width / cut.shape[1] / 2) * 2)
    # Colour and transparency apart: together, whatever is transparent would turn black.
    colour = Image.fromarray(cut[..., :3]).resize(size, Image.Resampling.LANCZOS)
    colour.putalpha(Image.fromarray(cut[..., 3]).resize(size, Image.Resampling.LANCZOS))
    buffer = io.BytesIO()
    colour.save(buffer, "AVIF", quality=scene.quality, speed=4, subsampling="4:2:0")
    return size, buffer.getvalue()


def pack(name: str, frames: Path, masks: Path | None) -> None:
    scene = SCENES[name]
    paths = sorted(frames.glob("*.png"))[:: scene.every]
    if not paths:
        raise SystemExit(f"{name}: no frames in {frames}")
    if scene.reverse:
        paths.reverse()
    edge = cutout.limb(read(path, scene) for path in paths[::6]) if scene.way == "planet" else None
    with ThreadPoolExecutor(4) as pool:
        pictures = list(pool.map(partial(encode, scene, masks, edge), paths))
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
    target.write_bytes(struct.pack("<I", len(header)) + header + b"".join(data for _, data in pictures))
    print(f"{name}: {len(pictures)} frames of {width}x{height}, {target.stat().st_size / 1024:.0f} KB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("names", nargs="*", metavar="scene", help=", ".join(SCENES))
    parser.add_argument("--frames", type=Path, help="folder with the frames, for scenes without a clip")
    parser.add_argument("--masks", type=Path, help="folder with the silhouettes: teardown.py --mask")
    args = parser.parse_args()
    if unknown := set(args.names) - set(SCENES):
        parser.error(f"unknown scene: {', '.join(sorted(unknown))}")
    clips = {path.stem: path for path in (HERE / "clips").glob("*.mp4")}
    names = args.names or [name for name, scene in SCENES.items() if scene.source in clips]
    by_source: dict[str, list[str]] = {}
    for name in names:
        by_source.setdefault(SCENES[name].source, []).append(name)
    for source, group in by_source.items():
        if args.frames:
            for name in group:
                pack(name, args.frames, args.masks)
            continue
        with tempfile.TemporaryDirectory() as folder:
            extract(clips[source], Path(folder))
            for name in group:
                pack(name, Path(folder), None)


if __name__ == "__main__":
    main()
