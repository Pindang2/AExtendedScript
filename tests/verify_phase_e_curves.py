"""Independently compare Curves payloads, stored keys and rendered pixels."""
import base64
import struct
import sys
from pathlib import Path

from PIL import Image

from verify_phase_d import chunks, flattened


def verify(folder: Path, saved_project: Path) -> None:
    def payload(label: str) -> bytes:
        raw = base64.b64decode((folder / f"{label}.b64").read_text(encoding="utf-8-sig"), validate=True)
        assert len(raw) == 1644 and raw[:4] == b"\x01\x00\x01\x00", label
        return raw

    def compare_rgb_edit(before: bytes, after: bytes, point_count: int) -> None:
        record = 1284
        slots_end = record + 4 * point_count
        assert before[:4] == after[:4]
        assert before[260:record] == after[260:record]
        assert before[slots_end:1348] == after[slots_end:1348]
        assert before[1352:] == after[1352:]
        assert struct.unpack_from("<I", after, 1348) == (point_count,)

    def check_image(label: str, expected: int) -> None:
        with Image.open(folder / f"{label}.png") as image:
            assert image.size == (160, 96)
            pixel = image.convert("RGBA").getpixel((80, 48))
            assert pixel == (expected, expected, expected, 255), (label, pixel)

    project = saved_project.read_bytes()
    assert project[:4] == b"RIFX" and project[8:12] == b"Egg!"
    end = 8 + int.from_bytes(project[4:8], "big")
    assert 12 <= end <= len(project)
    flattened_values = set(chunks(project, 0, end))
    duplicate = payload("duplicate-before")
    assert duplicate == payload("duplicate-after")
    stress = payload("duplicate-stress")
    retired_slot = 1284 + 72 + 2 * 4
    assert stress[:retired_slot] == duplicate[:retired_slot]
    assert stress[retired_slot + 4:] == duplicate[retired_slot + 4:]
    assert struct.unpack_from("<HH", stress, retired_slot) == (255, 255)
    compare_rgb_edit(payload("static-before"), payload("static-after"), 3)
    compare_rgb_edit(payload("key-second"), payload("key-edited"), 3)
    for original, reopened in (("key-first", "reopen-first"), ("key-edited", "reopen-edited")):
        live = payload(reopened)
        assert live == payload(original)
        assert flattened(live, "curves") in flattened_values
    for label, expected in (
        ("static-before", 128), ("static-after", 64), ("key-first", 48),
        ("key-second", 176), ("key-edited", 224), ("reopen-first", 48), ("reopen-edited", 224)
    ):
        check_image(label, expected)
    print("AE Curves: checked seven renders, untouched bytes, both reopened keys and their AEP payloads.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
