"""The room the hero emblem stands in: a dark hall of cut steel.

The left of the frame stays quiet, so the title can sit on it. The right holds a
hard slit of light and plates cut at the blade angle. No blue: the triangle on the
site is the only colour.

Usage: blender -b --python-exit-code 1 -P chamber.py -- <out.png> <wide|tall> [width] [samples]
"""

import math
import sys
from pathlib import Path

import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1 :]
OUT = Path(argv[0])
SHOT = argv[1]
WIDTH = int(argv[2]) if len(argv) > 2 else 960
SAMPLES = int(argv[3]) if len(argv) > 3 else 64
OUT.parent.mkdir(parents=True, exist_ok=True)

BLADE = math.radians(46)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 6
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = int(round(WIDTH * (9 / 16 if SHOT == "wide" else 16 / 9)))
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(OUT)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - High Contrast"
    world = bpy.data.worlds.new("void")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1)
    bg.inputs["Strength"].default_value = 0
    scene.world = world
    return scene


def metal(name, color, roughness, anisotropic=0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = roughness
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = anisotropic
    return mat


def box(name, loc, scale, mat, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = obj.modifiers.new("bevel", "BEVEL")
    bevel.width = 0.012
    bevel.segments = 2
    obj.data.materials.append(mat)
    return obj


def plane(name, loc, size, mat):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return obj


def area(name, loc, rot, size, energy, color=(1.0, 0.98, 0.96)):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = energy
    light.color = color
    light.shape = "RECTANGLE"
    light.size = size[0]
    light.size_y = size[1]
    light.spread = math.radians(40)
    obj = bpy.data.objects.new(name, light)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.collection.objects.link(obj)
    return obj


def camera(loc, target, lens):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.clip_start = 0.05
    cam.clip_end = 60
    obj = bpy.data.objects.new("cam", cam)
    obj.location = loc
    direction = mathutils.Vector(target) - mathutils.Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj


def build():
    floor_mat = metal("floor", (0.045, 0.047, 0.05), 0.22, 0.8)
    wall = metal("wall", (0.02, 0.021, 0.023), 0.55, 0.2)
    steel = metal("steel", (0.22, 0.23, 0.245), 0.28, 0.65)
    bright = metal("bright", (0.42, 0.43, 0.45), 0.16, 0.75)
    dark = metal("dark", (0.07, 0.072, 0.076), 0.4, 0.4)

    plane("floor", (1.6, 5.0, 0.0), (14.0, 20.0), floor_mat)
    plane("ceiling", (1.6, 5.0, 4.6), (14.0, 20.0), wall)
    box("left", (-2.8, 4.5, 2.2), (0.1, 11.0, 2.4), wall)
    box("back", (1.8, 11.6, 2.2), (4.6, 0.1, 2.4), wall)

    # Plates on the right, floor to ceiling, receding into the hall.
    # On a tall frame the plates stand in the upper middle, behind the emblem.
    shift = 0.0 if SHOT == "wide" else -0.4
    for i in range(6):
        y = 2.4 + i * 1.35
        x = 3.15 + i * 0.12 + shift
        box(
            f"fin-{i}",
            (x, y, 2.15),
            (0.1, 0.48, 2.15),
            bright if i == 1 else steel,
            rot=(0.0, 0.0, BLADE * (0.08 if i % 2 == 0 else -0.04)),
        )

    # A blade laid across the upper right, the cut of the emblem.
    box("blade", (3.3 + shift, 4.4, 3.15), (0.06, 1.7, 0.55), bright, rot=(BLADE, 0.15, 0.0))

    if SHOT == "wide":
        camera((-0.35, -3.6, 1.7), (2.05, 6.5, 1.85), 32)
        area("slit", (2.9, 1.6, 4.2), (math.radians(8), 0.0, math.radians(18)), (0.06, 3.8), 2600)
        area("rake", (0.9, 0.4, 3.4), (math.radians(55), 0.0, math.radians(-25)), (0.2, 2.4), 500)
    else:
        camera((0.15, -2.05, 0.72), (2.05, 4.8, 2.55), 26)
        area("slit", (2.3, 1.3, 4.15), (math.radians(10), 0.0, math.radians(10)), (0.07, 3.2), 2500)
        area("rake", (0.6, 0.3, 3.1), (math.radians(50), 0.0, math.radians(-12)), (0.2, 1.8), 440)


reset()
build()
bpy.ops.render.render(write_still=True)
print(f"wrote {OUT}")
