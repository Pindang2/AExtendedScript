"""Verify real AE capture artifacts with Pillow. Pass the Phase A run directory."""

import argparse
import base64
import io
from pathlib import Path

from PIL import Image


def verify(path: Path, size: tuple[int, int], visible: str, downsample: int = 1) -> None:
    if path.suffix == ".b64":
        data = base64.b64decode(path.read_text(encoding="utf-8-sig"), validate=True)
    else:
        data = path.read_bytes()
    with Image.open(io.BytesIO(data)) as png:
        assert png.format == "PNG" and png.mode == "RGBA" and data[24:26] == b"\x08\x06", path
        assert png.size == size, (path, png.size, size)
        width, height = size
        clear = (0, 0, 0, 0)
        assert png.getpixel((0, 0)) == png.getpixel((width - 1, height - 1)) == clear, path
        assert png.getpixel((24 // downsample, 24 // downsample)) == ((255, 0, 0, 128) if visible == "red" else clear), path
        assert png.getpixel((96 // downsample, 24 // downsample)) == ((0, 0, 255, 255) if visible == "blue" else clear), path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    args = parser.parse_args()
    run = args.run
    lines = (run / "host.txt").read_text(encoding="utf-8-sig").splitlines()
    assert lines[-1].startswith("DONE ") and lines[-1].endswith("0 failed"), lines[-1]
    for depth in (8, 16, 32):
        verify(run / f"{depth}-quarter.b64", (33, 17), "red", downsample=4)
        verify(run / f"{depth}-full.b64", (129, 65), "red")
        verify(run / f"{depth}-full.PNG", (129, 65), "red")
        verify(run / f"{depth}-cti1.png", (129, 65), "blue")
    verify(run / "8-half.b64", (65, 33), "red", downsample=2)
    verify(run / "4k-full.b64", (3840, 2160), "red")
    verify(run / "overwrite.png", (129, 65), "blue")
    automatic = run / "\ud55c\uae00-\u65e5\u672c.png" / "\ud55c\uae00\uff1a\u30c6\u30b9\u30c8-Comp_00-00-02-00.png"
    verify(automatic, (129, 65), "blue")
    print("16 real AE images verified: RGBA8, dimensions, CTI, straight alpha, Unicode path and overwrite.")


if __name__ == "__main__":
    main()
