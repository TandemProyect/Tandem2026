# -*- coding: utf-8 -*-
"""
Alinea el fenólico con la cara del hormigón (Y≈0, como el 0,90 bueno) y
regenera el GLB que usa el visor (frame + fenólico).

  blender -b -P atk60_align_phenolic.py -- --measure
  blender -b -P atk60_align_phenolic.py -- --fix
"""
from __future__ import print_function
import os
import sys
import shutil

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DESING = os.path.abspath(os.path.join(HERE, "..", ".."))
STL_DIR = os.path.join(DESING, "Content", "DesignTools", "Stl", "ATK60")
NEW_STL = os.path.join(DESING, "Content", "DesignTools", "Atk-60NewGeneration", "STL")
NEW_GLB = os.path.join(DESING, "Content", "DesignTools", "Atk-60NewGeneration", "GLB")

# Cara del hormigón objetivo del fenólico (metros), como 27904209_F (max Y = 0).
TARGET_FACE_M = 0.0
TOL_MM = 1.5

# Paneles planos (eje corto = espesor ~120 mm). Esquinas L aparte.
FLAT_CODES = [
    "27904209",  # 0,90 ref
    "27754219",  # 0,75
    "27104219",  # 0,75 regulable
    "27604207",  # 0,60
    "27454206",  # 0,45
    "27304205",  # 0,30
    "24904240",
    "24754224",
    "24604242",
    "24454243",
    "24304244",
    "12904215",
    "12754120",
    "12604213",
    "12454212",
    "12304211",
    # Variantes T (STL; el GLB del visor es el código sin T)
    "27904209T",
    "27604207T",
    "27454206T",
    "27304205T",
    "24904240T",
    "24604242T",
    "24454243T",
    "24304244T",
    "12904215T",
    "12604213T",
    "12454212T",
    "12304211T",
]

# Esquinas: fenólico en dos caras; alinear max X e Y a 0 si están cerca.
CORNER_CODES = [
    "E27004210",
    "E24004217",
    "E12004216",
]


def resolve_stl(code, phenolic=False):
    name = code + ("_F.stl" if phenolic else ".stl")
    for d in (STL_DIR, NEW_STL):
        p = os.path.join(d, name)
        if os.path.isfile(p):
            return p
    return None


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for b in list(block):
            block.remove(b)


def import_stl(path):
    before = set(bpy.data.objects)
    if hasattr(bpy.ops.wm, "stl_import"):
        bpy.ops.wm.stl_import(filepath=path)
    else:
        bpy.ops.import_mesh.stl(filepath=path)
    added = [o for o in bpy.data.objects if o not in before]
    if not added:
        raise RuntimeError("No se importó " + path)
    obj = added[0]
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    return obj


def world_bbox(obj):
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    mx = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    return mn, mx


def short_axis(mn, mx):
    size = mx - mn
    return min(range(3), key=lambda i: size[i])


def export_stl(obj, path):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if hasattr(bpy.ops.wm, "stl_export"):
        bpy.ops.wm.stl_export(filepath=path, export_selected_objects=True, ascii_format=False)
    else:
        bpy.ops.export_mesh.stl(filepath=path, use_selection=True, ascii=False)


def ensure_material(name, color):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    return mat


def export_glb(frame_obj, fen_obj, path):
    bpy.ops.object.select_all(action="DESELECT")
    frame_obj.select_set(True)
    fen_obj.select_set(True)
    bpy.context.view_layer.objects.active = frame_obj
    # Nombres que reconoce el visor
    frame_obj.name = "estructura"
    fen_obj.name = "fenolico"
    if frame_obj.data:
        frame_obj.data.name = "estructura"
    if fen_obj.data:
        fen_obj.data.name = "fenolico"
    frame_obj.data.materials.clear()
    fen_obj.data.materials.clear()
    frame_obj.data.materials.append(ensure_material("estructura", (0.94, 0.71, 0.03)))
    fen_obj.data.materials.append(ensure_material("fenolico", (0.10, 0.09, 0.09)))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )


def measure_flat(code):
    frame_p = resolve_stl(code, False)
    fen_p = resolve_stl(code, True)
    if not frame_p or not fen_p:
        return None
    clear_scene()
    frame = import_stl(frame_p)
    fmn, fmx = world_bbox(frame)
    clear_scene()
    fen = import_stl(fen_p)
    pmn, pmx = world_bbox(fen)
    axis = short_axis(fmn, fmx)
    return {
        "code": code,
        "frame": frame_p,
        "fen": fen_p,
        "axis": axis,
        "frame_max": fmx[axis],
        "fen_max": pmx[axis],
        "delta_mm": (TARGET_FACE_M - pmx[axis]) * 1000.0,  # >0 = hay que sacar el fenólico
        "recess_mm": (TARGET_FACE_M - pmx[axis]) * 1000.0,
    }


def print_flat(r):
    if not r:
        return
    ax = "XYZ"[r["axis"]]
    d = r["recess_mm"]
    tag = "OK"
    if d > TOL_MM:
        tag = "MAL (hacia adentro %.1f mm)" % d
    elif d < -TOL_MM:
        tag = "MAL (hacia fuera %.1f mm)" % (-d)
    print(
        "%s  eje=%s  fen_max=%.2f mm  %s"
        % (r["code"], ax, r["fen_max"] * 1000.0, tag)
    )


def fix_flat(code):
    frame_p = resolve_stl(code, False)
    fen_p = resolve_stl(code, True)
    if not frame_p or not fen_p:
        print("SKIP", code)
        return False

    clear_scene()
    frame = import_stl(frame_p)
    fmn, fmx = world_bbox(frame)
    axis = short_axis(fmn, fmx)

    clear_scene()
    fen = import_stl(fen_p)
    pmn, pmx = world_bbox(fen)
    delta = TARGET_FACE_M - pmx[axis]
    if abs(delta) * 1000.0 < TOL_MM:
        print("OK", code, "fen_max=%.2f mm" % (pmx[axis] * 1000.0))
        # Aun así regenerar GLB si falta
        rebuild_glb = True
    else:
        shift = Vector((0, 0, 0))
        shift[axis] = delta
        fen.location += shift
        bpy.context.view_layer.update()
        bak = fen_p + ".bak_before_align"
        if not os.path.isfile(bak):
            shutil.copy2(fen_p, bak)
        # Si el _F está solo en NewGeneration, también copiar al Stl/ATK60 si hay marco allí
        export_stl(fen, fen_p)
        # Si hay copia en la otra carpeta, actualizarla
        other = None
        if fen_p.startswith(STL_DIR):
            other = os.path.join(NEW_STL, os.path.basename(fen_p))
        else:
            other = os.path.join(STL_DIR, os.path.basename(fen_p))
        if other and os.path.isdir(os.path.dirname(other)):
            export_stl(fen, other)
        print("FIXED STL", code, "shift %.2f mm en %s -> fen_max=0" % (delta * 1000.0, "XYZ"[axis]))
        rebuild_glb = True

    if rebuild_glb:
        clear_scene()
        frame = import_stl(frame_p)
        fen = import_stl(fen_p)
        # Reaplicar el mismo shift si acabamos de exportar (ya está en el fichero)
        pmn, pmx = world_bbox(fen)
        delta2 = TARGET_FACE_M - pmx[axis]
        if abs(delta2) * 1000.0 >= 0.5:
            shift = Vector((0, 0, 0))
            shift[axis] = delta2
            fen.location += shift
            bpy.context.view_layer.update()
        glb_path = os.path.join(NEW_GLB, code + ".glb")
        bak_glb = glb_path + ".bak_before_align"
        if os.path.isfile(glb_path) and not os.path.isfile(bak_glb):
            shutil.copy2(glb_path, bak_glb)
        export_glb(frame, fen, glb_path)
        print("FIXED GLB", code, "->", glb_path)
    return True


def fix_corner(code):
    """Esquina L: fenólico en X≈0 e Y≈0. Acerca max X e Y a 0 si están metidos."""
    frame_p = resolve_stl(code, False)
    fen_p = resolve_stl(code, True)
    if not frame_p or not fen_p:
        print("SKIP corner", code)
        return False
    clear_scene()
    fen = import_stl(fen_p)
    pmn, pmx = world_bbox(fen)
    # Caras del hormigón de la L: X=0 e Y=0 (docs esquina-L)
    sx = -pmn.x if abs(pmn.x) < abs(pmx.x) else -pmx.x  # no: queremos pmin o pmax cerca de 0
    # Si min X está cerca de 0, esa es la cara; si max X cerca de 300, la cara es min X=0.
    shift = Vector((0, 0, 0))
    # Cara X=0: usar el extremo más cercano a 0
    if abs(pmn.x) < abs(pmx.x):
        # min es la cara
        if abs(pmn.x) > 0.0005:
            shift.x = -pmn.x
    else:
        if abs(pmx.x) > 0.0005:
            shift.x = -pmx.x
    if abs(pmn.y) < abs(pmx.y):
        if abs(pmn.y) > 0.0005:
            shift.y = -pmn.y
    else:
        if abs(pmx.y) > 0.0005:
            shift.y = -pmx.y

    # Para E270: phenolic max X=291.8, frame 300 — la cara exterior de la pata no es Y.
    # Docs: fenólico en X=0 e Y=0. Alinear min X y min Y a 0.
    shift = Vector((-pmn.x, -pmn.y, 0))
    if abs(shift.x) * 1000 < TOL_MM and abs(shift.y) * 1000 < TOL_MM:
        print("OK corner", code, "minXY=%.2f,%.2f mm" % (pmn.x * 1000, pmn.y * 1000))
    else:
        fen.location += shift
        bpy.context.view_layer.update()
        bak = fen_p + ".bak_before_align"
        if not os.path.isfile(bak):
            shutil.copy2(fen_p, bak)
        export_stl(fen, fen_p)
        other = os.path.join(NEW_STL if fen_p.startswith(STL_DIR) else STL_DIR, os.path.basename(fen_p))
        if os.path.isdir(os.path.dirname(other)):
            export_stl(fen, other)
        print(
            "FIXED corner STL",
            code,
            "shiftXY %.2f,%.2f mm" % (shift.x * 1000, shift.y * 1000),
        )

    clear_scene()
    frame = import_stl(frame_p)
    fen = import_stl(fen_p)
    # Reaplicar si el fichero aún no está en 0
    pmn, pmx = world_bbox(fen)
    shift2 = Vector((-pmn.x, -pmn.y, 0))
    if abs(shift2.x) * 1000 >= 0.5 or abs(shift2.y) * 1000 >= 0.5:
        fen.location += shift2
        bpy.context.view_layer.update()
    glb_path = os.path.join(NEW_GLB, code + ".glb")
    bak_glb = glb_path + ".bak_before_align"
    if os.path.isfile(glb_path) and not os.path.isfile(bak_glb):
        shutil.copy2(glb_path, bak_glb)
    if os.path.isfile(glb_path) or True:
        export_glb(frame, fen, glb_path)
        print("FIXED corner GLB", code, "->", glb_path)
    return True


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    return argv


def main():
    args = parse_args()
    mode = "fix" if "--fix" in args else "measure"
    print("STL_DIR", STL_DIR)
    print("mode", mode)
    print("TARGET fen_max = 0 mm (cara hormigón)")

    print("--- PLANOS ---")
    for code in FLAT_CODES:
        r = measure_flat(code)
        if not r:
            print("MISSING", code)
            continue
        print_flat(r)

    if mode == "fix":
        print("--- FIX PLANOS ---")
        for code in FLAT_CODES:
            if not resolve_stl(code, True):
                print("MISSING", code)
                continue
            fix_flat(code)
        print("--- FIX ESQUINAS ---")
        for code in CORNER_CODES:
            if not resolve_stl(code, True):
                print("MISSING corner", code)
                continue
            fix_corner(code)
        print("--- RECHECK ---")
        for code in FLAT_CODES:
            r = measure_flat(code)
            if r:
                print_flat(r)


if __name__ == "__main__":
    main()
