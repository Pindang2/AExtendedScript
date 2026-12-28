"""Verify the assembled Mach-O bundle, resources and LP64 exports without AE."""

import ctypes as c
import json
from pathlib import Path
import re
import struct
import subprocess
import sys


bundle = Path(sys.argv[1]).resolve()
contents = bundle / "Contents"
binary = contents / "MacOS" / "AExtendedScript"
resources = contents / "Resources"
project = Path(__file__).resolve().parents[1]

assert subprocess.check_output(["lipo", "-archs", binary], text=True).strip() == "arm64"
subprocess.run(["codesign", "--verify", "--strict", bundle], check=True)
assert (contents / "PkgInfo").read_bytes() == b"AEgxFXTC"
for filename in ("AppCommand.jsx", "AExtendedScript.jsx"):
    assert (resources / filename).read_bytes() == (project / "scripts" / filename).read_bytes()

rez = subprocess.check_output(
    ["xcrun", "DeRez", "-only", "PiPL", "-useDF", resources / "AExtendedScript.rsrc"],
    text=True,
)
assert "data 'PiPL' (16000)" in rez
data = bytes.fromhex("".join(re.findall(r'\$"([0-9A-Fa-f ]+)"', rez)))
version, count = struct.unpack_from(">II", data)
assert (version, count) == (0, 5)
fields = {}
offset = 8
for _ in range(count):
    vendor, key, index, size = struct.unpack_from(">4s4sII", data, offset)
    assert vendor == b"8BIM" and index == 0 and key not in fields
    offset += 16
    fields[key] = data[offset:offset + size]
    offset += (size + 3) & ~3
assert offset == len(data)
assert fields == {
    b"kind": b"AEgx",
    b"name": b"\x0fAExtendedScript",
    b"catg": b"\x0eGeneral Plugin",
    b"vers": struct.pack(">I", 65536),
    b"ma64": b"\x0eEntryPointFunc",
}


class Value(c.Union):
    _fields_ = [("intval", c.c_long), ("fltval", c.c_double), ("string", c.c_void_p)]


class Tagged(c.Structure):
    _fields_ = [("data", Value), ("type", c.c_long), ("filler", c.c_long)]


assert c.sizeof(Tagged) == 24 and Tagged.type.offset == 8 and Tagged.filler.offset == 16
dll = c.CDLL(str(binary))
assert dll.EntryPointFunc
dll.ESInitialize.argtypes = [c.POINTER(Tagged), c.c_long]
dll.ESInitialize.restype = c.c_char_p
dll.ESGetVersion.restype = c.c_long
dll.ESFreeMem.argtypes = [c.c_void_p]
dll.ESFreeMem.restype = None
dll.ESTerminate.restype = None
expected = (
    "getCurrentCompView,storeCurrentCompView,getLastError,isReady,getStartupStatus,"
    "getMostRecentlyUsedCompId,compTimelineDisplay,inspectCustomValue,accessCurves,accessLevels,"
    "accessHueSaturation,inspectEffectParameter,probeGradient"
)
assert dll.ESInitialize(None, 0).decode() == expected
assert dll.ESGetVersion() == 0x000901
for name in expected.split(","):
    f = getattr(dll, name)
    f.argtypes = [c.POINTER(Tagged), c.c_long, c.POINTER(Tagged)]
    f.restype = c.c_long


def call(name, *args):
    buffers = []
    argv = (Tagged * len(args))()
    for i, value in enumerate(args):
        if isinstance(value, bool):
            argv[i].type, argv[i].data.intval = 2, int(value)
        else:
            buffers.append(c.create_string_buffer(value.encode("utf-8")))
            argv[i].type, argv[i].data.string = 4, c.addressof(buffers[-1])
    out = Tagged()
    assert getattr(dll, name)(argv if args else None, len(args), c.byref(out)) == 0
    if out.type == 2:
        return bool(out.data.intval)
    assert out.type == 4 and out.data.string
    try:
        return c.string_at(out.data.string).decode("utf-8")
    finally:
        dll.ESFreeMem(out.data.string)


assert call("isReady") is False
assert json.loads(call("getStartupStatus")) == {"state": "uninitialized", "attempts": 0, "err": ""}
assert dll.getCurrentCompView(None, 1, c.byref(Tagged())) == 20
assert dll.getCurrentCompView(None, 0, None) == 20
assert dll.storeCurrentCompView(None, 0, c.byref(Tagged())) == 20
for _ in range(100):
    assert call("getCurrentCompView", False) == ""
    assert "AEGP is not initialized" in call("getLastError")
    stored = json.loads(call("storeCurrentCompView", "/tmp/한글 PNG.png", True))
    assert not stored["success"] and not stored["path"] and "AEGP is not initialized" in stored["err"]
    assert call("compTimelineDisplay", "42", "layerNames", False) == ""
    assert "AEGP is not initialized" in call("getLastError")
assert call("accessLevels", "12", "54", "0", "2", "", "0", ",,2.0e0,,") == ""
assert "AEGP is not initialized" in call("getLastError")
for malformed in ("+2", " 2", "2 ", "2tail", "2e", "0x1p0"):
    result = call("accessLevels", "12", "54", "0", "2", "", "0", f",,{malformed},,")
    assert result.startswith("!INVALID_ARGUMENT|"), (malformed, result)
dll.ESTerminate()
print("Mach-O bundle: arm64 PiPL, packaged resources, LP64 exports, argument validation and memory lifecycle passed")
