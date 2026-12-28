"""Verify F5 renders and stored gradient values from the real AE fixture."""

import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from gradient_snapshot import read_aep_gradients


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def gradient(base, colors, alphas, opaque):
    color_stops = []
    for index in range(colors):
        pos = index / (colors - 1)
        color_stops.append(dict(position=pos, midpoint=0.45, color=[base[0], base[1] * (1 - 0.6 * pos), base[2]]))
    alpha_stops = []
    for index in range(alphas):
        pos = index / (alphas - 1)
        alpha_stops.append(dict(position=pos, midpoint=0.55, opacity=1 if opaque else 0.35 + 0.6 * pos))
    return dict(colorStops=color_stops, alphaStops=alpha_stops)


DECOY = gradient((0.22, 0.26, 0.86), 2, 2, True)
STATIC = gradient((0.92, 0.24, 0.09), 12, 3, False)
FIRST = gradient((0.09, 0.8, 0.18), 3, 4, False)
SECOND = gradient((0.95, 0.75, 0.05), 5, 2, True)
EDITED = gradient((0.74, 0.09, 0.93), 12, 13, False)


def same_values(actual, expected):
    if isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(same_values(actual[k], v) for k, v in expected.items())
    if isinstance(expected, list):
        return len(actual) == len(expected) and all(same_values(a, b) for a, b in zip(actual, expected))
    return abs(actual - expected) < 0.000001


def verify_pngs(folder, paint):
    phases = ("before", "static", "static-undo", "static-redo", "first", "first-undo", "first-redo",
              "second", "second-undo", "second-redo", "edit", "edit-undo", "edit-redo",
              "first-final", "static-reopen", "first-reopen", "edit-reopen")
    frames = {}
    for phase in phases:
        with Image.open(folder / f"f5-{paint}-{phase}.png") as frame:
            check(frame.mode == "RGBA" and frame.size == (280, 170), f"{paint} {phase} dimensions or channels")
            frames[phase] = frame.copy()

    left = (0, 0, 140, 170)
    right = (140, 0, 280, 170)
    sibling = frames["before"].crop(left)
    check(sibling.getchannel("A").getextrema() == (0, 255), f"{paint} sibling did not render")
    for phase, frame in frames.items():
        check(frame.crop(left).tobytes() == sibling.tobytes(), f"{paint} sibling changed in {phase}")

    main = ("before", "static", "first", "second", "edit")
    check(len({frames[name].crop(right).tobytes() for name in main}) == len(main), f"{paint} missing target render change")
    check(len({frames[name].crop(right).convert("RGB").tobytes() for name in main}) == len(main),
          f"{paint} missing target RGB change")
    check(frames["static"].crop(right).getchannel("A").tobytes() !=
          frames["before"].crop(right).getchannel("A").tobytes(), f"{paint} static alpha did not render")
    check(frames["edit"].crop(right).getchannel("A").tobytes() !=
          frames["second"].crop(right).getchannel("A").tobytes(), f"{paint} edited alpha did not render")

    expected = {"static-undo": "before", "static-redo": "static", "first-undo": "static",
                "first-redo": "first", "second-undo": "first", "second-redo": "second",
                "edit-undo": "second", "edit-redo": "edit", "first-final": "first",
                "static-reopen": "static", "first-reopen": "first", "edit-reopen": "edit"}
    for actual, original in expected.items():
        check(frames[actual].tobytes() == frames[original].tobytes(), f"{paint} {actual} differs from {original}")
    return len(frames)


def verify_aep(paint, projects):
    result = {}
    for name, tracks in projects.items():
        tracks = [track for track in tracks if track.target == paint]
        samples = {
            "static": (STATIC,), "static-reopened": (STATIC,), "keyed": (FIRST, EDITED),
            "keyed-reopened": (FIRST, EDITED), f"{paint}-preedit": (FIRST, SECOND),
            f"{paint}-edited": (FIRST, EDITED),
        }
        if paint == "fill":
            samples["stroke-preedit"] = samples["keyed"]
            samples["stroke-edited"] = samples["keyed"]
        else:
            samples["fill-preedit"] = samples["static"]
            samples["fill-edited"] = samples["static"]
        expected = samples.get(name, ())
        check(len(tracks) == (3 if expected else 2), f"{paint}/{name}: unexpected Colors records")
        decoys = [tracks[0], tracks[-1]]
        check([len(track.path) for track in decoys] == [7, 3], f"{paint}/{name}: decoy paths")
        for track in decoys:
            check(not track.key_ticks and len(track.samples) == 1 and same_values(track.samples[0].logical(), DECOY),
                  f"{paint}/{name}: decoy value or key state")
        signature = tuple((track.path, track.samples[0].raw_xml) for track in decoys)
        if name == "before":
            baseline = signature
        check(signature == baseline, f"{paint}/{name}: decoy XML changed")
        if not expected:
            continue
        target = tracks[1]
        key_times = tuple(t / target.timebase for t in target.key_ticks)
        check(len(target.path) == 7 and key_times == ((0, 1) if len(expected) == 2 else ()),
              f"{paint}/{name}: target path or key timing")
        check(len(target.samples) == len(expected), f"{paint}/{name}: sample count")
        for sample, value in zip(target.samples, expected):
            check(same_values(sample.logical(), value), f"{paint}/{name}: requested Stops differ from the AEP")
        result[name] = tuple(sample.raw_xml for sample in target.samples)

    check(result["static"] == result["static-reopened"], f"{paint} static XML changed after reopen")
    check(result["keyed"] == result["keyed-reopened"], f"{paint} key XML changed after reopen")
    check(result[f"{paint}-preedit"][0] == result["keyed"][0], f"{paint} first key XML changed on edit")


def main(folder):
    log = (folder / "gradient-host.txt").read_text(encoding="utf-8-sig")
    check(log.splitlines()[0].startswith("26.5x89 | en_US | main | Windows/64"), "Unexpected host")
    check("SUMMARY 31 passed, 0 failed" in log and "FAIL " not in log, "Host sequence did not pass")
    projects = {name: read_aep_gradients(folder / f"f5-{name}.aep") for name in
                ("before", "static", "fill-preedit", "fill-edited", "stroke-preedit", "stroke-edited",
                 "keyed", "static-reopened", "keyed-reopened")}
    for paint in ("fill", "stroke"):
        verify_aep(paint, projects)
        frames = verify_pngs(folder, paint)
        print(f"{paint}: {frames} RGBA renders, isolated sibling/layer, exact Undo/Redo and reopen pixels, saved Stop values passed")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
