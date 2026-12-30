"""Makes the relief (normal) maps of the Moon, Mars and Mercury for the Object Detail View.

    python3 scripts/convert-relief.py <folder>

The folder must hold these, whose sources are in docs/ATTRIBUTION.md:

    moon.img   LOLA, 16 pixels a degree (ldem_16.img)
    mars.img   MOLA, 16 pixels a degree (megt90n000eb.img)
    mercury_dem.tif   MESSENGER, 665 metres a pixel

and the pictures they must line up with: 8k_moon.jpg, 8k_mars.jpg and 8k_mercury.jpg. It needs numpy,
pillow, tifffile and imagecodecs. It prints how far each map is from its picture, which should be 0.
"""

import sys
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
WIDTH, HEIGHT = 4096, 2048
OUTPUT = Path(__file__).resolve().parent.parent / "src/data/detail"
# How much taller the ground is than it should be, so that it shows from this far away.
EXAGGERATION = 5


def shrink(heights: np.ndarray) -> np.ndarray:
    return np.asarray(Image.fromarray(heights.astype(np.float32)).resize((WIDTH, HEIGHT), Image.LANCZOS))


def read_img(path: Path, kind: str, scale: float) -> np.ndarray:
    """These start at 0 degrees of longitude, and the pictures at -180."""
    heights = np.fromfile(path, dtype=kind).reshape(2880, 5760).astype(np.float32) * scale
    return shrink(np.roll(heights, 2880, axis=1))


def read_mercury(path: Path) -> np.ndarray:
    """This has 180 degrees in the middle, and the pictures have 0."""
    heights = tifffile.imread(path)[::4, ::4].astype(np.float32)
    heights[heights < -20_000] = 0
    return shrink(np.roll(heights, heights.shape[1] // 2, axis=1))


def to_normals(heights: np.ndarray, radius: float) -> np.ndarray:
    """X is east and Y is north, as the shader expects."""
    latitude = (0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT) * np.pi
    step = np.pi * radius / HEIGHT
    across = np.maximum(np.cos(latitude), 0.1)[:, None] * step
    east = (np.roll(heights, -1, 1) - np.roll(heights, 1, 1)) / (2 * across)
    north = -np.gradient(heights, axis=0) / step
    normal = np.dstack([-east * EXAGGERATION, -north * EXAGGERATION, np.ones_like(heights)])
    return normal / np.linalg.norm(normal, axis=2, keepdims=True)


def offset_from(normals: np.ndarray, picture: Path) -> float:
    """How far east the picture must go to line up best, in degrees, from where both are rough."""
    grey = np.asarray(Image.open(picture).convert("L").resize((1024, 512), Image.LANCZOS), np.float32)
    rough = np.asarray(Image.fromarray((1 - normals[..., 2]).astype(np.float32)).resize((1024, 512)))
    detail = np.abs(np.gradient(grey, axis=1))
    rows = slice(100, 412)
    a, b = (part[rows] - part[rows].mean(1, keepdims=True) for part in (detail, rough))
    match = np.fft.ifft((np.fft.fft(a, axis=1).conj() * np.fft.fft(b, axis=1)).sum(0)).real
    best = int(match.argmax())
    return (best if best < 512 else best - 1024) * 360 / 1024


def main() -> None:
    folder = Path(sys.argv[1])
    wanted = sys.argv[2:] or ["moon", "mars", "mercury"]
    read = {
        "moon": lambda: (read_img(folder / "moon.img", "<i2", 0.5), 1_737_400),
        "mars": lambda: (read_img(folder / "mars.img", ">i2", 1), 3_389_500),
        "mercury": lambda: (read_mercury(folder / "mercury_dem.tif"), 2_439_700),
    }
    for name in wanted:
        heights, radius = read[name]()
        normals = to_normals(heights, radius)
        print(name, "is out by", offset_from(normals, folder / f"8k_{name}.jpg"), "degrees")
        image = Image.fromarray(np.round((normals * 0.5 + 0.5) * 255).astype(np.uint8))
        image.save(OUTPUT / f"{name}-relief.webp", quality=82, method=6)


if __name__ == "__main__":
    main()
