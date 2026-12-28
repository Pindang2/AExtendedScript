"""Validate WIC output with an independent stdlib-only PNG decoder."""
import struct
import sys
import zlib
from pathlib import Path

data = Path(sys.argv[1]).read_bytes()
assert data[:8] == b'\x89PNG\r\n\x1a\n'
position = 8
compressed = bytearray()
while position < len(data):
    size = struct.unpack_from('>I', data, position)[0]
    kind = data[position + 4:position + 8]
    payload = data[position + 8:position + 8 + size]
    crc = struct.unpack_from('>I', data, position + 8 + size)[0]
    assert zlib.crc32(kind + payload) & 0xffffffff == crc
    if kind == b'IHDR':
        width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', payload)
        assert (width, height, depth, color, compression, filtering, interlace) == (3, 2, 8, 6, 0, 0, 0)
    elif kind == b'IDAT':
        compressed.extend(payload)
    elif kind == b'IEND':
        break
    position += 12 + size


def paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    return a if pa <= pb and pa <= pc else b if pb <= pc else c


raw = zlib.decompress(compressed)
stride = width * 4
assert len(raw) == (stride + 1) * height
previous = [0] * stride
pixels = []
for y in range(height):
    filter_type = raw[y * (stride + 1)]
    row = list(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
    for x in range(stride):
        a = row[x - 4] if x >= 4 else 0
        b = previous[x]
        c = previous[x - 4] if x >= 4 else 0
        assert 0 <= filter_type <= 4
        row[x] = (row[x] + [0, a, b, (a + b) // 2, paeth(a, b, c)][filter_type]) & 255
    pixels.extend(row)
    previous = row
assert pixels == [255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0,
                  3, 17, 201, 64, 255, 255, 255, 255, 0, 0, 0, 0], pixels
print('Independent PNG decode: CRC, RGBA8, channel order and straight alpha passed')
