"""Compare Hue/Saturation writes with AE renders and both saved projects."""
import base64
import struct
import sys
from pathlib import Path

from PIL import Image

from verify_phase_d import chunks, flattened


def verify(folder: Path, static_project: Path, animated_project: Path) -> None:
    def payload(label: str) -> bytes:
        encoded = (folder / f"{label}.b64").read_text(encoding="utf-8-sig")
        raw = base64.b64decode(encoded, validate=True)
        assert len(raw) == 180, label
        return raw

    def change(before: str, after: str, edits: dict[int, int]) -> None:
        data = bytearray(payload(before))
        for word, value in edits.items():
            struct.pack_into("<i", data, 4 * word, value)
        assert data == payload(after), (before, after)

    def pixels(label: str) -> tuple:
        with Image.open(folder / f"{label}.png") as png:
            assert png.size == (192, 96), label
            image = png.convert("RGBA")
            return tuple(image.getpixel((12 + 24 * i, 48)) for i in range(8))

    def project_values(file: Path) -> set[bytes]:
        data = file.read_bytes()
        assert data[:4] == b"RIFX" and data[8:12] == b"Egg!"
        end = 8 + int.from_bytes(data[4:8], "big")
        assert 12 <= end <= len(data), file
        return set(chunks(data, 0, end))

    change("before", "static-master", {2: -20})
    change("static-master", "static-reds", {8: -100})
    change("static-reds", "static-window", dict(enumerate((340, 355, 5, 20), start=3)))
    change("static-window", "first", {2: 0})
    change("first", "second", {8: -45})
    change("second", "edited-master", {2: -25})
    change("edited-master", "edited-reds", {7: -60, 8: 0, 9: 15})
    change("first", "between", {36: -100})
    change("colorize-before", "colorize-after", {0: 75, 1: -50})
    assert pixels("colorize-before") == pixels("colorize-after") == ((46, 184, 92, 255),) * 8

    baseline = pixels("before")
    assert baseline == tuple((*rgb, 255) for rgb in (
        (255, 0, 0), (255, 255, 0), (0, 255, 0), (0, 255, 255),
        (0, 0, 255), (255, 0, 255), (255, 106, 0), (255, 0, 42),
    ))
    master = pixels("static-master")
    assert all(max(after[:3]) == 204 for after in master)
    reds = pixels("static-reds")
    assert reds[0] == (102, 102, 102, 255) and reds[1:6] == master[1:6]
    narrow = pixels("static-window")
    assert narrow[:6] == reds[:6] and narrow[6] == master[6] != reds[6]
    assert narrow[7] == (142, 62, 75, 255) != reds[7]

    assert pixels("first")[0] == (128, 128, 128, 255)
    assert pixels("second")[0] == (198, 57, 57, 255)
    assert pixels("edited-master")[0] == (148, 43, 43, 255)
    assert pixels("edited-reds")[0] == (191, 29, 191, 255)
    assert pixels("edited-reds")[1:] == pixels("edited-master")[1:-1] + ((191, 17, 152, 255),)
    assert pixels("between")[4] == (128, 128, 128, 255)
    for index, name in enumerate(("reds", "yellows", "greens", "cyans", "blues", "magentas")):
        label = f"range-{name}"
        saturation_word = 8 + 7 * index
        change("before", label, {saturation_word: -100, saturation_word + 1: -20})
        expected = list(baseline[:6])
        expected[index] = (102, 102, 102, 255)
        assert pixels(label)[:6] == tuple(expected), label

    duplicate = payload("duplicate-before")
    assert duplicate == payload("duplicate-after") == payload("reopened-duplicate")
    static_values, animated_values = project_values(static_project), project_values(animated_project)
    assert flattened(duplicate, "hue") in static_values & animated_values
    for previous, reopened, saved_values in (
        ("static-window", "reopened-static", static_values),
        ("first", "reopened-first", animated_values),
        ("edited-reds", "reopened-edited", animated_values),
    ):
        live = payload(reopened)
        assert live == payload(previous) and flattened(live, "hue") in saved_values, reopened
        with Image.open(folder / f"{previous}.png") as initial, Image.open(folder / f"{reopened}.png") as again:
            assert initial.convert("RGBA").tobytes() == again.convert("RGBA").tobytes(), reopened

    print("Hue/Saturation: 20 AE renders, six color ranges, preserved bytes and both AEP round-trips verified.")


if __name__ == "__main__":
    verify(*(Path(argument) for argument in sys.argv[1:]))
