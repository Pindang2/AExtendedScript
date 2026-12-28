"""Compare Levels writes with AE renders and the saved projects' ARB payloads."""
import base64
import struct
import sys
from pathlib import Path

from PIL import Image

from verify_phase_d import chunks, flattened


def verify(folder: Path, static_project: Path, animated_project: Path) -> None:
    def payload(label: str) -> bytes:
        encoded = (folder / f"{label}.b64").read_text(encoding="utf-8-sig")
        data = base64.b64decode(encoded, validate=True)
        assert len(data) == 108 and data[:8] == bytes.fromhex("a7100f0001000000"), label
        return data

    def verify_change(before: str, after: str, channel: int, field: int, value: float) -> None:
        old, new = payload(before), payload(after)
        offset = 8 + 20 * channel + 4 * field
        assert new == old[:offset] + struct.pack("<f", value) + old[offset + 4:], (before, after)

    def project_values(file: Path) -> set[bytes]:
        data = file.read_bytes()
        assert data[:4] == b"RIFX" and data[8:12] == b"Egg!"
        end = 8 + int.from_bytes(data[4:8], "big")
        assert 12 <= end <= len(data), file
        return set(chunks(data, 0, end))

    verify_change("before", "static-gamma", 0, 2, 2)
    verify_change("static-gamma", "static-red", 1, 4, 0.5)
    verify_change("static-red", "first", 0, 2, 1)
    verify_change("first", "second", 0, 2, 0.5)
    verify_change("second", "edited", 0, 2, 4)
    verify_change("first", "between", 3, 2, 3)
    duplicate = payload("duplicate-before")
    assert duplicate == payload("duplicate-after") == payload("reopened-static-duplicate")

    static_values = project_values(static_project)
    animated_values = project_values(animated_project)
    for previous, reopened, saved_values in (
        ("static-red", "reopened-static", static_values),
        ("first", "reopened-first", animated_values),
        ("edited", "reopened-edited", animated_values),
    ):
        live = payload(reopened)
        assert live == payload(previous), reopened
        assert flattened(live, "levels") in saved_values, reopened
    assert flattened(duplicate, "levels") in static_values & animated_values

    expected = {
        "before": (128, 128, 128, 255),
        "static-gamma": (181, 181, 181, 255),
        "static-red": (128, 181, 181, 255),
        "first": (64, 128, 128, 255),
        "second": (16, 64, 64, 255),
        "edited": (180, 215, 215, 255),
        "between": (64, 128, 203, 255),
        "reopened-first": (64, 128, 128, 255),
        "reopened-edited": (180, 215, 215, 255),
        "reopened-static": (128, 181, 181, 255),
    }
    for label, pixel in expected.items():
        with Image.open(folder / f"{label}.png") as image:
            assert image.size == (160, 96), label
            rgba = image.convert("RGBA")
            assert rgba.getextrema() == tuple((v, v) for v in pixel), (label, rgba.getpixel((80, 48)))

    print("Levels: ten AE renders, six field-only diffs, static and key round-trips, and both AEPs verified.")


if __name__ == "__main__":
    verify(*(Path(argument) for argument in sys.argv[1:]))
