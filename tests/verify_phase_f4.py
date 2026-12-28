"""Verify actual F4 AEPs and renders, then exercise malformed copies in isolation."""
import hashlib
import re
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from gradient_snapshot import MAX_XML_BYTES, GradientError, parse_gradient_xml, read_aep_gradients


def rejects(action, expected: str) -> None:
    try:
        action()
    except GradientError as error:
        assert expected in str(error), (expected, error)
    else:
        raise AssertionError(f"Expected gradient rejection: {expected}")


def verify(folder: Path) -> None:
    def tracks(name: str) -> dict:
        path = folder / f"{name}.aep"
        with path.open("rb") as source:
            before = hashlib.file_digest(source, "sha256").hexdigest()
        samples = read_aep_gradients(path)
        with path.open("rb") as source:
            assert before == hashlib.file_digest(source, "sha256").hexdigest(), name
        result = {track.target: track for track in samples}
        assert len(result) == len(samples), name
        return result

    def pixels(effect: str, stage: str) -> bytes:
        with Image.open(folder / f"{effect}-{stage}.png") as image:
            assert image.mode == "RGBA" and image.size == (240, 160), (effect, stage)
            return image.tobytes()

    names = {"fill", "stroke", "overlay", "inner", "outer"}
    assert tracks("default") == {}
    defaults = tracks("styles-default")
    assert defaults.keys() == {"fill"}, "Default activated styles should have no GCky"
    static, keyed, reopened = (tracks(name) for name in ("static", "keyed", "reopened-keyed"))
    assert static.keys() == keyed.keys() == reopened.keys() == names
    for name in sorted(names):
        a, b, c = static[name], keyed[name], reopened[name]
        assert a.key_ticks == () and len(a.samples) == 1, name
        assert b.key_ticks == c.key_ticks == (0, b.timebase) and b.timebase == c.timebase, name
        assert a.path == b.path == c.path, name
        assert len(b.samples) == len(c.samples) == 2, name
        assert a.samples[0].raw_xml == b.samples[0].raw_xml, name
        assert [v.raw_xml for v in b.samples] == [v.raw_xml for v in c.samples], name
        assert b.samples[0].logical() != b.samples[1].logical(), name
        assert parse_gradient_xml(a.samples[0].raw_xml).patch_stop("alpha", 0).raw_xml == a.samples[0].raw_xml
        initial = pixels(name, "default")
        edited = pixels(name, "static")
        first = pixels(name, "key0")
        second = pixels(name, "key1")
        assert len({initial, edited, second}) == 3 and edited == first, name
        assert pixels(name, "reopened-static") == edited, name
        assert pixels(name, "reopened-key0") == first and pixels(name, "reopened-key1") == second, name
        digest = hashlib.sha256(b.samples[1].raw_xml).hexdigest()
        counts = [(len(v.color_stops), len(v.alpha_stops)) for v in b.samples]
        print(f"PASS {name}: key times 0/1, color/alpha stops {counts}, 7 RGBA renders, key 2 XML SHA-256 {digest}")

    fill = static["fill"].samples[0]
    assert len(fill.color_stops) == 12 and len(fill.alpha_stops) == 3
    assert any(abs(stop.values[2] - 0.4) < 1e-6 for stop in fill.alpha_stops)
    assert re.search(rb"Stop-10.*Stop-2", fill.raw_xml, flags=re.DOTALL)
    assert [s.index for s in fill.color_stops] == list(range(12))
    assert defaults["fill"].samples[0].raw_xml == fill.raw_xml
    host = (folder / "gradient-host.txt").read_text(encoding="utf-8-sig").splitlines()
    for phase in ("default", "styles-default", "static", "keyed", "reopened-keyed", "key-midpoint"):
        for name in names:
            found = [line for line in host if line.startswith(f"{phase} | {name} | ")]
            assert len(found) == 1, (phase, name)
            line = found[0]
            assert "NO_VALUE" in line and 'streamTypeName:"NO_DATA"' in line, (phase, name)
            assert 'valueCall:"noData"' in line and "jsxValue=error" in line, (phase, name)
            expected = 0 if phase in ("default", "styles-default", "static") else 2
            assert f"keyCount:{expected}," in line and f"jsxKeys={expected} |" in line, (phase, name)
            if expected:
                assert "jsxKeyEvidence=0:error,1:error" in line and "timeValue:24576, timeScale:24576" in line
            if name in {"overlay", "inner", "outer"}:
                assert f"enabled={'false' if phase == 'default' else 'true'}" in line, (phase, name)
    for name in ("fill", "stroke"):
        for phase in ("default", "static", "keyed", "reopened-keyed"):
            line = next(line for line in host if line.startswith(f"{phase} | {name}-duplicate | "))
            assert "enabled=false" in line and "keyCount:0" in line, (phase, name)
    print("PASS 30 live state checks, 8 untouched duplicate checks, and real XML Stop-10 ordering")

    # Mutate copies only. Exact byte comparison documents token-level preservation.
    tagged = fill.raw_xml.replace(b"</prop.map>", b"<!-- unknown \xed\x95\x9c -->\n</prop.map>")
    opaque = parse_gradient_xml(tagged)
    patched = opaque.patch_stop("alpha", 1, opacity=0.25)
    assert patched.raw_xml == tagged.replace(b"<float>0.40000001</float>", b"<float>0.25</float>", 1)
    duplicate = opaque.patch_stop("alpha", 1, position=0)
    assert [s.values[0] for s in duplicate.alpha_stops[:2]] == [0, 0]
    color = opaque.patch_stop("color", 10, midpoint=0.75)
    assert color.color_stops[10].values[1] == 0.75 and color.color_stops[10].values[5] == 1
    assert color.alpha_stops[0].values == opaque.alpha_stops[0].values
    bad_xml = (
        (tagged.replace(b"version='4'", b"version='9'"), "prop.map version"),
        (tagged.replace(b">3</int>", b">4</int>", 1), "count"),
        (tagged.replace(b"Stop-1</key>", b"Stop-0</key>", 1), "duplicate"),
        (tagged.replace(b"<float>0.5</float>", b"<float>NaN</float>", 1), "float token"),
        (tagged.replace(b"<float>0.5</float>", b"<float>1e999</float>", 1), "Non-finite"),
        (tagged[:-12], "Malformed"),
        (tagged.replace(b"unknown", b"\xff"), "Malformed UTF-8"),
        (b"<!DOCTYPE prop.map SYSTEM 'unused.dtd'><prop.map/>", "DTD"),
        (b"<a>" * 33 + b"</a>" * 33, "structural"),
        (b" " * (MAX_XML_BYTES + 1), "size"),
    )
    for raw, message in bad_xml:
        rejects(lambda: parse_gradient_xml(raw), message)
    rejects(lambda: opaque.patch_stop("alpha", 1, opacity=float("nan")), "Unsupported")
    rejects(lambda: opaque.patch_stop("color", 0, trailing=0), "Unsupported")

    with TemporaryDirectory() as tmp:
        bad = Path(tmp) / "malformed.aep"
        data = (folder / "keyed.aep").read_bytes()
        bad.write_bytes(data[: len(data) // 2])
        rejects(lambda: read_aep_gradients(bad), "root length")
        scope = data.index(b"lhd3", keyed["fill"].offset)
        broken = bytearray(data)
        struct.pack_into(">I", broken, scope + 16, 3)
        bad.write_bytes(broken)
        rejects(lambda: read_aep_gradients(bad), "count or record size")
        values = data.index(b"GCky", keyed["fill"].offset)
        broken = bytearray(data)
        offset = data.index(b"Utf8", values)
        broken[offset:offset + 4] = b"free"
        bad.write_bytes(broken)
        rejects(lambda: read_aep_gradients(bad), "GCky value count")
    print("PASS malformed UTF-8/XML/RIFX rejection, byte-preserving edits, and duplicate stop positions")


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
