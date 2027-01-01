"""Exercise the actual x64 DLL ABI outside AE; no SDK calls are possible here."""
import ctypes as c
import json
import struct
from pathlib import Path
import sys


class Value(c.Union):
    _fields_ = [('intval', c.c_int32), ('fltval', c.c_double), ('string', c.c_void_p)]


class Tagged(c.Structure):
    _pack_ = 8
    _fields_ = [('data', Value), ('type', c.c_int32), ('filler', c.c_int32)]


assert c.sizeof(Tagged) == 16 and Tagged.type.offset == 8
dll = c.CDLL(str(Path(sys.argv[1]).resolve()))
kernel = c.WinDLL('kernel32', use_last_error=True)
kernel.FindResourceW.argtypes = [c.c_void_p, c.c_void_p, c.c_wchar_p]
kernel.FindResourceW.restype = c.c_void_p
kernel.LoadResource.argtypes = [c.c_void_p, c.c_void_p]
kernel.LoadResource.restype = c.c_void_p
kernel.SizeofResource.argtypes = [c.c_void_p, c.c_void_p]
kernel.SizeofResource.restype = c.c_uint32
kernel.LockResource.argtypes = [c.c_void_p]
kernel.LockResource.restype = c.c_void_p
resource = kernel.FindResourceW(dll._handle, c.c_void_p(16000), 'PiPL')
assert resource, 'AE discovery PiPL resource is missing'
resource_data = c.string_at(kernel.LockResource(kernel.LoadResource(dll._handle, resource)),
                          kernel.SizeofResource(dll._handle, resource))
assert struct.unpack_from('<HII', resource_data) == (1, 0, 5)
offset = 10
properties = {}
for _ in range(5):
    vendor, key, index, size = struct.unpack_from('<4s4sII', resource_data, offset)
    assert vendor == b'MIB8' and index == 0
    offset += 16
    properties[key] = resource_data[offset:offset + size]
    offset += size
assert offset == len(resource_data)
assert properties[b'dnik'] == b'xgEA'
assert properties[b'eman'] == b'\x0fAExtendedScript'
assert properties[b'gtac'] == b'\x0eGeneral Plugin\0'
assert properties[b'4668'].rstrip(b'\0') == b'EntryPointFunc'
assert struct.unpack('<I', properties[b'srev'])[0] == 65536
kernel.FindResourceW.argtypes = [c.c_void_p, c.c_void_p, c.c_void_p]
for identifier, filename in ((16001, 'AExtendedScript.jsx'), (16002, 'AppCommand.jsx')):
    wrapper_resource = kernel.FindResourceW(dll._handle, c.c_void_p(identifier), c.c_void_p(10))
    assert wrapper_resource, f'Embedded JSX RCDATA is missing: {filename}'
    wrapper_bytes = c.string_at(kernel.LockResource(kernel.LoadResource(dll._handle, wrapper_resource)),
                               kernel.SizeofResource(dll._handle, wrapper_resource))
    assert wrapper_bytes == (Path(__file__).resolve().parents[1] / 'scripts' / filename).read_bytes()
dll.ESInitialize.argtypes = [c.c_void_p, c.c_int32]
dll.ESInitialize.restype = c.c_char_p
dll.ESFreeMem.argtypes = [c.c_void_p]
dll.ESFreeMem.restype = None
dll.ESTerminate.restype = None
assert dll.ESInitialize(None, 0) == (b'getCurrentCompView,storeCurrentCompView,getLastError,isReady,getStartupStatus,'
                                    b'getMostRecentlyUsedCompId,compTimelineDisplay,inspectCustomValue,accessCurves,accessLevels,accessHueSaturation,'
                                    b'inspectEffectParameter,probeGradient,getLayerIdByIndex')
assert dll.ESGetVersion() == 0x000901
for name in ('getCurrentCompView', 'storeCurrentCompView', 'getLastError', 'isReady', 'getStartupStatus',
             'getMostRecentlyUsedCompId', 'compTimelineDisplay', 'inspectCustomValue', 'accessCurves',
             'accessLevels', 'accessHueSaturation', 'inspectEffectParameter', 'probeGradient', 'getLayerIdByIndex'):
    function = getattr(dll, name)
    function.argtypes = [c.POINTER(Tagged), c.c_int32, c.POINTER(Tagged)]
    function.restype = c.c_int32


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
assert dll.getLayerIdByIndex(None, 2, c.byref(Tagged())) == 20
assert dll.getLayerIdByIndex(bad_id, 2, c.byref(Tagged())) == 20
assert call('getLayerIdByIndex', '42', '2') == ''
assert 'AEGP is not initialized' in call('getLastError')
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
