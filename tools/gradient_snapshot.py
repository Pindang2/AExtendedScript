"""Read Gradient Color Data from an explicit RIFX/Egg! After Effects snapshot."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import struct
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterator
from xml.parsers import expat

MAX_XML_BYTES = 512 * 1024
MAX_AEP_BYTES = 256 * 1024 * 1024
_NUMBER = re.compile(rb"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
_TARGETS = {
    ("ADBE Vector Graphic - G-Fill", "ADBE Vector Grad Colors"): "fill",
    ("ADBE Vector Graphic - G-Stroke", "ADBE Vector Grad Colors"): "stroke",
    ("gradientFill/enabled", "gradientFill/gradient"): "overlay",
    ("innerGlow/enabled", "innerGlow/gradient"): "inner",
    ("outerGlow/enabled", "outerGlow/gradient"): "outer",
}


class GradientError(ValueError):
    """The snapshot or its gradient data does not match the supported format."""


@dataclass
class _Element:
    tag: str
    attributes: dict[str, str]
    start: int
    end: int = 0
    children: list[_Element] = field(default_factory=list)
    text: list[str] = field(default_factory=list)


def _parse_xml(raw: bytes) -> _Element:
    if not raw or len(raw) > MAX_XML_BYTES:
        raise GradientError("Gradient XML size is outside the supported range")
    parser = expat.ParserCreate(encoding="UTF-8")
    stack: list[_Element] = []
    root: _Element | None = None
    count = 0

    def start(tag: str, attributes: dict[str, str]) -> None:
        nonlocal root, count
        count += 1
        if len(stack) >= 32 or count > 32_768:
            raise GradientError("Gradient XML exceeds the structural limits")
        node = _Element(tag, attributes, parser.CurrentByteIndex)
        if stack:
            stack[-1].children.append(node)
        else:
            root = node
        stack.append(node)

    def end(_tag: str) -> None:
        stack.pop().end = parser.CurrentByteIndex

    def text(value: str) -> None:
        if stack:
            stack[-1].text.append(value)

    def reject_entities(*_args: object) -> None:
        raise GradientError("Gradient XML does not allow DTDs or entities")

    parser.StartElementHandler = start
    parser.EndElementHandler = end
    parser.CharacterDataHandler = text
    parser.StartDoctypeDeclHandler = reject_entities
    parser.ExternalEntityRefHandler = reject_entities
    try:
        raw.decode("utf-8", errors="strict")
        parser.Parse(raw, True)
    except (UnicodeError, expat.ExpatError) as error:
        raise GradientError(f"Malformed UTF-8 gradient XML: {error}") from error
    if root is None:
        raise GradientError("Missing XML root")
    return root


def _one(nodes: list[_Element], tag: str) -> _Element:
    matches = [node for node in nodes if node.tag == tag]
    if len(matches) != 1:
        raise GradientError(f"Expected one XML {tag}")
    return matches[0]


def _text(node: _Element) -> str:
    if node.children:
        raise GradientError(f"Expected a text-only XML {node.tag}")
    return "".join(node.text).strip()


def _pairs(node: _Element) -> dict[str, _Element]:
    if node.tag != "prop.list":
        raise GradientError("Expected an XML prop.list")
    pairs = {}
    for pair in node.children:
        if pair.tag != "prop.pair":
            continue
        if len(pair.children) != 2 or pair.children[0].tag != "key":
            raise GradientError("Invalid gradient XML key/value pair")
        name = _text(pair.children[0])
        if not name or name in pairs:
            raise GradientError("Missing or duplicate gradient XML key")
        pairs[name] = pair.children[1]
    return pairs


@dataclass(frozen=True)
class Stop:
    index: int
    values: tuple[float, ...]
    _spans: tuple[tuple[int, int], ...]


@dataclass(frozen=True)
class Gradient:
    raw_xml: bytes
    color_stops: tuple[Stop, ...]
    alpha_stops: tuple[Stop, ...]

    def logical(self) -> dict:
        return {
            "colorStops": [
                {"position": stop.values[0], "midpoint": stop.values[1], "color": list(stop.values[2:5])}
                for stop in self.color_stops
            ],
            "alphaStops": [
                {"position": stop.values[0], "midpoint": stop.values[1], "opacity": stop.values[2]}
                for stop in self.alpha_stops
            ],
        }

    def patch_stop(self, family: str, index: int, **fields: float) -> Gradient:
        """Patch observed float fields in an XML copy, preserving all other bytes."""
        if family == "color":
            stops = self.color_stops
            names = ("position", "midpoint", "red", "green", "blue")
        elif family == "alpha":
            stops = self.alpha_stops
            names = ("position", "midpoint", "opacity")
        else:
            raise GradientError("Expected a color or alpha stop")
        if type(index) is not int or not 0 <= index < len(stops):
            raise GradientError("Gradient stop index is outside the stored list")
        raw = self.raw_xml
        changes = []
        for name, value in fields.items():
            if name not in names or type(value) not in (int, float) or not 0 <= value <= 1:
                raise GradientError(f"Unsupported gradient edit: {name}")
            column = names.index(name)
            if value == stops[index].values[column]:
                continue
            start, end = stops[index]._spans[column]
            if raw[start:start + 7] != b"<float>" or not _NUMBER.fullmatch(raw[start + 7:end]):
                raise GradientError("Cannot safely replace the XML float token")
            rounded = struct.unpack("<f", struct.pack("<f", value))[0]
            changes.append((start + 7, end, format(rounded, ".9g").encode("ascii")))
        for start, end, replacement in sorted(changes, reverse=True):
            raw = raw[:start] + replacement + raw[end:]
        return parse_gradient_xml(raw) if changes else self


def _stops(node: _Element, color: bool) -> tuple[Stop, ...]:
    parts = _pairs(node)
    size = parts["Stops Size"]
    size_text = _text(size)
    if size.tag != "int" or not re.fullmatch(r"[0-9]{1,5}", size_text):
        raise GradientError("Invalid Stops Size")
    count = int(size_text)
    lists = _pairs(parts["Stops List"])
    records = {key: value for key, value in lists.items() if key.startswith("Stop-")}
    if count < 1 or len(records) != count or any(f"Stop-{i}" not in records for i in range(count)):
        raise GradientError("Stop-N indices or count do not match Stops Size")
    field_name = "Stops Color" if color else "Stops Alpha"
    result = []
    for index in range(count):
        array = _pairs(records[f"Stop-{index}"])[field_name]
        numbers = [value for value in array.children if value.tag == "float"]
        if array.tag != "array" or len(numbers) != (6 if color else 3):
            raise GradientError("Invalid gradient stop float array")
        text = [_text(number).encode("utf-8") for number in numbers]
        if not all(_NUMBER.fullmatch(token) for token in text):
            raise GradientError("Invalid gradient float token")
        values = tuple(float(token) for token in text)
        if not all(math.isfinite(value) for value in values):
            raise GradientError("Non-finite gradient float")
        spans = tuple((number.start, number.end) for number in numbers)
        result.append(Stop(index, values, spans))
    return tuple(result)


def parse_gradient_xml(raw: bytes) -> Gradient:
    root = _parse_xml(raw)
    if root.tag != "prop.map" or root.attributes.get("version") != "4":
        raise GradientError("Unsupported gradient prop.map version")
    try:
        pairs = _pairs(_one(root.children, "prop.list"))
        version = pairs["Gradient Colors"]
        if version.tag != "string" or _text(version) != "1.0":
            raise GradientError("Unsupported Gradient Colors version")
        parts = _pairs(pairs["Gradient Color Data"])
        return Gradient(raw, _stops(parts["Color Stops"], True), _stops(parts["Alpha Stops"], False))
    except KeyError as error:
        raise GradientError(f"Missing gradient XML field {error.args[0]}") from error


@dataclass(frozen=True)
class _Chunk:
    tag: bytes
    subtype: bytes | None
    offset: int
    start: int
    end: int


def _chunks(data: bytes, start: int, end: int) -> Iterator[_Chunk]:
    while start < end:
        if end - start < 8:
            raise GradientError(f"Truncated chunk header at {start}")
        tag, size = struct.unpack_from(">4sI", data, start)
        body = start + 8
        stop = body + size
        if stop + size % 2 > end or (tag == b"LIST" and size < 4):
            raise GradientError(f"Invalid {tag!r} length at {start}")
        subtype = data[body:body + 4] if tag == b"LIST" else None
        yield _Chunk(tag, subtype, start, body + (4 if subtype is not None else 0), stop)
        start = stop + size % 2


@dataclass(frozen=True)
class GradientTrack:
    target: str
    path: tuple[str, ...]
    offset: int
    samples: tuple[Gradient, ...]
    key_ticks: tuple[int, ...]
    timebase: int


def _read_track(data: bytes, chunk: _Chunk, target: str, path: tuple[str, ...]) -> GradientTrack:
    def children(parent: _Chunk) -> list[_Chunk]:
        return list(_chunks(data, parent.start, parent.end))

    def unique(nodes: list[_Chunk], name: bytes) -> _Chunk:
        matches = [node for node in nodes if (node.subtype or node.tag) == name]
        if len(matches) != 1:
            raise GradientError(f"Expected one {name!r} in gradient track at {chunk.offset}")
        return matches[0]

    def payload(node: _Chunk) -> bytes:
        return data[node.start:node.end]

    groups = children(chunk)
    stream = children(unique(groups, b"tdbs"))
    metadata = payload(unique(stream, b"tdb4"))
    if len(metadata) != 124 or metadata[:2] != b"\xdb\x99" or metadata[0x44] not in (0, 1):
        raise GradientError("Unsupported gradient tdb4 layout")
    timebase = int.from_bytes(metadata[12:16], "big")
    if not timebase:
        raise GradientError("Gradient stream has no timebase")
    ticks = ()
    if metadata[0x44]:
        keys = children(unique(stream, b"list"))
        header = payload(unique(keys, b"lhd3"))
        records = unique(keys, b"ldat")
        if len(header) != 52 or header[:4] != b"\x00\xd0\x0b\xee":
            raise GradientError("Unsupported gradient key list header")
        count, _blocks, size, kind = struct.unpack_from(">4I", header, 8)
        if not count or size != 64 or kind != 4 or count * size != records.end - records.start:
            raise GradientError("Gradient key count or record size mismatch")
        ticks = tuple(struct.unpack_from(">i", data, records.start + index * size)[0] for index in range(count))
        if any(a >= b for a, b in zip(ticks, ticks[1:])):
            raise GradientError("Gradient key times are not strictly ordered")
    elif payload(unique(stream, b"cdat")) != b"\x00" * 4:
        raise GradientError("Unsupported static gradient placeholder")
    values = [node for node in children(unique(groups, b"GCky")) if node.tag == b"Utf8"]
    if len(values) != (len(ticks) or 1):
        raise GradientError("Gradient GCky value count does not match the stream")
    return GradientTrack(target, path, chunk.offset, tuple(parse_gradient_xml(payload(v)) for v in values),
                         ticks, timebase)


def read_aep_gradients(filename: Path) -> tuple[GradientTrack, ...]:
    with filename.open("rb") as source:
        data = source.read(MAX_AEP_BYTES + 1)
    if len(data) > MAX_AEP_BYTES:
        raise GradientError("AEP snapshot exceeds the supported size")
    if len(data) < 12 or data[:4] != b"RIFX" or data[8:12] != b"Egg!":
        raise GradientError("Expected a RIFX/Egg! AEP snapshot")
    end = 8 + int.from_bytes(data[4:8], "big")
    if not 12 <= end <= len(data):
        raise GradientError("Invalid AEP root length")

    def walk(start: int, stop: int, names: tuple[str, ...], depth: int) -> Iterator[GradientTrack]:
        if depth > 48:
            raise GradientError("AEP snapshot exceeds the supported nesting")
        match = None
        for chunk in _chunks(data, start, stop):
            if chunk.tag == b"tdmn":
                if chunk.end - chunk.start > 1024:
                    raise GradientError("Invalid property Match Name length")
                match = data[chunk.start:chunk.end].partition(b"\0")[0].decode("utf-8", errors="replace")
            elif chunk.subtype == b"GCst":
                target = _TARGETS.get((names[-1], match)) if names else None
                shape = target in ("fill", "stroke") and "ADBE Root Vectors Group" in names
                style = target in ("overlay", "inner", "outer") and names[-2:-1] == ("ADBE Layer Styles",)
                if shape or style:
                    yield _read_track(data, chunk, target, names + (match,))
                match = None
            elif chunk.subtype is not None:
                path = names + (match,) if chunk.subtype == b"tdgp" and match else names
                yield from walk(chunk.start, chunk.end, path, depth + 1)
                match = None

    return tuple(walk(12, end, (), 0))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    args = parser.parse_args()
    tracks = read_aep_gradients(args.snapshot)
    print(json.dumps({
        "source": "aepSnapshot",
        "tracks": [
            {"target": track.target, "path": track.path, "offset": track.offset,
             "keyTicks": track.key_ticks, "timebase": track.timebase,
             "samples": [{"sha256": hashlib.sha256(sample.raw_xml).hexdigest(), "value": sample.logical()}
                         for sample in track.samples]}
            for track in tracks
        ]
    }, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
