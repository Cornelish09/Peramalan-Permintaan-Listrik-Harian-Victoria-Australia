"""Render the deck's original substation scale model with Blender 5.

Run blender -b -t 12 -P scripts/render_substation.py -- OUTPUT_DIRECTORY [VIEW].
The images are conceptual illustrations. No research inputs enter the scene.
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def material(name, color, roughness, metallic=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = emission
    return mat


def finish(obj, mat, bevel=0):
    obj.data.materials.append(mat)
    if bevel:
        modifier = obj.modifiers.new("Machined edge", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
        obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return obj


def box(name, xyz, size, mat, bevel=0.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def rod(name, start, end, radius, mat, sides=10):
    start, end = Vector(start), Vector(end)
    direction = end - start
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=sides, radius=radius, depth=direction.length, location=(start + end) / 2
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    for poly in obj.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    return finish(obj, mat)


def cable(points, radius, mat):
    data = bpy.data.curves.new("Conductor", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 2
    spline = data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, xyz in zip(spline.points, points):
        point.co = (*xyz, 1)
    obj = bpy.data.objects.new("Conductor", data)
    bpy.context.collection.objects.link(obj)
    finish(obj, mat)


def span(start, end, sag, mat, radius=0.015):
    points = []
    for i in range(41):
        t = i / 40
        x, y, z = Vector(start).lerp(Vector(end), t)
        points.append((x, y, z - 4 * sag * t * (1 - t)))
    cable(points, radius, mat)


def insulator(x, y, z, height, radius, rings=7):
    rod("Insulator spindle", (x, y, z), (x, y, z + height), radius * 0.34, steel)
    for j in range(1, rings + 1):
        level = z + height * j / (rings + 1)
        rod("Porcelain shed", (x, y, level - 0.02), (x, y, level + 0.02), radius, ceramic, 20)


def pylon(x, y, scale):
    def point(dx, dy, z):
        return x + dx * scale, y + dy * scale, z * scale

    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    heights = (0.20, 0.90, 1.60, 2.33, 3.12, 3.87, 4.56, 5.10)
    widths = (0.72, 0.60, 0.47, 0.35, 0.28, 0.22, 0.18, 0.11)
    for cx, cy in corners:
        box("Concrete footing", point(cx * 0.72, cy * 0.72, 0.13), (0.46, 0.46, 0.26), ceramic)
    for low, high, wide, narrow in zip(heights, heights[1:], widths, widths[1:]):
        lower = [point(cx * wide, cy * wide, low) for cx, cy in corners]
        upper = [point(cx * narrow, cy * narrow, high) for cx, cy in corners]
        for i in range(4):
            j = (i + 1) % 4
            rod("Tower chord", lower[i], upper[i], 0.042 * scale, steel)
            rod("Lattice tie", upper[i], upper[j], 0.024 * scale, steel)
            rod("Lattice brace", lower[i], upper[j], 0.022 * scale, zinc)
            rod("Lattice brace", lower[j], upper[i], 0.022 * scale, zinc)
    terminals = []
    for level, reach in ((3.40, 1.06), (4.04, 1.42), (4.62, 1.16)):
        for side in (-1, 1):
            tip = point(0, reach * side, level)
            rod("Crossarm crown", tip, point(0, 0, level + 0.52), 0.04 * scale, steel)
            for dx in (-0.22, 0.22):
                rod("Crossarm tie", point(dx, 0, level), tip, 0.035 * scale, steel)
            tx, ty, tz = tip
            insulator(tx, ty, tz - 0.37 * scale, 0.36 * scale, 0.105 * scale, 6)
            terminals.append((tx, ty, tz - 0.37 * scale))
    mast = point(0, 0, 5.38)
    rod("Earth mast", point(0, 0, 4.80), mast, 0.035 * scale, steel)
    return terminals, mast


def transformer(x, y):
    box("Concrete transformer foundation", (x, y, 0.12), (2.40, 1.77, 0.24), ceramic, 0.06)
    box("Transformer feet", (x, y, 0.32), (2.07, 1.28, 0.21), steel)
    box("Painted transformer tank", (x, y, 0.76), (1.92, 1.12, 0.84), blue, 0.09)
    box("Tank bolted rim", (x, y, 1.18), (2.02, 1.20, 0.14), zinc)
    for side in (-1, 1):
        for i in range(11):
            box("Cooling radiator fin", (x - 0.79 + i * .157, y + .635 * side, 0.72),
                (0.066, 0.34, 0.67), blue, 0.026)
        rod("Cooling header", (x - .94, y + .72 * side, .44),
            (x + .94, y + .72 * side, .44), .062, zinc)
    rod("Conservator tank", (x - 0.94, y + 0.29, 1.48),
        (x + 0.94, y + 0.29, 1.48), 0.205, zinc, 32)
    for dx in (-.65, 0, .65):
        insulator(x + dx, y - .30, 1.24, .63, .137)
    for i in range(5):
        box("Identification plate slot", (x - .26 + i * .10, y - .571, .90),
            (.042, .024, .13), ceramic, .008)


def gantry(x):
    for y in (-2.65, -0.10):
        box("Gantry concrete", (x, y, .13), (.53, .53, .26), ceramic)
        for dy in (-.12, .12):
            rod("Portal upright", (x, y + dy, .18), (x, y + dy, 2.72), .047, steel)
        for i in range(7):
            rod("Portal brace", (x, y - .12, .24 + i * .35),
                (x, y + .12, .59 + i * .35), .022, zinc)
    for z in (2.47, 2.72):
        rod("Portal beam", (x, -2.90, z), (x, .15, z), .048, steel)
    for i in range(9):
        rod("Portal beam diagonal", (x, -2.89 + i * .32, 2.48),
            (x, -2.57 + i * .32, 2.71), .024, zinc)
    for y in (-2.30, -1.45, -.60):
        insulator(x, y, 1.89, .56, .12)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def softbox(name, xyz, power, color, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = power
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = xyz
    aim(obj, (0, 0, 0))


bpy.ops.wm.read_factory_settings(use_empty=True)
steel = material("Blue gunmetal", (.092, .155, .235), .29, .70)
zinc = material("Satin galvanized zinc", (.46, .60, .76), .26, .62)
blue = material("Cobalt enamel", (.027, .125, .40), .28, .48)
ceramic = material("Glazed porcelain", (.70, .83, .94), .20, .09)
stone = material("Blue-gray terrazzo", (.17, .25, .36), .67, .13)
navy = material("Machined navy base", (.014, .038, .091), .31, .55)
signal = material("Cyan service lighting", (.115, .59, .96), .26, .12, .65)

box("Plinth undercut", (0, 0, -.53), (10.62, 6.92, .20), navy, .13)
box("Machined display plinth", (0, 0, -.30), (11.12, 7.38, .41), navy, .13)
box("Site top", (0, 0, -.071), (10.94, 7.20, .18), stone, .085)
for y in (-3.62, 3.62):
    box("Inset bright edge", (0, y, -.19), (10.75, .037, .044), signal, .011)
for x in (-5.28, 5.28):
    for y in (-3.40, 3.40):
        rod("Corner fastener", (x, y, .03), (x, y, .065), .071, zinc, 12)
for x in range(-5, 6):
    box("Deck expansion joint", (x, 0, .024), (.022, 7, .008), steel, 0)
for y in range(-3, 4):
    box("Deck expansion joint", (0, y, .025), (10.8, .022, .008), steel, 0)
for x in (-4.6, -3.72, 4.60):
    box("Service duct", (x, -.15, .048), (.14, 5.45, .045), zinc, .014)
    for i in range(12):
        box("Service duct grate", (x, -2.62 + i * .43, .074), (.126, .037, .012), navy, .004)

left, left_mast = pylon(-3.85, 1.66, .84)
right, right_mast = pylon(3.20, 1.70, 1.16)
for a, b in zip(left, right):
    span(a, b, .61, zinc, .019)
span(left_mast, right_mast, .48, zinc, .013)

for x in (-2.35, .44, 2.94):
    gantry(x)
for x in (-1.04, 1.83):
    transformer(x, -1.42)
    for j, offset in enumerate((-.65, 0, .65)):
        span((x + offset, -1.72, 1.87), (x - 1.28, -2.30 + j * .85, 1.90), .19, zinc, .023)
for y in (-2.30, -1.45, -.60):
    span((-2.35, y, 1.90), (.44, y, 1.90), .25, zinc)
    span((.44, y, 1.90), (2.94, y, 1.90), .25, zinc)
for x in (3.90, 4.58):
    box("Switchgear cabinet", (x, -1.73, .59), (.46, .70, 1.13), ceramic)
    for i in range(5):
        box("Vent slot", (x, -2.087, .68 + i * .074), (.28, .016, .025), steel, .005)
    box("Cabinet status lamp", (x, -2.092, .38), (.11, .013, .04), signal, .007)

# Studio illumination is baked into the artwork. The web presentation needs no GPU.
softbox("Neutral key", (1, -7, 13), 2200, (.82, .91, 1.0), 8.5)
softbox("Cyan rim", (-4, 7, 8), 2400, (.26, .60, 1.0), 7)
softbox("Cool front bounce", (9, -4, 4), 940, (.52, .73, 1.0), 6)
softbox("Tower edge", (-8, -1, 7), 1200, (.77, .87, 1.0), 5)

scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Studio fill")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.24, .34, .55, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .46
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"

camera = bpy.data.objects.new("Studio camera", bpy.data.cameras.new("Studio camera"))
bpy.context.collection.objects.link(camera)
scene.camera = camera
camera.data.type = "ORTHO"

args = sys.argv[sys.argv.index("--") + 1:]
out = Path(args[0])
out.mkdir(parents=True, exist_ok=True)
views = (
    ("substation-scale", (13, -19, 13), (0, 0, 1.55), 14.9, (1180, 1030)),
    ("substation-detail", (8, -12, 6.5), (.95, -.8, 1.60), 6.6, (1000, 740)),
    ("substation-tower", (12, -8, 6.5), (2.30, 1.55, 3.20), 6.3, (760, 820)),
)
for name, position, target, width, size in views:
    if len(args) > 1 and name != args[1]:
        continue
    camera.location = position
    camera.data.ortho_scale = width
    aim(camera, target)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = str(out / f"{name}.png")
    bpy.ops.render.render(write_still=True)
