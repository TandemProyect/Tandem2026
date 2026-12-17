# -*- coding: utf-8 -*-
"""BBox de STL ASCII o binario. Uso: python _stl_bbox.py path.stl [path2...]"""
from __future__ import print_function
import struct
import sys
import os


def bbox_ascii(data):
    import re
    minv = [1e30, 1e30, 1e30]
    maxv = [-1e30, -1e30, -1e30]
    n = 0
    for m in re.finditer(br"vertex\s+([eE0-9+\-\.]+)\s+([eE0-9+\-\.]+)\s+([eE0-9+\-\.]+)", data):
        p = [float(m.group(i)) for i in (1, 2, 3)]
        n += 1
        for i in range(3):
            if p[i] < minv[i]:
                minv[i] = p[i]
            if p[i] > maxv[i]:
                maxv[i] = p[i]
    return n, minv, maxv


def bbox_binary(data):
    if len(data) < 84:
        return 0, None, None
    count = struct.unpack_from("<I", data, 80)[0]
    minv = [1e30, 1e30, 1e30]
    maxv = [-1e30, -1e30, -1e30]
    off = 84
    for _ in range(count):
        if off + 50 > len(data):
            break
        # normal 3f + 3 verts 9f + attr 2
        vals = struct.unpack_from("<12fH", data, off)
        off += 50
        for vi in range(3):
            p = vals[3 + vi * 3 : 6 + vi * 3]
            for i in range(3):
                if p[i] < minv[i]:
                    minv[i] = p[i]
                if p[i] > maxv[i]:
                    maxv[i] = p[i]
    return count * 3, minv, maxv


def bbox(path):
    with open(path, "rb") as f:
        data = f.read()
    if data[:5].lower() == b"solid" and b"facet" in data[:2000]:
        n, mn, mx = bbox_ascii(data)
    else:
        n, mn, mx = bbox_binary(data)
    return n, mn, mx


def main():
    for path in sys.argv[1:]:
        if not os.path.isfile(path):
            print(path, "MISSING")
            continue
        n, mn, mx = bbox(path)
        if not n:
            print(os.path.basename(path), "empty")
            continue
        # STLs ATK60 suelen estar en metros
        scale = 1000.0
        print(os.path.basename(path), "verts", n)
        print("  min mm", " ".join("%.1f" % (v * scale) for v in mn))
        print("  max mm", " ".join("%.1f" % (v * scale) for v in mx))
        print("  size mm", " ".join("%.1f" % ((mx[i] - mn[i]) * scale) for i in range(3)))
        # Cara del hormigón suele ser min Y o min Z según pieza
        print("  minY mm", "%.2f" % (mn[1] * scale), "minZ mm", "%.2f" % (mn[2] * scale))


if __name__ == "__main__":
    main()
