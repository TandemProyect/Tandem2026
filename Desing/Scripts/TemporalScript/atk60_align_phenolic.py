# -*- coding: utf-8 -*-
"""
Alinea paneles ATK-60 al punto de inserción del 0,90 (27904209).

El 0,90 (GLB Y-up, espesor=Z):
  marco   Z[≈15..135]
  fenólico Z[0..15]
Cara de hormigón en Z=0; el marco está 15 mm detrás.

El 0,75 traía el marco en Z[0..120] (punto de inserción mal):
  al ponerlos juntos el amarillo queda desplazado y el fenólico
  parece hacia adentro respecto al vecino.

Estrategia:
  1) Separar por material si hace falta
  2) Trasladar MARCO + FENÓLICO para que frame_zmin = 15 mm
  3) Ajustar solo el fenólico a Z[0..15] e insets XY como el 0,90
  4) Bakear transforms al exportar

  blender -b -P atk60_align_phenolic.py -- --measure
  blender -b -P atk60_align_phenolic.py -- --fix
"""
from __future__ import print_function
import os
import shutil
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DESING = os.path.abspath(os.path.join(HERE, "..", ".."))
GLB_DIR = os.path.join(DESING, "Content", "DesignTools", "Atk-60NewGeneration", "GLB")
STL_DIR = os.path.join(DESING, "Content", "DesignTools", "Stl", "ATK60")
NEW_STL = os.path.join(DESING, "Content", "DesignTools", "Atk-60NewGeneration", "STL")

REF = "27904209"
PHENOLIC_THICK_M = 0.015
TOL_MM = 1.2
BAK_SUFFIX = ".bak_before_align4"

FLAT = [
    "27754219",
    "27104219",
    "24754224",
    "12754120",
    "27304205",
    "24304244",
    "12304211",
    "27604207",
    "27454206",
    "24904240",
    "24604242",
    "24454243",
    "12904215",
    "12604213",
    "12454212",
]


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for b in list(coll):
            try:
                coll.remove(b)
            except Exception:
                pass


def bb(obj):
    cs = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(c.x for c in cs), min(c.y for c in cs), min(c.z for c in cs)))
    mx = Vector((max(c.x for c in cs), max(c.y for c in cs), max(c.z for c in cs)))
    return mn, mx


def tag_of(obj):
    t = (obj.name or "").lower()
    if obj.data:
        t += " " + (obj.data.name or "").lower()
    for s in obj.material_slots:
        if s.material and s.material.name:
            t += " " + s.material.name.lower()
    return t


def mat_is_phenolic(name):
    t = (name or "").lower()
    return any(k in t for k in ("fenol", "phenol", "fondo", "tablero", "ply", "madera", "infill"))


def mat_is_frame(name):
    t = (name or "").lower()
    return any(k in t for k in ("estruct", "struct", "frame", "marco", "bastidor", "perfil"))


def is_phenolic_obj(obj):
    t = tag_of(obj)
    return any(k in t for k in ("fenol", "phenol", "fondo", "tablero", "ply", "madera", "infill"))


def is_frame_obj(obj):
    t = tag_of(obj)
    return any(k in t for k in ("estruct", "struct", "frame", "marco", "bastidor", "perfil"))


def import_glb(path):
    clear()
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before and o.type == "MESH"]


def separate_by_material(meshes):
    out = list(meshes)
    for obj in list(meshes):
        if not obj.data or len(obj.material_slots) < 2:
            continue
        names = [(s.material.name if s.material else "") for s in obj.material_slots]
        if not (any(mat_is_phenolic(n) for n in names) and any(mat_is_frame(n) for n in names)):
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.separate(type="MATERIAL")
        bpy.ops.object.mode_set(mode="OBJECT")
        out = [o for o in bpy.data.objects if o.type == "MESH"]
    return out


def split_parts(meshes):
    meshes = separate_by_material(meshes)
    ph = [o for o in meshes if is_phenolic_obj(o)]
    fr = [o for o in meshes if is_frame_obj(o) and o not in ph]
    if ph and fr:
        return ph, fr, meshes
    scored = []
    for o in meshes:
        mn, mx = bb(o)
        thin = min(mx.x - mn.x, mx.y - mn.y, mx.z - mn.z)
        scored.append((thin, o))
    scored.sort(key=lambda t: t[0])
    if len(scored) >= 2 and scored[0][0] < 0.04:
        return [scored[0][1]], [scored[-1][1]], meshes
    return [], [], meshes


def union_bb(objs):
    mns, mxs = [], []
    for o in objs:
        mn, mx = bb(o)
        mns.append(mn)
        mxs.append(mx)
    mn = Vector((min(v.x for v in mns), min(v.y for v in mns), min(v.z for v in mns)))
    mx = Vector((max(v.x for v in mxs), max(v.y for v in mxs), max(v.z for v in mxs)))
    return mn, mx


def detect_thick_axis(fr, ph):
    fmn, fmx = union_bb(fr)
    pmn, pmx = union_bb(ph)
    fex = (fmx.x - fmn.x, fmx.y - fmn.y, fmx.z - fmn.z)
    pex = (pmx.x - pmn.x, pmx.y - pmn.y, pmx.z - pmn.z)
    best = None
    for axis in range(3):
        if pex[axis] < 0.05 and fex[axis] > 0.06:
            score = abs(pex[axis] - 0.015) + abs(fex[axis] - 0.120)
            if best is None or score < best[0]:
                best = (score, axis)
    if best:
        return best[1]
    return min(range(3), key=lambda i: pex[i])


def load_parts(path):
    return split_parts(import_glb(path))


def measure_glb(code):
    path = os.path.join(GLB_DIR, code + ".glb")
    if not os.path.isfile(path):
        return None
    ph, fr, allm = load_parts(path)
    if not ph or not fr:
        return {"code": code, "error": "no-split", "n": len(allm)}
    axis = detect_thick_axis(fr, ph)
    fmn, fmx = union_bb(fr)
    pmn, pmx = union_bb(ph)
    # Tras import Blender: hormigón hacia +eje (fen_max / frame_max del 0,90)
    # 0,90: fen[-15..0] frame[-135..-15] → frame_max≈-15, fen_max≈0, over≈+15
    over = (pmx[axis] - fmx[axis]) * 1000.0
    # Punto de inserción: frame_max debe ser ≈ -15 mm (como 0,90)
    frame_face = fmx[axis] * 1000.0
    fen_face = pmx[axis] * 1000.0
    other = [i for i in range(3) if i != axis]
    a, b = other
    ok = (
        abs(over - 15.0) < TOL_MM
        and abs(frame_face - (-15.0)) < TOL_MM
        and abs(fen_face) < TOL_MM
    )
    return {
        "code": code,
        "ok": ok,
        "axis": "XYZ"[axis],
        "thick_axis": axis,
        "over_mm": over,
        "frame_face_mm": frame_face,
        "fen_face_mm": fen_face,
        "fen": (pmn[axis] * 1000, pmx[axis] * 1000),
        "frame": (fmn[axis] * 1000, fmx[axis] * 1000),
        "inset_amin": (pmn[a] - fmn[a]) * 1000,
        "inset_amax": (fmx[a] - pmx[a]) * 1000,
        "inset_bmin": (pmn[b] - fmn[b]) * 1000,
        "inset_bmax": (fmx[b] - pmx[b]) * 1000,
        "fmn": fmn,
        "fmx": fmx,
        "pmn": pmn,
        "pmx": pmx,
    }


def print_m(r):
    if not r:
        print("MISSING")
        return
    if r.get("error"):
        print(r["code"], r["error"])
        return
    flag = "OK" if r["ok"] else "MAL"
    print(
        "%s %s axis=%s over=%.1f frameFace=%.1f fenFace=%.1f fen[%.1f..%.1f] frame[%.1f..%.1f] insetA[%.1f..%.1f] insetB[%.1f..%.1f]"
        % (
            r["code"],
            flag,
            r["axis"],
            r["over_mm"],
            r["frame_face_mm"],
            r["fen_face_mm"],
            r["fen"][0],
            r["fen"][1],
            r["frame"][0],
            r["frame"][1],
            r["inset_amin"],
            r["inset_amax"],
            r["inset_bmin"],
            r["inset_bmax"],
        )
    )


def ensure_bak(path, suffix=BAK_SUFFIX):
    bak = path + suffix
    if os.path.isfile(path) and not os.path.isfile(bak):
        shutil.copy2(path, bak)
    return bak


def rename_parts(ph, fr):
    for o in fr:
        o.name = "estructura"
        if o.data:
            o.data.name = "estructura"
        for s in o.material_slots:
            if s.material:
                s.material.name = "estructura"
    for o in ph:
        o.name = "fenolico"
        if o.data:
            o.data.name = "fenolico"
        for s in o.material_slots:
            if s.material:
                s.material.name = "fenolico"


def export_glb(path, objs):
    # Bake location into mesh
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )


def restore_prefer_bak3(code):
    """Si existe bak_before_align3 (estado previo al fix relativo), usarlo de base."""
    path = os.path.join(GLB_DIR, code + ".glb")
    bak3 = path + ".bak_before_align3"
    if os.path.isfile(bak3):
        ensure_bak(path)  # guarda el actual como align4
        shutil.copy2(bak3, path)
        print("RESTORE", code, "from bak_before_align3")
        return True
    return False


def fix_glb(code):
    path = os.path.join(GLB_DIR, code + ".glb")
    if not os.path.isfile(path):
        print("MISSING", code)
        return False

    # Partir del bak3 si existe (geometría original / pre-vuelo relativo)
    restore_prefer_bak3(code)

    r = measure_glb(code)
    if not r or r.get("error"):
        print("SKIP", code, r.get("error") if r else "missing")
        return False

    axis = r["thick_axis"]
    fmn, fmx = r["fmn"], r["fmx"]
    pmn, pmx = r["pmn"], r["pmx"]

    # 1) Desplazar TODO (marco+fenólico) para frame_max = -15 mm (inserción como 0,90)
    target_frame_max = -PHENOLIC_THICK_M
    shift_all = Vector((0.0, 0.0, 0.0))
    shift_all[axis] = target_frame_max - fmx[axis]

    # 2) Tras el shift_all, el fenólico aún puede estar mal relativo.
    #    Target final: fen_max = 0, fen atrás en frame_max (= -15)
    #    Aplicamos shift_all a los números virtuales:
    pmx_after = pmx[axis] + shift_all[axis]
    pmn_after = pmn[axis] + shift_all[axis]
    fmn_after_x = {i: fmn[i] + (shift_all[i] if i == axis else 0.0) for i in range(3)}
    # shift solo fenólico en espesor
    shift_ph = Vector((0.0, 0.0, 0.0))
    shift_ph[axis] = 0.0 - pmx_after  # fen_max -> 0

    # 3) Insets en planta: pmn = fmn en los otros ejes (como 0,90)
    for a in range(3):
        if a == axis:
            continue
        # fmn no cambia en ejes no-espesor con shift_all solo en axis
        shift_ph[a] = fmn[a] - (pmn[a] + 0.0)

    total_ph = shift_all + shift_ph
    total_fr = shift_all

    need = max(
        abs(total_ph.x), abs(total_ph.y), abs(total_ph.z),
        abs(total_fr.x), abs(total_fr.y), abs(total_fr.z),
    ) * 1000.0
    if need < TOL_MM and r["ok"]:
        print("OK", code, "ya como 0,90")
        return False

    ph, fr, _ = load_parts(path)
    if not ph or not fr:
        print("SKIP", code, "no-split fix")
        return False

    ensure_bak(path)
    for o in fr:
        o.location += total_fr
    for o in ph:
        o.location += total_ph
    bpy.context.view_layer.update()
    rename_parts(ph, fr)
    export_glb(path, fr + ph)
    print(
        "FIXED GLB",
        code,
        "frame_shift_mm (%.2f, %.2f, %.2f) fen_shift_mm (%.2f, %.2f, %.2f) was frameFace=%.1f over=%.1f"
        % (
            total_fr.x * 1000,
            total_fr.y * 1000,
            total_fr.z * 1000,
            total_ph.x * 1000,
            total_ph.y * 1000,
            total_ph.z * 1000,
            r["frame_face_mm"],
            r["over_mm"],
        ),
    )
    return True


def resolve_fen_stl(code):
    for d in (NEW_STL, STL_DIR):
        p = os.path.join(d, code + "_F.stl")
        if os.path.isfile(p):
            yield p


def resolve_frame_stl(code):
    paths = []
    for d in (NEW_STL, STL_DIR):
        p = os.path.join(d, code + ".stl")
        if os.path.isfile(p):
            paths.append(p)
    return paths


def restore_stl_bak3(path):
    bak3 = path + ".bak_before_align3"
    if os.path.isfile(bak3):
        ensure_bak(path)
        shutil.copy2(bak3, path)
        return True
    return False


def fix_stl(code):
    """STL espesor=Y. Target como 0,90: frame_maxY=-15, fen Y[-15..0]."""
    frame_paths = resolve_frame_stl(code)
    fen_paths = list(resolve_fen_stl(code))
    if not frame_paths or not fen_paths:
        return False

    # Restaurar bak3 de fenólicos si existen
    for fp in fen_paths:
        restore_stl_bak3(fp)

    # Usar el primer frame como referencia de cotas
    clear()
    before = set(bpy.data.objects)
    bpy.ops.wm.stl_import(filepath=frame_paths[0])
    fr0 = [o for o in bpy.data.objects if o not in before][0]
    fmn0, fmx0 = bb(fr0)

    # shift del marco: frame_max -> -15
    frame_dy = -PHENOLIC_THICK_M - fmx0.y

    changed = False
    # Mover todos los .stl de marco
    for fpath in frame_paths:
        clear()
        before = set(bpy.data.objects)
        bpy.ops.wm.stl_import(filepath=fpath)
        fr = [o for o in bpy.data.objects if o not in before][0]
        _, fmx = bb(fr)
        dy = -PHENOLIC_THICK_M - fmx.y
        if abs(dy) * 1000 < TOL_MM:
            print("OK STL frame", os.path.basename(fpath))
        else:
            ensure_bak(fpath)
            fr.location.y += dy
            bpy.context.view_layer.update()
            bpy.ops.object.select_all(action="DESELECT")
            fr.select_set(True)
            bpy.context.view_layer.objects.active = fr
            if hasattr(bpy.ops.wm, "stl_export"):
                bpy.ops.wm.stl_export(filepath=fpath, export_selected_objects=True, ascii_format=False)
            else:
                bpy.ops.export_mesh.stl(filepath=fpath, use_selection=True, ascii=False)
            print("FIXED STL frame", os.path.basename(fpath), "dy_mm=%.2f" % (dy * 1000))
            changed = True

    # Fenólicos: tras shift de marco, target fen_max=0, insets X/Z a fmn
    # Recalcular fmn del frame ya objetivo
    target_fmn = Vector((fmn0.x, fmn0.y + frame_dy, fmn0.z))
    target_fmx_y = -PHENOLIC_THICK_M

    for fen_path in fen_paths:
        clear()
        before = set(bpy.data.objects)
        bpy.ops.wm.stl_import(filepath=fen_path)
        ph = [o for o in bpy.data.objects if o not in before][0]
        pmn, pmx = bb(ph)
        dx = target_fmn.x - pmn.x
        dy = 0.0 - pmx.y  # fen_max -> 0
        dz = target_fmn.z - pmn.z
        shift = Vector((dx, dy, dz))
        if max(abs(shift.x), abs(shift.y), abs(shift.z)) * 1000 < TOL_MM:
            print("OK STL fen", os.path.basename(fen_path))
            continue
        ensure_bak(fen_path)
        ph.location += shift
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        ph.select_set(True)
        bpy.context.view_layer.objects.active = ph
        if hasattr(bpy.ops.wm, "stl_export"):
            bpy.ops.wm.stl_export(filepath=fen_path, export_selected_objects=True, ascii_format=False)
        else:
            bpy.ops.export_mesh.stl(filepath=fen_path, use_selection=True, ascii=False)
        print(
            "FIXED STL fen",
            os.path.basename(fen_path),
            "shift_mm (%.2f, %.2f, %.2f)" % (dx * 1000, dy * 1000, dz * 1000),
        )
        changed = True
    return changed


def parse_args():
    argv = sys.argv
    if "--" in argv:
        return argv[argv.index("--") + 1 :]
    return []


def main():
    args = parse_args()
    mode = "fix" if "--fix" in args else "measure"
    print("GLB_DIR", GLB_DIR)
    print("mode", mode)

    print("--- REF ---")
    print_m(measure_glb(REF))
    print("--- FLAT ---")
    for code in FLAT:
        print_m(measure_glb(code))

    if mode != "fix":
        return

    print("--- FIX GLB (inserción = 0,90; no tocar REF) ---")
    for code in FLAT:
        fix_glb(code)

    print("--- FIX STL ---")
    for code in FLAT:
        fix_stl(code)

    print("--- RECHECK ---")
    print_m(measure_glb(REF))
    for code in FLAT:
        print_m(measure_glb(code))


if __name__ == "__main__":
    main()
