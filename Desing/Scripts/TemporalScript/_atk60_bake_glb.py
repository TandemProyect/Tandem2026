import bpy, os
from mathutils import Vector

GLB_DIR = r"C:\00_Tandem2026\Desing\Content\DesignTools\Atk-60NewGeneration\GLB"
CODES = [
    "27754219","27104219","24754224","12754120","27304205","24304244","12304211",
    "27604207","27454206","24904240","24604242","24454243","12904215","12604213","12454212",
]

def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)

def bake_and_export(code):
    path = os.path.join(GLB_DIR, code + ".glb")
    if not os.path.isfile(path):
        print("MISSING", code); return
    clear()
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        # aplicar traslacion del nodo a la malla
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    if meshes:
        bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True)
    # verify no translation left
    clear()
    bpy.ops.import_scene.gltf(filepath=path)
    import json, struct
    with open(path, "rb") as f:
        f.read(12)
        jlen = struct.unpack("<I", f.read(4))[0]
        f.read(4)
        js = f.read(jlen).decode("utf-8", errors="ignore")
    has_t = "translation" in js
    print("BAKED", code, "meshes", len(meshes), "has_translation", has_t)

for c in CODES:
    bake_and_export(c)
print("DONE")
