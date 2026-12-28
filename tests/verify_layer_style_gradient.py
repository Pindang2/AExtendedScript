"""Compare Gradient Overlay pixels and saved color/alpha Stops from the AE fixture."""

import sys
from pathlib import Path

from PIL import Image
from verify_phase_f5 import same_values

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from gradient_snapshot import read_aep_gradients


def stops(first, last, opacity):
    return {
        "colorStops": [
            {"position": 0, "midpoint": 0.42, "color": first},
            {"position": 1, "midpoint": 0.5, "color": last},
        ],
        "alphaStops": [
            {"position": 0, "midpoint": 0.55, "opacity": 1},
            {"position": 1, "midpoint": 0.5, "opacity": opacity},
        ],
    }


def verify_projects(folder):
    red = stops([0.9, 0.05, 0.12], [0.4, 0.05, 0.12], 0.38)
    green = stops([0.01, 0.95, 0.12], [0.05, 0.5, 0.21], 0.81)
    blue = stops([0.03, 0.2, 0.97], [0.05, 0.3, 0.54], 0.67)
    pink = stops([0.96, 0.1, 0.59], [0.64, 0.06, 0.4], 0.24)
    expected = {
        "baseline": (), "static": (red,), "static-reopened": (red,),
        "before-edit": (green, blue), "keyed": (green, pink), "keyed-reopened": (green, pink),
    }
    original = None
    target_xml = {}
    for label, values in expected.items():
        tracks = read_aep_gradients(folder / f"{label}.aep")
        overlays = [track for track in tracks if track.target == "overlay"]
        assert len(overlays) == 2, f"{label}: expected two Gradient Overlays"
        unrelated = [track for track in tracks if track.target != "overlay"] + [overlays[0]]
        assert [track.target for track in unrelated] == ["fill", "inner", "outer", "stroke", "overlay"]
        signature = [
            (track.path, track.key_ticks, tuple(sample.raw_xml for sample in track.samples)) for track in unrelated
        ]
        if label == "baseline":
            original = signature
        assert signature == original, f"{label}: an unrelated gradient changed"
        target = overlays[1]
        times = tuple(tick / target.timebase for tick in target.key_ticks)
        assert times == ((0, 1) if len(values) == 2 else ()), f"{label}: incorrect Overlay key timing"
        assert len(target.samples) == max(1, len(values)), f"{label}: unexpected sample count"
        for sample, value in zip(target.samples, values):
            assert same_values(sample.logical(), value), f"{label}: stored color or alpha Stops differ"
        target_xml[label] = tuple(sample.raw_xml for sample in target.samples)

    assert target_xml["static"] == target_xml["static-reopened"]
    assert target_xml["keyed"] == target_xml["keyed-reopened"]
    assert target_xml["keyed"][0] == target_xml["before-edit"][0], "First key changed during the second key edit"


def verify_render(folder):
    writes = ("baseline", "static", "first", "second", "edited")
    expected = {
        "static-undo": "baseline", "static-redo": "static",
        "first-undo": "static", "first-redo": "first",
        "second-undo": "first", "second-redo": "second",
        "edited-undo": "second", "edited-redo": "edited",
        "static-reopened": "static", "keyed-reopened": "edited",
    }
    frames = {}
    for name in (*writes, *expected):
        with Image.open(folder / f"{name}.png") as frame:
            assert frame.mode == "RGBA" and frame.size == (360, 160), f"{name}: unexpected render format"
            frames[name] = frame.copy()
    left = (0, 0, 180, 160)
    right = (180, 0, 360, 160)
    decoy = frames["baseline"].crop(left)
    assert decoy.getchannel("A").getextrema() == (0, 255), "The decoy layer did not render"
    for name, frame in frames.items():
        assert frame.crop(left).tobytes() == decoy.tobytes(), f"{name}: the decoy render changed"
    assert len({frames[name].crop(right).convert("RGB").tobytes() for name in writes}) == len(writes)
    for actual, prior in expected.items():
        assert frames[actual].tobytes() == frames[prior].tobytes(), f"{actual} differs from {prior}"
    return len(frames)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    log = (folder / "host.txt").read_text(encoding="utf-8-sig")
    assert log.startswith("26.5x89 | en_US | main | Windows/64")
    assert "SUMMARY 17 passed, 0 failed" in log and "FAIL " not in log, "AE fixture did not pass"
    verify_projects(folder)
    frames = verify_render(folder)
    print(f"Gradient Overlay: 17 AE steps, {frames} RGBA frames and 6 AEP snapshots passed")
    print("Verified color and alpha Stops, isolated target, key timing, Undo/Redo, and save/reopen.")
