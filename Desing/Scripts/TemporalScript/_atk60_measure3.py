import bpy, os, sys
from mathutils import Vector

DESING = r"C:\00_Tandem2026\Desing"
STL = os.path.join(DESING, "Content", "DesignTools", "Stl", "ATK60")
NEW = os.path.join(DESING, "Content", "DesignTools", "Atk-60NewGeneration", "STL")

def resolve(code, fen=False):
    name = code + ("_F.stl" if fen else ".stl")
    for d in (STL, NEW):
        p = os.path.join(d, name)
        if os.path.isfile(p):
            return p
    return None

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.wm.stl_import(filepath=path)
    return [o for o in bpy.data.objects if o not in before][0]

def bb(obj):
    cs = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(c.x for c in cs), min(c.y for c in cs), min(c.z for c in cs)))
    mx = Vector((max(c.x for c in cs), max(c.y for c in cs), max(c.z for c in cs)))
    return mn, mx

def report(code):
    fp, fenp = resolve(code, False), resolve(code, True)
    if not fp or not fenp:
        print("MISSING", code); return
    clear(); f = imp(fp); fmn, fmx = bb(f)
    clear(); p = imp(fenp); pmn, pmx = bb(p)
    print("====", code, "====")
    print("  FRAME mm  X[%.1f..%.1f]=%.1f  Y[%.1f..%.1f]=%.1f  Z[%.1f..%.1f]=%.1f" % (
        fmn.x*1000, fmx.x*1000, (fmx.x-fmn.x)*1000,
        fmn.y*1000, fmx.y*1000, (fmx.y-fmn.y)*1000,
        fmn.z*1000, fmx.z*1000, (fmx.z-fmn.z)*1000))
    print("  FENOL mm  X[%.1f..%.1f]=%.1f  Y[%.1f..%.1f]=%.1f  Z[%.1f..%.1f]=%.1f" % (
        pmn.x*1000, pmx.x*1000, (pmx.x-pmn.x)*1000,
        pmn.y*1000, pmx.y*1000, (pmx.y-pmn.y)*1000,
        pmn.z*1000, pmx.z*1000, (pmx.z-pmn.z)*1000))
    print("  delta_mm  dXmin=%.1f dXmax=%.1f  dYmin=%.1f dYmax=%.1f  dZmin=%.1f dZmax=%.1f" % (
        (pmn.x-fmn.x)*1000, (pmx.x-fmx.x)*1000,
        (pmn.y-fmn.y)*1000, (pmx.y-fmx.y)*1000,
        (pmn.z-fmn.z)*1000, (pmx.z-fmx.z)*1000))

for c in ["27904209","27754219","27104219","27304205","E27004210"]:
    report(c)
