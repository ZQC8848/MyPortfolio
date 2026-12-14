"""
Turn the downloaded Vision Pro GLB into one clean outer-shell OBJ.

The GLB is 109 separate parts, many of them inside the housing (lenses,
displays, internal frames). In a see-through wireframe those would show up as
clutter inside the headset, so this keeps only the faces that can be seen
from outside: a face survives if a ray from its centre escapes to infinity in
at least one of DIRECTIONS evenly spread directions.

Run from the repo root (headless, does not touch an open Blender session):

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    --python scripts/blender/clean_vision_pro.py -- \
    assets-src/models/vision_pro.glb assets-src/models/vision_pro.obj

Then `npm run bake:nest`.

Axes of the exported OBJ: +X is the front of the headset, +Y is up.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

DIRECTIONS = 48
EPSILON = 1e-4

src, dst = sys.argv[sys.argv.index("--") + 1 :][:2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
# Detach from the imported empties first so the world transform is baked in.
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)

# Fibonacci sphere: evenly spread unit directions.
golden = math.pi * (3 - math.sqrt(5))
dirs = []
for i in range(DIRECTIONS):
    z = 1 - 2 * (i + 0.5) / DIRECTIONS
    r = math.sqrt(1 - z * z)
    dirs.append(Vector((r * math.cos(golden * i), r * math.sin(golden * i), z)))

hidden = []
for face in bm.faces:
    centre = face.calc_center_median()
    for d in dirs:
        if tree.ray_cast(centre + d * EPSILON, d)[0] is None:
            break
    else:
        hidden.append(face)

total = len(bm.faces)
bmesh.ops.delete(bm, geom=hidden, context="FACES")
bm.to_mesh(obj.data)
bm.free()

bpy.ops.wm.obj_export(
    filepath=dst,
    export_selected_objects=True,
    export_materials=False,
    export_uv=False,
    export_normals=False,
)
print(f"CLEAN: {total} triangles, {len(hidden)} hidden removed, {total - len(hidden)} kept -> {dst}")
