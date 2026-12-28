"""Compare copied live handles with a generated AE project's aRbp chunks."""
import base64
import hashlib
import struct
import sys
from pathlib import Path


def chunks(data, start, end, parent=b""):
    position = start
    while position + 8 <= end:
        tag, size = struct.unpack_from(">4sI", data, position)
        payload = position + 8
        stop = payload + size
        if stop > end:
            raise ValueError(f"Truncated {tag!r} chunk at {position}")
        if tag in (b"RIFX", b"LIST"):
            if size < 4:
                raise ValueError(f"Missing list type at {position}")
            yield from chunks(data, payload + 4, stop, data[payload:payload + 4])
        elif tag == b"aRbp" and parent == b"aRbs":
            yield data[payload:stop]
        position = stop + size % 2


def words_big_endian(live, word_size):
    assert len(live) % word_size == 0
    return b"".join(live[i:i + word_size][::-1] for i in range(0, len(live), word_size))


def flattened(live, effect):
    if effect in ("levels", "hue"):
        return words_big_endian(live, 4)
    result = [words_big_endian(live[:4], 2), live[4:1284]]
    for start in range(1284, len(live), 72):
        result.append(words_big_endian(live[start:start + 64], 2))
        result.append(words_big_endian(live[start + 64:start + 72], 4))
    return b"".join(result)


def verify(folder, project_file):
    def raw(label, effect):
        return base64.b64decode((folder / f"{label}-{effect}.b64").read_text(encoding="utf-8-sig"), validate=True)

    project = project_file.read_bytes()
    assert project[:4] == b"RIFX" and project[8:12] == b"Egg!"
    assert 12 <= 8 + struct.unpack_from(">I", project, 4)[0] <= len(project)
    saved_values = set(chunks(project, 0, 8 + struct.unpack_from(">I", project, 4)[0]))
    for effect, size in (("curves", 1644), ("levels", 108), ("hue", 180)):
        default = raw("defaults", effect)
        edited = raw("edited", effect)
        first = raw("keys-key1", effect)
        second = raw("keys-key2", effect)
        assert all(len(value) == size for value in (default, edited, first, second)), effect
        assert default != edited and first != second, effect
        for key, live in enumerate((first, second), start=1):
            assert raw(f"reopened-key{key}", effect) == live, (effect, key, "save/reopen")
            saved = flattened(live, effect)
            assert live != saved and saved in saved_values, (effect, key, "AEP payload comparison")
        print(f"{effect}: {size} bytes, edited, two keys and reopen verified, SHA-256 of key 2 {hashlib.sha256(second).hexdigest()}")

    default_curves = raw("defaults", "curves")
    assert default_curves[4:260] == bytes(range(256))
    assert struct.unpack_from("<I", default_curves, 1348) == (2,)
    assert struct.unpack_from("<I", raw("keys-key1", "curves"), 1348) == (3,)
    assert struct.unpack_from("<I", raw("keys-key2", "curves"), 1348) == (4,)
    duplicate = raw("reopened", "curvesDuplicate")
    assert duplicate == default_curves != raw("reopened-key1", "curves")
    assert flattened(duplicate, "curves") in saved_values
    assert struct.unpack_from("<f", raw("edited", "levels"), 16) == (2.0,)
    assert abs(struct.unpack_from("<f", raw("keys-key2", "levels"), 8)[0] - 64 / 255) < 1e-6
    assert struct.unpack_from("<3i", raw("keys-key2", "hue")) == (-35, -100, 0)
    assert struct.unpack_from("<4i", raw("defaults", "hue"), 12) == (315, 345, 15, 45)
    print("Seven live-to-AEP comparisons passed, including the unaffected duplicate Curves instance.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
