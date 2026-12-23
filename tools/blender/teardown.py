"""A game taken apart: the closed block turns towards the light and opens into five layers.

One PNG per frame, on the flat colour of the section it lives in. The site plays them as you
scroll (src/scripts/sequence) and tools/sequences/pack.py turns them into one file.

Models: models/face.glb (Meshy, from a clay version of the brand's chrome head) and
models/mechanism.glb (Sculta, from mechanism.sculta).

Usage: blender -b --python-exit-code 1 -P teardown.py -- <out_dir> <wide|tall> [width] [samples] [frames] [only]
`only` renders a few of them: "0,12,40" or "10-19". With --mask it only draws where the block is, so
pack.py can take the paper away.
"""

import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
MASK = "--mask" in argv
argv = [arg for arg in argv if arg != "--mask"]
OUT = Path(argv[0])
SHOT = argv[1]
WIDTH = int(argv[2]) if len(argv) > 2 else 640
SAMPLES = int(argv[3]) if len(argv) > 3 else 32
FRAMES = int(argv[4]) if len(argv) > 4 else 72
ONLY = argv[5] if len(argv) > 5 else None
MODELS = Path(__file__).parent / "models"
OUT.mkdir(parents=True, exist_ok=True)

# Footprint of a layer: X to the right, Y up and Z towards whoever plays.
W, L, R = 1.5, 3.05, 0.2
NAMES = ("interface", "art", "mechanics", "math", "engine")
# Where each layer sits in the closed block, from the back.
CLOSED = dict(zip(NAMES, (0.75, 0.41, 0.28, 0.17, 0.0)))
# Linear value that the view transform turns into #efefef, the paper of the site.
PAPER = 0.9804

# Same vertices as src/lib/emblem.ts, measured on the brand file.
EMBLEM = {
    "top": [(381.5, 707), (519.5, 629.5), (593, 707)],
    "topRight": [(551.5, 628.5), (703.5, 703), (709, 744.5), (683, 766.5)],
    "tee": [
        (364.5, 725.5),
        (412.5, 739),
        (609.5, 739),
        (609.5, 779),
        (533.5, 779),
        (533.5, 898.5),
        (510.5, 919),
        (489, 898.5),
        (489, 779),
        (412.5, 779),
        (337, 823),
    ],
    "triangle": [(725.5, 763.5), (738, 871), (630, 844)],
    "bottomRight": [(604.5, 867), (718.5, 896), (569, 984.5), (527, 939.5)],
    "bottomLeft": [(381.5, 827.5), (548, 1000.5), (370, 914), (361.5, 841)],
}
CENTER = (537.5, 814.5)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 9
    scene.cycles.transmission_bounces = 7
    scene.cycles.sample_clamp_indirect = 6
    scene.render.use_persistent_data = True
    # Flat paper has to stay flat: no dithering.
    scene.render.dither_intensity = 0
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue
        prefs.get_devices()
        if any(d.type == backend for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == backend
            scene.cycles.device = "GPU"
            break
    return scene


def material(name, **inputs):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    for key, value in inputs.items():
        bsdf.inputs[key.replace("_", " ")].default_value = value
    return mat


def brushed(name, base, roughness, scale=(3.0, 260.0, 1.0), strength=0.09):
    """Steel with streaks along X: stretched noise drives roughness and bump."""
    mat = material(name, Base_Color=(*base, 1), Metallic=1.0, Roughness=roughness, Anisotropic=0.75)
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = scale
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Detail"].default_value = 6
    tex.inputs["Scale"].default_value = 1.0
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = roughness - 0.08
    ramp.inputs["To Max"].default_value = roughness + 0.1
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.004
    link = nt.links.new
    link(coord.outputs["Object"], mapping.inputs["Vector"])
    link(mapping.outputs["Vector"], tex.inputs["Vector"])
    link(tex.outputs[0], ramp.inputs["Value"])
    link(ramp.outputs["Result"], bsdf.inputs["Roughness"])
    link(tex.outputs[0], bump.inputs["Height"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def room(nt, direction):
    """The studio seen in one direction: a white room with black flags, because polished metal needs both."""
    new, link = nt.nodes.new, nt.links.new
    split = new("ShaderNodeSeparateXYZ")
    link(direction, split.inputs[0])

    def ramp(source, stops):
        """`stops` go from -1 to 1 along one axis of the room."""
        scale = new("ShaderNodeMapRange")
        scale.inputs["From Min"].default_value = -1
        node = new("ShaderNodeValToRGB")
        node.color_ramp.interpolation = "EASE"
        elements = node.color_ramp.elements
        while len(elements) < len(stops):
            elements.new(0.5)
        for element, (at, value) in zip(elements, stops):
            element.position = (at + 1) / 2
            element.color = (value, value, value * 1.015, 1)
        link(source, scale.inputs["Value"])
        link(scale.outputs["Result"], node.inputs["Fac"])
        return node.outputs["Color"]

    height = ((-1, 0.5), (-0.32, 0.34), (-0.1, 0.06), (0.16, 0.03), (0.36, 0.55), (1, 1.05))
    sides = ((-1, 0.9), (-0.72, 0.75), (-0.42, 0.04), (0.2, 0.02), (0.55, 0.28), (1, 0.7))
    mix = new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "ADD"
    mix.inputs["Factor"].default_value = 0.62
    link(ramp(split.outputs["Z"], height), mix.inputs["A"])
    link(ramp(split.outputs["X"], sides), mix.inputs["B"])
    return mix.outputs["Result"]


def pane(name):
    """Clear glass: see-through faces that mirror the room, and denser edges.

    The mirror is worked out from the direction of the reflection instead of traced, so the pane has
    no noise at all, however few samples each frame takes.
    """
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    new, link = nt.nodes.new, nt.links.new
    coord = new("ShaderNodeTexCoord")
    clear = new("ShaderNodeBsdfTransparent")
    clear.inputs["Color"].default_value = (0.915, 0.94, 0.952, 1)
    fresnel = new("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = 1.4
    shine = new("ShaderNodeEmission")
    link(room(nt, coord.outputs["Reflection"]), shine.inputs["Color"])
    link(fresnel.outputs[0], shine.inputs["Strength"])
    face = new("ShaderNodeAddShader")
    link(clear.outputs[0], face.inputs[0])
    link(shine.outputs[0], face.inputs[1])
    edge = new("ShaderNodeBsdfPrincipled")
    edge.inputs["Base Color"].default_value = (0.5, 0.62, 0.66, 1)
    edge.inputs["Roughness"].default_value = 0.08
    edge.inputs["Alpha"].default_value = 0.72
    # The bevel is the only part of the pane that does not look along Z.
    split = new("ShaderNodeSeparateXYZ")
    size = new("ShaderNodeMath")
    size.operation = "ABSOLUTE"
    limit = new("ShaderNodeMapRange")
    limit.inputs["From Min"].default_value = 0.95
    limit.inputs["From Max"].default_value = 0.6
    link(coord.outputs["Normal"], split.inputs[0])
    link(split.outputs["Z"], size.inputs[0])
    link(size.outputs[0], limit.inputs["Value"])
    both = new("ShaderNodeMixShader")
    link(limit.outputs["Result"], both.inputs[0])
    link(face.outputs[0], both.inputs[1])
    link(edge.outputs[0], both.inputs[2])
    out = new("ShaderNodeOutputMaterial")
    link(both.outputs[0], out.inputs["Surface"])
    return mat


def rounded_rect(w, h, r, steps=14):
    pts = []
    for cx, cy, a0 in (
        (w / 2 - r, h / 2 - r, 0),
        (-w / 2 + r, h / 2 - r, 90),
        (-w / 2 + r, -h / 2 + r, 180),
        (w / 2 - r, -h / 2 + r, 270),
    ):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def prism(name, outline, z0, z1, mat, bevel=0.012, holes=()):
    """Extrude a 2D outline (with optional holes) and soften its edges."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = max((z1 - z0) / 2 - bevel, 0.0005)
    curve.bevel_depth = bevel
    curve.bevel_resolution = 3
    curve.offset = -bevel
    for pts in (outline, *holes):
        spline = curve.splines.new("POLY")
        spline.points.add(len(pts) - 1)
        for p, (x, y) in zip(spline.points, pts):
            p.co = (x, y, 0, 1)
        spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name, curve)
    obj.location.z = (z0 + z1) / 2
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def emblem_points(key, scale):
    return [((x - CENTER[0]) * scale, -(y - CENTER[1]) * scale) for x, y in EMBLEM[key]]


def circle(radius, steps=48, cx=0.0, cy=0.0):
    return [
        (
            cx + math.cos(i / steps * math.tau) * radius,
            cy + math.sin(i / steps * math.tau) * radius,
        )
        for i in range(steps)
    ]


def load(name, mat):
    """The meshes of a GLB, by name, with one material and soft edges."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(MODELS / f"{name}.glb"))
    found = {}
    for obj in set(bpy.data.objects) - before:
        if obj.type != "MESH":
            continue
        obj.parent = None
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        found[obj.name.split(".")[0]] = obj
    return found


def layer_interface(m):
    glass = prism("glass", rounded_rect(W, L, R), 0, 0.07, m["glass"], 0.014)
    play_shape = [(0.44, 0.06), (-0.26, 0.47), (-0.26, -0.35)]
    play = prism("play", play_shape, 0.02, 0.17, m["cyan"], 0.03)
    # Blue belongs to the triangle, not to its reflection on the chrome behind.
    play.visible_glossy = False
    parts = [glass, play]

    def etch(name, w, h, x, y, line=None):
        """A pill printed on the glass: solid or, with `line`, only its outline."""
        holes = [rounded_rect(w - line * 2, h - line * 2, h / 2 - line)] if line else ()
        obj = prism(name, rounded_rect(w, h, h / 2), 0.066, 0.079, m["etch"], 0.003, holes)
        obj.location.x, obj.location.y = x, y
        parts.append(obj)

    # The controls of a game that could be any game: a counter above, one gesture below.
    etch("speaker", 0.26, 0.03, 0, 1.405)
    etch("counter", 0.5, 0.13, -0.33, 1.17, 0.016)
    etch("value", 0.2, 0.03, -0.4, 1.17)
    etch("menu", 0.13, 0.13, 0.515, 1.17, 0.016)
    etch("track", 1.16, 0.24, 0, -1.17, 0.016)
    knob = prism("knob", circle(0.082), 0.068, 0.1, m["etch"], 0.008)
    knob.location.x, knob.location.y = -0.46, -1.17
    parts.append(knob)
    for w, x in ((0.16, -0.1), (0.05, 0.055), (0.05, 0.155)):
        etch("dot", w, 0.05, x, -0.88)
    return parts


def layer_art(m):
    outline = rounded_rect(W, L, R)
    inner = rounded_rect(W - 0.15, L - 0.15, R - 0.06)
    back = prism("art-back", outline, 0, 0.09, m["black"], 0.012)
    frame = prism("art-frame", outline, 0.085, 0.33, m["steel"], 0.014, holes=[inner])
    face = load("face", m["chrome"])["face"]
    face.location = (0, 0.02, 0.092)
    face.scale = (1, 1, 0.68)
    return [back, frame, face]


def layer_mechanics(m):
    s = 0.0031
    well = prism(
        "well",
        rounded_rect(W - 0.04, L - 0.04, R - 0.02),
        0.004,
        0.03,
        m["black"],
        0.004,
    )
    plate = prism(
        "mech",
        rounded_rect(W, L, R),
        0,
        0.12,
        m["steel"],
        0.014,
        holes=[
            circle(0.675, 72),
            rounded_rect(W - 0.24, 0.52, 0.12),
            rounded_rect(W - 0.24, 0.52, 0.12),
        ],
    )
    # The two windows of the wheels: the outline comes centred, so each one moves to its place.
    for spline, y in zip(list(plate.data.splines)[2:], (1.06, -1.06)):
        for p in spline.points:
            p.co.y += y
    parts = [plate, well]
    for key in EMBLEM:
        mat = m["polished"] if key == "triangle" else m["steel2"]
        parts.append(prism("blade-" + key, emblem_points(key, s * 0.98), 0.04, 0.15, mat, 0.012))

    kit = load("mechanism", m["brass"])
    for obj in kit.values():
        obj.location.z = -5
        obj.hide_render = True
    module = 0.0245

    def wheel(kind, x, y, z, scale, speed, phase=0.0, mat="steel2"):
        obj = bpy.data.objects.new(kind, kit[kind].data.copy())
        obj.data.materials[0] = m[mat]
        obj.location = (x, y, z)
        obj.scale = (scale, scale, 0.75)
        obj["speed"], obj["phase"] = speed, phase
        bpy.context.collection.objects.link(obj)
        bevel = obj.modifiers.new("bevel", "BEVEL")
        bevel.width, bevel.segments, bevel.limit_method = 0.0035, 2, "ANGLE"
        parts.append(obj)

    # Three wheels in each window, touching: the big one drives, the others answer.
    k = 0.62
    for side in (1, -1):
        y = 1.06 * side
        a = (-0.36 * side, y - 0.05 * side)
        reach = module * (46 + 28) / 2 * k
        angle = math.radians(16 if side > 0 else 196)
        b = (a[0] + math.cos(angle) * reach, a[1] + math.sin(angle) * reach)
        wheel("wheel_a", *a, 0.035, k, 1.0)
        wheel("wheel_b", *b, 0.035, k, -46 / 28, math.pi / 28)
        wheel("pinion", *a, 0.085, k * 0.8, 1.0, 0.1, "polished")
    for x in (-1, 1):
        for y in (-1, 1):
            screw = bpy.data.objects.new("screw", kit["screw"].data)
            screw.location = (x * (W / 2 - 0.13), y * (L / 2 - 0.13), -0.02)
            screw.scale = (0.72, 0.72, 0.95)
            screw.data.materials[0] = m["black"]
            bpy.context.collection.objects.link(screw)
            parts.append(screw)
    return parts


def layer_math(m):
    """A Galton board: pegs above and, below, the curve that chance always draws."""
    parts = [prism("math", rounded_rect(W, L, R), 0, 0.1, m["anodized"], 0.014)]
    cols, pitch = 13, 0.1
    floor = -L / 2 + 0.16
    peak = math.comb(cols - 1, (cols - 1) // 2)

    def sphere(radius, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=18, radius=radius)
        obj = bpy.context.object
        bpy.ops.object.shade_smooth()
        obj.data.materials.append(mat)
        mesh = obj.data
        bpy.data.objects.remove(obj)
        return mesh

    ball, peg = sphere(0.0435, m["polished"]), sphere(0.017, m["polished"])

    def add(mesh, x, y, z):
        obj = bpy.data.objects.new("ball", mesh)
        obj.location = (x, y, z)
        bpy.context.collection.objects.link(obj)
        parts.append(obj)

    for c in range(cols):
        x = (c - (cols - 1) / 2) * pitch
        for k in range(max(1, round(15 * math.comb(cols - 1, c) / peak))):
            add(ball, x, floor + 0.045 + k * 0.0885, 0.13)
    for c in range(cols + 1):
        fin = prism("fin", rounded_rect(0.011, 1.46, 0.005), 0.095, 0.165, m["steel2"], 0.002)
        fin.location.x, fin.location.y = (c - cols / 2) * pitch, floor + 0.73
        parts.append(fin)
    for row in range(12):
        for c in range(cols - row % 2):
            add(peg, (c - (cols - 1 - row % 2) / 2) * pitch, 1.3 - row * 0.095, 0.115)
    # One ball on its way.
    add(ball, 0.05, 0.62, 0.14)
    return parts


def layer_engine(m):
    base = prism("engine", rounded_rect(W, L, R), 0, 0.16, m["anodized"], 0.016)
    parts = [base]
    fins = 21
    for i in range(fins):
        y = -0.42 + i * (L / 2 + 0.42 - 0.2) / (fins - 1)
        fin = prism("fin", rounded_rect(W - 0.28, 0.032, 0.012), 0.15, 0.27, m["steel2"], 0.005)
        fin.location.y = y
        parts.append(fin)
    chip = prism("chip", rounded_rect(0.52, 0.52, 0.04), 0.155, 0.205, m["black"], 0.008)
    die = prism("die", rounded_rect(0.3, 0.3, 0.02), 0.2, 0.225, m["polished"], 0.005)
    for obj in (chip, die):
        obj.location.y = -0.84
        parts.append(obj)
    for side in (-1, 1):
        for i in range(8):
            leg = prism(
                "leg",
                rounded_rect(0.06, 0.022, 0.006),
                0.155,
                0.175,
                m["polished"],
                0.003,
            )
            leg.location.x, leg.location.y = side * 0.3, -0.84 - 0.2 + i * 0.4 / 7
            parts.append(leg)
            trace = prism(
                "trace",
                rounded_rect(0.2, 0.008, 0.003),
                0.158,
                0.163,
                m["steel2"],
                0.001,
            )
            trace.location.x, trace.location.y = side * 0.44, leg.location.y
            parts.append(trace)
    # The edge connector: what plugs into somebody else's platform.
    for i in range(12):
        pin = prism("pin", rounded_rect(0.062, 0.2, 0.012), 0.155, 0.18, m["polished"], 0.005)
        pin.location.x, pin.location.y = (
            -W / 2 + 0.24 + i * (W - 0.48) / 11,
            -L / 2 + 0.2,
        )
        parts.append(pin)
    return parts


BUILD = dict(zip(NAMES, (layer_interface, layer_art, layer_mechanics, layer_math, layer_engine)))


def materials():
    return {
        "glass": pane("glass"),
        "cyan": material(
            "cyan",
            Base_Color=(0.0, 0.56, 0.72, 1),
            Roughness=0.05,
            IOR=1.5,
            Transmission_Weight=0.5,
            Emission_Color=(0.0, 0.6, 0.8, 1),
            Emission_Strength=0.55,
        ),
        "etch": material("etch", Base_Color=(0.93, 0.935, 0.94, 1), Roughness=0.5),
        "chrome": material("chrome", Base_Color=(0.8, 0.805, 0.815, 1), Metallic=1.0, Roughness=0.085),
        "polished": material("polished", Base_Color=(0.9, 0.9, 0.91, 1), Metallic=1.0, Roughness=0.06),
        "brass": material("brass", Base_Color=(0.7, 0.7, 0.71, 1), Metallic=1.0, Roughness=0.18),
        "steel": brushed("steel", (0.62, 0.62, 0.63), 0.27),
        "steel2": brushed("steel2", (0.74, 0.74, 0.75), 0.2),
        "black": material("black", Base_Color=(0.008, 0.008, 0.009, 1), Roughness=0.36),
        "anodized": material("anodized", Base_Color=(0.022, 0.022, 0.025, 1), Metallic=0.55, Roughness=0.4),
    }


def area(name, loc, target, size, power):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = power
    obj = bpy.data.objects.new(name, light)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    return obj


def studio(scene):
    """The room, the lamps and the floor. The camera only sees paper."""
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    new, link = nt.nodes.new, nt.links.new
    coord = new("ShaderNodeTexCoord")
    walls = nt.nodes["Background"]
    walls.inputs["Strength"].default_value = 0.62
    link(room(nt, coord.outputs["Generated"]), walls.inputs["Color"])
    paper = new("ShaderNodeBackground")
    paper.inputs["Color"].default_value = (PAPER, PAPER, PAPER, 1)
    path = new("ShaderNodeLightPath")
    either = new("ShaderNodeMixShader")
    link(path.outputs["Is Camera Ray"], either.inputs[0])
    link(walls.outputs[0], either.inputs[1])
    link(paper.outputs[0], either.inputs[2])
    link(either.outputs[0], nt.nodes["World Output"].inputs["Surface"])

    lamps = (
        area("key", (-4.6, -5.0, 7.0), (0, 0, 0.2), (2.6, 4.5), 680),
        area("rim", (5.0, 2.8, 6.5), (0, 0, 0), (1.6, 5.0), 760),
        area("fill", (4.5, -7.5, 0.6), (0, 0, -0.2), (3.0, 4.5), 200),
    )
    # The pane does not mirror the lamps: they would hide the face behind it.
    shy = bpy.data.collections.new("shy")
    shy.objects.link(bpy.data.objects["glass"])
    shy.collection_objects[0].light_linking.link_state = "EXCLUDE"
    for lamp in lamps:
        lamp.light_linking.receiver_collection = shy

    # The floor only takes the shadow: metal should not see it.
    floor = bpy.data.objects.new("floor", bpy.data.meshes.new("floor"))
    corners = [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)]
    floor.data.from_pydata(corners, [], [(0, 1, 2, 3)])
    floor.location.z = -L / 2 - 0.1
    floor.is_shadow_catcher = True
    floor.visible_glossy = False
    floor.visible_transmission = False
    bpy.context.collection.objects.link(floor)


def silhouette(scene):
    """Nothing but the outline of the block, on a transparent picture."""
    scene.view_layers[0].material_override = material("flat", Base_Color=(0, 0, 0, 1))
    bpy.data.objects["floor"].hide_render = True
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 0


def ease(v):
    v = min(1.0, max(0.0, v))
    return v * v * v * (v * (v * 6 - 15) + 10)


def between(p, a, b):
    return ease((p - a) / (b - a))


# How each picture moves. They return the turn of the block, how far it steps aside, the position of
# each layer along its axis and, in the tall one, how far each layer has flown away.
def pose_wide(p):
    turn = math.radians(8 - 44 * between(p, 0.0, 0.66))
    places = {}
    for i, name in enumerate(NAMES):
        closed = CLOSED[name] - 0.42
        opened = between(p, 0.2 + i * 0.03, 0.88 + i * 0.03)
        places[name] = closed + ((2 - i) * 2.35 - closed) * opened
    # Perspective makes the open block heavier on the left.
    return turn, 0.3 * between(p, 0.1, 0.8), places, {}


def pose_tall(p):
    turn = math.radians(8 - 40 * between(p, 0.0, 0.17))
    places, away = {}, {}
    for i, name in enumerate(NAMES):
        # Each layer leaves in its turn; those behind step forward to take its place.
        opened = between(p, 0.1, 0.27)
        forward = sum(between(p, 0.27 + k * 0.165, 0.42 + k * 0.165) for k in range(i))
        closed = CLOSED[name] - 0.42
        places[name] = closed + (0.75 - 0.62 * (i - forward) - closed) * opened
        away[name] = between(p, 0.27 + i * 0.165, 0.42 + i * 0.165) if i < 4 else 0.0
    return turn, 0.0, places, away


SHOTS = {
    # name: aspect, width seen at the centre, distance and height of the camera, centre, pose
    "wide": (2.0, 8.0, 40.0, 5.5, (0.0, -0.17), pose_wide),
    "tall": (0.8, 3.3, 18.0, 7.0, (0.12, -0.06), pose_tall),
}


def main():
    scene = reset()
    m = materials()
    aspect, seen, distance, elevation, centre, pose = SHOTS[SHOT]

    block = bpy.data.objects.new("block", None)
    bpy.context.collection.objects.link(block)
    roots = {}
    for name in NAMES:
        root = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(root)
        root.parent = block
        for obj in BUILD[name](m):
            obj.parent = root
        roots[name] = root
    studio(scene)

    data = bpy.data.cameras.new("cam")
    data.sensor_width = 36
    data.sensor_fit = "HORIZONTAL"
    data.lens = 36 * distance / seen
    data.clip_end = 200
    cam = bpy.data.objects.new("cam", data)
    e = math.radians(elevation)
    direction = Vector((0, -math.cos(e), math.sin(e)))
    cam.location = Vector((centre[0], 0, centre[1])) + direction * distance
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = round(WIDTH / aspect / 2) * 2
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 30

    if MASK:
        silhouette(scene)

    stand = Matrix.Rotation(math.pi / 2, 4, "X")

    def apply(p):
        turn, aside, places, away = pose(p)
        block.matrix_world = Matrix.Translation((aside, 0, 0)) @ Matrix.Rotation(turn, 4, "Z") @ stand
        for name, root in roots.items():
            out = away.get(name, 0.0)
            root.location = (-3.9 * out, 0.0, places[name] + 1.5 * out)
            root.rotation_euler = (0, -0.5 * out, 0)
            for obj in root.children:
                obj.hide_render = out > 0.985
                if "speed" in obj:
                    obj.rotation_euler.z = obj["phase"] + obj["speed"] * p * 2.6
        bpy.context.view_layer.update()

    if ONLY is None:
        frames = list(range(FRAMES))
    elif "-" in ONLY:
        first, last = map(int, ONLY.split("-"))
        frames = list(range(first, last + 1))
    else:
        frames = [int(f) for f in ONLY.split(",")]
    for f in frames:
        apply(f / (FRAMES - 1))
        scene.render.filepath = str(OUT / f"{f:03d}.png")
        bpy.ops.render.render(write_still=True)

    # Where the foot of each layer ends up, as a fraction of the picture: the labels hang from it.
    apply(1.0)
    feet = {}
    for name, root in roots.items():
        spots = [
            world_to_camera_view(scene, cam, root.matrix_world @ Vector((x, -L / 2, 0)))
            for x in (-W / 2, W / 2)
        ]
        feet[name] = [[round(s.x, 4), round(1 - s.y, 4)] for s in spots]
    (OUT / "feet.json").write_text(json.dumps(feet))


main()
