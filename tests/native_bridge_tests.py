"""Exercise the packaged native bridge ABI outside AE; no SDK calls are possible here."""
import ctypes as c
import json
import re
import struct
from pathlib import Path
import subprocess
import sys


class Value(c.Union):
    _fields_ = [('intval', c.c_long), ('fltval', c.c_double), ('string', c.c_void_p)]


class Tagged(c.Structure):
    if sys.platform == "win32":
        _pack_ = 8
    _fields_ = [('data', Value), ('type', c.c_long), ('filler', c.c_long)]


def pipl_properties(data, offset, endian, magic):
    properties = {}
    for _ in range(5):
        vendor, key, index, size = struct.unpack_from(endian + '4s4sII', data, offset)
        assert vendor == magic and index == 0 and key not in properties
        offset += 16
        properties[key] = data[offset:offset + size]
        offset += (size + 3) & ~3 if endian == ">" else size
    assert offset == len(data)
    return properties


def open_windows_dll(path):
    assert c.sizeof(Tagged) == 16 and Tagged.type.offset == 8 and Tagged.filler.offset == 12
    dll = c.CDLL(str(path))
    kernel = c.WinDLL('kernel32', use_last_error=True)
    kernel.FindResourceW.argtypes = [c.c_void_p, c.c_void_p, c.c_wchar_p]
    kernel.FindResourceW.restype = c.c_void_p
    kernel.LoadResource.argtypes = [c.c_void_p, c.c_void_p]
    kernel.LoadResource.restype = c.c_void_p
    kernel.SizeofResource.argtypes = [c.c_void_p, c.c_void_p]
    kernel.SizeofResource.restype = c.c_uint32
    kernel.LockResource.argtypes = [c.c_void_p]
    kernel.LockResource.restype = c.c_void_p

    def read_resource(resource):
        assert resource, 'Packaged resource is missing'
        return c.string_at(kernel.LockResource(kernel.LoadResource(dll._handle, resource)),
                           kernel.SizeofResource(dll._handle, resource))

    data = read_resource(kernel.FindResourceW(dll._handle, c.c_void_p(16000), 'PiPL'))
    assert struct.unpack_from('<HII', data) == (1, 0, 5)
    props = pipl_properties(data, 10, '<', b'MIB8')
    assert props[b'dnik'] == b'xgEA'
    assert props[b'eman'] == b'\x0fAExtendedScript'
    assert props[b'gtac'] == b'\x0eGeneral Plugin\0'
    assert props[b'4668'].rstrip(b'\0') == b'EntryPointFunc'
    assert struct.unpack('<I', props[b'srev'])[0] == 65536
    kernel.FindResourceW.argtypes = [c.c_void_p, c.c_void_p, c.c_void_p]
    for identifier, filename in ((16001, 'AExtendedScript.jsx'), (16002, 'AppCommand.jsx')):
        resource = kernel.FindResourceW(dll._handle, c.c_void_p(identifier), c.c_void_p(10))
        assert read_resource(resource) == (sources / filename).read_bytes()
    return dll


def open_mac_bundle(path):
    assert c.sizeof(Tagged) == 24 and Tagged.type.offset == 8 and Tagged.filler.offset == 16
    contents = path / 'Contents'
    resources = contents / 'Resources'
    binary = contents / 'MacOS/AExtendedScript'
    subprocess.run(['codesign', '--verify', '--strict', str(path)], check=True)
    assert subprocess.check_output(['lipo', '-archs', str(binary)], text=True).strip() == 'arm64'
    text = subprocess.check_output(['xcrun', 'DeRez', '-useDF', '-only', 'PiPL',
                                    str(resources / 'AExtendedScript.rsrc')], text=True)
    assert "data 'PiPL' (16000)" in text
    data = bytes.fromhex(' '.join(re.findall(r'\$"([0-9A-Fa-f ]+)"', text)))
    assert struct.unpack_from('>II', data) == (0, 5)
    props = pipl_properties(data, 8, '>', b'8BIM')
    assert props[b'kind'] == b'AEgx'
    assert props[b'name'] == b'\x0fAExtendedScript'
    assert props[b'catg'] == b'\x0eGeneral Plugin'
    assert props[b'ma64'] == b'\x0eEntryPointFunc'
    assert struct.unpack('>I', props[b'vers'])[0] == 65536
    for filename in ('AExtendedScript.jsx', 'AppCommand.jsx'):
        assert (resources / filename).read_bytes() == (sources / filename).read_bytes()
    return c.CDLL(str(binary))


sources = Path(__file__).resolve().parents[1] / 'scripts'
target = Path(sys.argv[1]).resolve()
if sys.platform == 'darwin':
    dll = open_mac_bundle(target)
elif sys.platform == 'win32':
    dll = open_windows_dll(target)
else:
    raise SystemExit('Native bridge tests require Windows x64 or macOS arm64')
assert dll.EntryPointFunc
dll.ESGetVersion.restype = c.c_long
dll.ESInitialize.argtypes = [c.c_void_p, c.c_long]
dll.ESInitialize.restype = c.c_char_p
dll.ESFreeMem.argtypes = [c.c_void_p]
dll.ESFreeMem.restype = None
dll.ESTerminate.restype = None
assert dll.ESInitialize(None, 0) == (b'getCurrentCompView,storeCurrentCompView,getLastError,isReady,getStartupStatus,'
                                    b'getMostRecentlyUsedCompId,compTimelineDisplay,inspectCustomValue,accessCurves,accessLevels,accessHueSaturation,'
                                    b'inspectEffectParameter,probeGradient')
assert dll.ESGetVersion() == 0x000901
for name in ('getCurrentCompView', 'storeCurrentCompView', 'getLastError', 'isReady', 'getStartupStatus',
             'getMostRecentlyUsedCompId', 'compTimelineDisplay', 'inspectCustomValue', 'accessCurves',
             'accessLevels', 'accessHueSaturation', 'inspectEffectParameter', 'probeGradient'):
    function = getattr(dll, name)
    function.argtypes = [c.POINTER(Tagged), c.c_long, c.POINTER(Tagged)]
    function.restype = c.c_long


def call(name, *args):
    argv = (Tagged * len(args))()
    buffers = []
    for i, value in enumerate(args):
        if isinstance(value, bool):
            argv[i].type, argv[i].data.intval = 2, int(value)
        else:
            buffers.append(c.create_string_buffer(value.encode('utf8')))
            argv[i].type, argv[i].data.string = 4, c.cast(buffers[-1], c.c_void_p).value
    result = Tagged()
    error = getattr(dll, name)(argv if args else None, len(args), c.byref(result))
    assert error == 0, (name, error)
    if result.type == 4:
        try:
            return c.string_at(result.data.string).decode('utf8')
        finally:
            dll.ESFreeMem(result.data.string)
    assert result.type == 2
    return bool(result.data.intval)


assert call('isReady') is False
assert json.loads(call('getStartupStatus')) == {'state': 'uninitialized', 'attempts': 0, 'err': ''}
for _ in range(100):
    assert call('getCurrentCompView') == ''
    assert 'AEGP is not initialized' in call('getLastError')
    result = json.loads(call('storeCurrentCompView', 'C:/한글/test.png', True))
    assert result['success'] is False and result['path'] == ''
    assert 'AEGP is not initialized' in result['err']
assert dll.getCurrentCompView(None, 1, c.byref(Tagged())) == 20
assert dll.getCurrentCompView(None, 0, None) == 20
assert dll.storeCurrentCompView(None, 0, c.byref(Tagged())) == 20
assert call('getMostRecentlyUsedCompId') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert call('compTimelineDisplay', '42', 'layerNames', False) == ''
assert 'AEGP is not initialized' in call('getLastError')
assert dll.compTimelineDisplay(None, 3, c.byref(Tagged())) == 20
bad_id = (Tagged * 2)()
for index, value in enumerate((b'2147483648', b'blendModes')):
    bad_id[index].type = 4
    bad_id[index].data.string = c.cast(c.c_char_p(value), c.c_void_p).value
assert dll.compTimelineDisplay(bad_id, 2, c.byref(Tagged())) == 20
assert call('inspectCustomValue', '12', '54', '0', 'ADBE CurvesCustom', 'ADBE CurvesCustom-0001', '') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert dll.inspectCustomValue(None, 6, c.byref(Tagged())) == 20
assert dll.inspectEffectParameter(None, 5, c.byref(Tagged())) == 20
assert call('inspectEffectParameter', '12', '54', '0', 'ADBE Slider Control', 'ADBE Slider Control-0001') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert dll.probeGradient(None, 4, c.byref(Tagged())) == 20
gradient = '0:ADBE Root Vectors Group|2:ADBE Vector Graphic - G-Fill|0:ADBE Vector Grad Colors'
assert call('probeGradient', '12', '54', gradient, '100000') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert call('probeGradient', '12', '54', gradient + '|', '').startswith('!INVALID_ARGUMENT|')
assert call('probeGradient', '12', '54', gradient.replace('2:', '-1:'), '').startswith('!INVALID_ARGUMENT|')
assert call('probeGradient', '12', '54', gradient.replace('G-Fill', 'Fill'), '').startswith('!UNSUPPORTED_PROPERTY|')
assert call('accessCurves', '12', '54', '0', '2', '', '0', '0,0;255,255') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert call('accessCurves', '12', '54', '0', '2', '', '0', '0,0;').startswith('!INVALID_ARGUMENT|')
assert dll.accessCurves(None, 7, c.byref(Tagged())) == 20
assert call('accessLevels', '12', '54', '0', '2', '', '0', ',,2,,') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert call('accessLevels', '12', '54', '0', '2', '', '0', ',,2,').startswith('!INVALID_ARGUMENT|')
assert call('accessLevels', '12', '54', '0', '2', '', '0', ',,,,').startswith('!INVALID_ARGUMENT|')
assert dll.accessLevels(None, 7, c.byref(Tagged())) == 20
assert call('accessHueSaturation', '12', '54', '0', '2', '', '6', '-35,,,340,355,5,20') == ''
assert 'AEGP is not initialized' in call('getLastError')
assert call('accessHueSaturation', '12', '54', '0', '2', '', '7', '-35,,,,,,').startswith('!INVALID_ARGUMENT|')
assert call('accessHueSaturation', '12', '54', '0', '2', '', '1', '1.5,,,,,,').startswith('!INVALID_ARGUMENT|')
assert dll.accessHueSaturation(None, 7, c.byref(Tagged())) == 20
for effect, segments in (
    ('accessCurves', ['0,0;255,255'] * 5),
    ('accessLevels', ['0,1,1,0,1'] * 5),
    ('accessHueSaturation', ['0,0,0,,,,'] + ['0,0,0,340,355,5,20'] * 6),
):
    prefix = ('12', '54', '0', '6', '100000', 'all')
    assert call(effect, *prefix, '/'.join(segments)) == ''
    assert 'AEGP is not initialized' in call('getLastError')
    for malformed in (segments[:-1], segments + [segments[0]], segments[:-1] + ['invalid']):
        assert call(effect, *prefix, '/'.join(malformed)).startswith('!INVALID_ARGUMENT|')
dll.ESTerminate()
assert call('isReady') is False
print('Native bridge: embedded JSX bytes, PiPL, ABI, diagnostics and 100 no-host error cycles passed')
