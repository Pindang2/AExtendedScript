"""Verify the native PNGs from macos_ae_capture_smoke.jsx with an independent decoder."""
from pathlib import Path
import struct
import subprocess
import sys

root = Path(sys.argv[1])
width, height = 128, 64
for depth in (8, 16, 32):
    file = root / f"capture-{depth}bpc.png"
    header = file.read_bytes()[:26]
    assert header[:16] == b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR", file
    assert struct.unpack_from(">IIBB", header, 16) == (width, height, 8, 6), file
    rgba = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-threads", "1", "-i", str(file),
         "-frames:v", "1", "-threads", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"]
    )
    assert len(rgba) == width * height * 4, file
    for y in range(height):
        for x in range(width):
            i = (y * width + x) * 4
            pixel = tuple(rgba[i:i + 4])
            if 32 <= x < 96 and 16 <= y < 48:
                assert pixel == (255, 0, 0, 255), (file.name, x, y, pixel)
            else:
                # AE's straight-alpha render may retain RGB in transparent pixels.
                assert pixel[3] == 0, (file.name, x, y, pixel)
    print(f"PASS {file.name}: RGBA8 128x64, opaque red 64x32 marker, transparent surround")
