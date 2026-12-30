"""Models the Badges in 3D and takes a picture of each, in `src/data/badges`.

    blender --background --factory-startup --python scripts/draw-badges.py
    blender --background --factory-startup --python scripts/draw-badges.py -- moon iss

It needs Blender 5.3 and nothing else. Every shape is made here. The planets and the Moon wear the
textures in `src/data/detail`, whose source is in docs/ATTRIBUTION.md. Names after `--` draw only
those. `--models <folder>` also saves each as a .blend file, to look at from any side.

A badge lies in the XY plane and faces +Z, with a radius of about 1.
"""

import argparse
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
TEXTURES = ROOT / "src/data/detail"
OUT = ROOT / "src/data/badges"
TAU = math.tau


# --- Materials ---------------------------------------------------------------------------------


def srgb(code):
    """A colour such as `#ff8800`, as the linear light that Blender works in."""
    parts = [int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts), 1)


def material(name, colour, **inputs):
    made = bpy.data.materials.get(name)
    if made:
        return made
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    shader = made.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = srgb(colour)
    for key, value in inputs.items():
        shader.inputs[key.replace("_", " ")].default_value = value
    return made


def metal(kind):
    colour, roughness = {
        "gold": ("#ffd487", 0.2),
        "silver": ("#cfd8e6", 0.2),
        "bronze": ("#f0ab85", 0.22),
    }[kind]
    return material(kind, colour, Metallic=1.0, Roughness=roughness)


def paint(colour, roughness=0.28):
    return material(f"paint {colour}", colour, Roughness=roughness, Coat_Weight=0.6, Coat_Roughness=0.06)


def glass():
    return material("glass", "#0b1a33", Roughness=0.05, Coat_Weight=1.0, Metallic=0.35)


def glow(colour, strength):
    return material(
        f"glow {colour}", colour, Roughness=0.2, Emission_Color=srgb(colour), Emission_Strength=strength
    )


def enamel(name, inner, outer, rays):
    """Glassy colour over metal that is engraved with rays, darker towards the edge."""
    made = material(f"enamel {name}", inner, Roughness=0.32, Metallic=0.45, Coat_Weight=1.0, Coat_Roughness=0.03)
    tree = made.node_tree
    shader = tree.nodes["Principled BSDF"]

    def node(kind, *sources, **settings):
        new = tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(new, key, value)
        for index, source in enumerate(sources):
            if isinstance(source, bpy.types.NodeSocket):
                tree.links.new(source, new.inputs[index])
            elif source is not None:
                new.inputs[index].default_value = source
        return new

    def maths(operation, *sources):
        return node("ShaderNodeMath", *sources, operation=operation).outputs[0]

    place = node("ShaderNodeSeparateXYZ", node("ShaderNodeTexCoord").outputs["Object"])
    x, y = place.outputs[0], place.outputs[1]
    angle = maths("ARCTAN2", y, x)
    far = maths("SQRT", maths("ADD", maths("MULTIPLY", x, x), maths("MULTIPLY", y, y)))
    # The rays bend a little on the way out, as an engraver's lathe cuts them.
    wave = maths("SINE", maths("ADD", maths("MULTIPLY", angle, float(rays)), maths("MULTIPLY", maths("SINE", maths("MULTIPLY", far, 16.0)), 1.1)))
    height = maths("MULTIPLY", wave, maths("MINIMUM", far, 0.6))
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.03
    tree.links.new(height, bump.inputs["Height"])
    tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.1
    ramp.color_ramp.elements[0].color = srgb(inner)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = srgb(outer)
    tree.links.new(far, ramp.inputs[0])
    tree.links.new(ramp.outputs[0], shader.inputs["Base Color"])
    return made


def textured(name, relief=None, strength=1.0):
    made = material(f"texture {name}", "#ffffff", Roughness=0.6, Coat_Weight=0.15, Coat_Roughness=0.3)
    tree = made.node_tree
    shader = tree.nodes["Principled BSDF"]
    picture = tree.nodes.new("ShaderNodeTexImage")
    picture.image = bpy.data.images.load(str(TEXTURES / name), check_existing=True)
    tree.links.new(picture.outputs[0], shader.inputs["Base Color"])
    if relief:
        slopes = tree.nodes.new("ShaderNodeTexImage")
        slopes.image = bpy.data.images.load(str(TEXTURES / relief), check_existing=True)
        slopes.image.colorspace_settings.name = "Non-Color"
        normal = tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = strength
        tree.links.new(slopes.outputs[0], normal.inputs["Color"])
        tree.links.new(normal.outputs[0], shader.inputs["Normal"])
    return made


# --- Shapes ------------------------------------------------------------------------------------


def add(name, mesh, look, matrix=None, parent=None, bevel=0.0, smooth=True):
    made = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(made)
    if look:
        mesh.materials.append(look)
    if matrix is not None:
        made.matrix_world = matrix
    if parent:
        made.parent = parent
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    if bevel:
        edge = made.modifiers.new("bevel", "BEVEL")
        edge.width = bevel
        edge.segments = 4
        edge.limit_method = "ANGLE"
        edge.angle_limit = math.radians(35)
        edge.harden_normals = True
    return made


def group(name, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    """Something to hold parts together. `turn` is in degrees."""
    made = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(made)
    made.location = at
    made.rotation_euler = [math.radians(angle) for angle in turn]
    made.scale = (size, size, size)
    return made


def sphere(look, at, size, parent=None, name="sphere", turn=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=1, calc_uvs=True)
    # With no layer of its own to write to, the sphere has no texture coordinates.
    layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        angles = []
        for loop in face.loops:
            x, y, z = loop.vert.co
            pole = abs(z) > 0.99999
            angles.append(None if pole else math.atan2(y, x) / TAU + 0.5)
        known = [one for one in angles if one is not None]
        # The faces that cross the seam.
        if max(known) - min(known) > 0.5:
            angles = [one + 1 if one is not None and one < 0.5 else one for one in angles]
            known = [one for one in angles if one is not None]
        for loop, angle in zip(face.loops, angles):
            across = sum(known) / len(known) if angle is None else angle
            loop[layer].uv = (across, 0.5 + math.asin(max(-1, min(1, loop.vert.co.z))) / math.pi)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    scale = size if isinstance(size, (tuple, list)) else (size, size, size)
    made = add(name, mesh, look, parent=parent)
    made.location = at
    made.scale = scale
    made.rotation_euler = [math.radians(angle) for angle in turn]
    return made


def rod(look, start, end, radius, end_radius=None, parent=None, bevel=0.0, sides=48):
    start, end = Vector(start), Vector(end)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        segments=sides,
        radius1=radius,
        radius2=radius if end_radius is None else end_radius,
        depth=(end - start).length,
    )
    mesh = bpy.data.meshes.new("rod")
    bm.to_mesh(mesh)
    bm.free()
    turn = (end - start).to_track_quat("Z", "Y").to_matrix().to_4x4()
    made = add("rod", mesh, look, parent=parent, bevel=bevel or min(radius * 0.25, 0.01))
    made.matrix_local = Matrix.Translation((start + end) / 2) @ turn
    return made


def slab(look, points, thickness, parent=None, bevel=0.008, matrix=None):
    """A flat shape with rounded edges, from its outline in XY."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, -thickness / 2)) for x, y in points])
    up = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(
        bm, vec=(0, 0, thickness), verts=[v for v in up["geom"] if isinstance(v, bmesh.types.BMVert)]
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("slab")
    bm.to_mesh(mesh)
    bm.free()
    made = add("slab", mesh, look, parent=parent, bevel=bevel)
    if matrix is not None:
        made.matrix_local = matrix
    return made


def box(look, at, size, parent=None, bevel=0.008):
    x, y, z = (part / 2 for part in size)
    return slab(
        look, [(-x, -y), (x, -y), (x, y), (-x, y)], z * 2, parent, bevel, Matrix.Translation(at)
    )


def lathe(look, profile, parent=None, steps=96):
    """Turns (distance along Y, radius) round the Y axis."""
    bm = bmesh.new()
    rings = [
        [
            bm.verts.new((radius * math.cos(TAU * i / steps), along, radius * math.sin(TAU * i / steps)))
            for i in range(steps)
        ]
        for along, radius in profile
    ]
    for near, far in zip(rings, rings[1:]):
        for i in range(steps):
            bm.faces.new((near[i], near[(i + 1) % steps], far[(i + 1) % steps], far[i]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("lathe")
    bm.to_mesh(mesh)
    bm.free()
    return add("lathe", mesh, look, parent=parent)


def star(look, at, size, parent=None, points=5, waist=0.45, turn=0.0):
    """A raised star with a ridge down each arm."""
    bm = bmesh.new()
    top = bm.verts.new((0, 0, size * 0.42))
    rim = []
    for i in range(points * 2):
        angle = TAU * i / (points * 2) + math.pi / 2 + math.radians(turn)
        far = size * (1 if i % 2 == 0 else waist)
        rim.append(bm.verts.new((far * math.cos(angle), far * math.sin(angle), 0)))
    for i, vert in enumerate(rim):
        bm.faces.new((top, vert, rim[(i + 1) % len(rim)]))
    bm.faces.new(rim[::-1])
    mesh = bpy.data.meshes.new("star")
    bm.to_mesh(mesh)
    bm.free()
    made = add("star", mesh, look, parent=parent, bevel=size * 0.05, smooth=False)
    made.location = at
    return made


def circle_line(look, radii, thickness, parent=None, tilt=(0, 0, 0), at=(0, 0, 0)):
    curve = bpy.data.curves.new("orbit", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = thickness
    curve.bevel_resolution = 6
    line = curve.splines.new("POLY")
    count = 256
    line.points.add(count - 1)
    for i in range(count):
        angle = TAU * i / count
        line.points[i].co = (radii[0] * math.cos(angle), radii[1] * math.sin(angle), 0, 1)
    line.use_cyclic_u = True
    line.use_smooth = True
    made = bpy.data.objects.new("orbit", curve)
    curve.materials.append(look)
    bpy.context.collection.objects.link(made)
    made.parent = parent
    made.location = at
    made.rotation_euler = [math.radians(angle) for angle in tilt]
    return made


# --- The medal ---------------------------------------------------------------------------------


def polygon(sides, sharpness, turn=90.0):
    """The outline of a polygon with round corners, as how far out it is at an angle."""
    ways = [math.radians(turn) + math.pi / sides + TAU * k / sides for k in range(sides)]

    def reach(angle):
        total = sum(max(0, math.cos(angle - way)) ** sharpness for way in ways)
        return total ** (-1 / sharpness)

    most = max(reach(TAU * i / 720) for i in range(720))
    return lambda angle: reach(angle) / most


def scallop(lobes, depth):
    return lambda angle: 1 - depth + depth * abs(math.cos(lobes * (angle - math.pi / 2) / 2)) ** 0.8


def soft_star(points, depth):
    return lambda angle: 1 - depth / 2 + depth / 2 * math.cos(points * (angle - math.pi / 2))


def round_edge(_angle):
    return 1.0


def sweep(name, look, outline, profile, is_filled=False):
    """Carries a profile of (how far out, height) round an outline."""
    steps = 720
    bm = bmesh.new()
    rings = []
    for out, z in profile:
        ring = []
        for i in range(steps):
            angle = TAU * i / steps
            far = out * outline(angle)
            ring.append(bm.verts.new((far * math.cos(angle), far * math.sin(angle), z)))
        rings.append(ring)
    for near, far in zip(rings, rings[1:]):
        for i in range(steps):
            bm.faces.new((near[i], near[(i + 1) % steps], far[(i + 1) % steps], far[i]))
    if is_filled:
        middle = bm.verts.new((0, 0, profile[-1][1]))
        for i in range(steps):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % steps], middle))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return add(name, mesh, look)


def arc(centre, radius, start, end, steps=10):
    return [
        (
            centre[0] + radius * math.cos(math.radians(start + (end - start) * i / steps)),
            centre[1] + radius * math.sin(math.radians(start + (end - start) * i / steps)),
        )
        for i in range(steps + 1)
    ]


def medal(kind, outline, colours, rays, beads):
    look = metal(kind)
    # From the back, round the outside, over the raised edge and down into the dish.
    sweep(
        "rim",
        look,
        outline,
        [(0.0001, -0.13), (0.9, -0.13)]
        + arc((0.965, -0.095), 0.035, -90, 0)
        + arc((0.965, 0.085), 0.035, 0, 90)
        + arc((0.945, 0.085), 0.035, 90, 180)
        + arc((0.885, 0.075), 0.025, 360, 180)
        + arc((0.835, 0.085), 0.025, 0, 180)
        + [(0.808, 0.0)],
    )
    sweep(
        "dish",
        enamel("-".join(colours), *colours, rays),
        outline,
        [(0.815 * (1 - i / 24), 0.03 - 0.035 * math.sin(math.pi / 2 * i / 24)) for i in range(24)],
        is_filled=True,
    )
    # Evenly along the edge, however far out it is.
    path = [
        Vector((0.885 * outline(a) * math.cos(a), 0.885 * outline(a) * math.sin(a)))
        for a in (TAU * i / 2880 for i in range(2880))
    ]
    lengths = [(path[i] - path[i - 1]).length for i in range(len(path))]
    step, gone, next_at = sum(lengths) / beads, 0.0, 0.0
    first = None
    for point, length in zip(path, lengths):
        gone += length
        if gone < next_at or next_at > step * (beads - 0.5):
            continue
        next_at += step
        if first is None:
            first = sphere(look, (*point, 0.066), 0.021, name="bead")
        else:
            bead = bpy.data.objects.new("bead", first.data)
            bpy.context.collection.objects.link(bead)
            bead.location = (*point, 0.066)
            bead.scale = first.scale


def plaque(kind, words, at, width=0.5):
    """A raised plate with a number on it."""
    height = 0.27
    plate = group("plaque", at)
    corner = [
        (sx * (width / 2 - height / 2) + height / 2 * math.cos(a), height / 2 * math.sin(a))
        for sx, start in ((1, -90), (-1, 90))
        for a in (math.radians(start + 180 * i / 24) for i in range(25))
    ]
    slab(metal(kind), corner, 0.09, plate, 0.018)
    slab(paint("#101a3a"), [(x * 0.92, y * 0.8) for x, y in corner], 0.1, plate, 0.006)
    curve = bpy.data.curves.new("number", "FONT")
    curve.body = words
    curve.size = 0.25
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.extrude = 0.02
    curve.offset = 0.014
    curve.bevel_depth = 0.004
    curve.bevel_resolution = 3
    curve.materials.append(metal(kind))
    number = bpy.data.objects.new("number", curve)
    bpy.context.collection.objects.link(number)
    number.parent = plate
    number.location = (0, 0.004, 0.065)


def cloud(at, size, seed):
    rng = random.Random(seed)
    white = material("cloud", "#ffffff", Roughness=0.55, Subsurface_Weight=0.2)
    made = group("cloud", at, size=size)
    puffs = [(-0.3, 0, 0.13), (-0.13, 0.07, 0.19), (0.09, 0.1, 0.22), (0.29, 0.02, 0.16), (0.43, -0.03, 0.1), (-0.44, -0.04, 0.09)]
    for x, y, radius in puffs:
        sphere(white, (x, y, rng.uniform(0, 0.03)), (radius, radius * 0.9, radius * 0.6), made)
    return made


def mirrored(points):
    return [(-x, y) for x, y in reversed(points)]


# --- What is on them ---------------------------------------------------------------------------


def airliner(parent, tail="#ff7a2f", is_detailed=True):
    """It points along +Y, and is about 1.6 long and 1.5 across."""
    white, grey, accent = paint("#f6f8fc"), paint("#b9c4d6"), paint(tail)
    body = [(-0.8, 0.004), (-0.76, 0.02), (-0.6, 0.05), (-0.42, 0.079), (-0.25, 0.09), (0.48, 0.09)]
    body += [(0.48 + 0.27 * math.sin(a), 0.09 * math.cos(a) ** 0.75) for a in (math.pi / 2 * i / 16 for i in range(1, 16))]
    lathe(white, body + [(0.75, 0.0005)], parent)
    wing = [(0.05, 0.24), (0.74, -0.2), (0.77, -0.29), (0.72, -0.3), (0.3, -0.13), (0.05, -0.12)]
    tip = [(0.665, -0.152), (0.74, -0.2), (0.77, -0.29), (0.72, -0.3), (0.65, -0.272)]
    stabiliser = [(0.02, -0.56), (0.28, -0.71), (0.285, -0.77), (0.02, -0.73)]
    for side in (lambda p: p, mirrored):
        lift = Matrix.Translation((0, 0, -0.03))
        slab(white, side(wing), 0.028, parent, 0.011, lift)
        slab(accent, side(tip), 0.034, parent, 0.011, lift)
        slab(accent, side(stabiliser), 0.02, parent, 0.008, Matrix.Translation((0, 0, 0.02)))
    # Upright, from an outline of (along, up).
    fin = [(-0.5, 0.05), (-0.7, 0.3), (-0.8, 0.3), (-0.76, 0.03)]
    upright = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    slab(accent, fin, 0.026, parent, 0.01, upright)
    for side in (-1, 1):
        x = side * 0.3
        rod(grey, (x, -0.06, -0.075), (x, 0.17, -0.075), 0.036, 0.05, parent, 0.01)
        rod(accent, (x, 0.165, -0.075), (x, 0.195, -0.075), 0.052, 0.048, parent, 0.008)
        rod(glass(), (x, 0.19, -0.075), (x, 0.199, -0.075), 0.037, parent=parent, bevel=0.001)
    # The flight deck's windows, across the top of the nose.
    for angle in (-50, -17, 17, 50):
        way = math.radians(angle)
        sphere(glass(), (0.063 * math.sin(way), 0.612, 0.063 * math.cos(way)), (0.017, 0.036, 0.013), parent, turn=(-32, angle, 0))
    if is_detailed:
        for side in (-1, 1):
            for i in range(17):
                way = math.radians(52)
                at = (side * 0.09 * math.sin(way), -0.36 + i * 0.05, 0.09 * math.cos(way))
                sphere(glass(), at, (0.008, 0.012, 0.008), parent, turn=(0, side * 52, 0))


def fighter(parent):
    grey, dark = paint("#8d9db5"), paint("#4f5f7a")
    lathe(grey, [(-0.6, 0.05), (-0.55, 0.085), (0.1, 0.095), (0.45, 0.06), (0.72, 0.022), (0.86, 0.001)], parent)
    wing = [(0.05, 0.28), (0.58, -0.38), (0.58, -0.47), (0.05, -0.5)]
    for side in (lambda p: p, mirrored):
        slab(dark, side(wing), 0.03, parent, 0.01)
    upright = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    slab(paint("#ef4444"), [(-0.18, 0.06), (-0.48, 0.34), (-0.62, 0.34), (-0.56, 0.05)], 0.028, parent, 0.01, upright)
    sphere(glass(), (0, 0.3, 0.062), (0.05, 0.17, 0.055), parent)
    rod(material("nozzle", "#2a2f3a", Metallic=0.8, Roughness=0.4), (0, -0.67, 0), (0, -0.59, 0), 0.055, 0.075, parent)


def propeller_plane(parent):
    red, cream = paint("#e23b3b"), paint("#fff3d6")
    lathe(red, [(-0.62, 0.012), (-0.5, 0.035), (0, 0.095), (0.3, 0.1), (0.46, 0.085), (0.5, 0.03), (0.57, 0.001)], parent)
    wing = [(0, 0.27), (0.6, 0.23), (0.68, 0.17), (0.66, 0.05), (0.58, 0.0), (0, -0.02)]
    tail = [(0, -0.43), (0.24, -0.46), (0.25, -0.57), (0, -0.59)]
    for side in (lambda p: p, mirrored):
        slab(cream, side(wing), 0.035, parent, 0.014, Matrix.Translation((0, 0, 0.09)))
        slab(cream, side(tail), 0.025, parent, 0.01)
    upright = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    slab(red, [(-0.4, 0.03), (-0.55, 0.23), (-0.66, 0.22), (-0.62, 0.01)], 0.026, parent, 0.01, upright)
    sphere(glass(), (0, 0.29, 0.085), (0.07, 0.09, 0.045), parent)
    blade = [(-0.03, -0.012), (0.24, -0.026), (0.26, 0), (0.24, 0.026), (-0.03, 0.012), (-0.24, 0.026), (-0.26, 0), (-0.24, -0.026)]
    slab(metal("gold"), blade, 0.02, parent, 0.006, Matrix.Translation((0, 0.525, 0)) @ Matrix.Rotation(math.radians(35), 4, "Y") @ Matrix.Rotation(math.radians(60), 4, "X"))


def glider(parent):
    white, blue = paint("#f6f8fc"), paint("#2f7bff")
    lathe(white, [(-0.62, 0.012), (-0.2, 0.025), (0.1, 0.06), (0.3, 0.065), (0.44, 0.04), (0.5, 0.001)], parent)
    wing = [(0, 0.22), (0.35, 0.2), (0.92, 0.1), (0.93, 0.06), (0.35, 0.08), (0, 0.07)]
    tip = [(0.7, 0.139), (0.92, 0.1), (0.93, 0.06), (0.7, 0.068)]
    tail = [(0, -0.52), (0.2, -0.55), (0.2, -0.61), (0, -0.62)]
    for side in (lambda p: p, mirrored):
        slab(white, side(wing), 0.022, parent, 0.009, Matrix.Translation((0, 0, 0.04)))
        slab(blue, side(tip), 0.027, parent, 0.009, Matrix.Translation((0, 0, 0.04)))
        slab(blue, side(tail), 0.02, parent, 0.008, Matrix.Translation((0, 0, 0.1)))
    upright = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    slab(white, [(-0.45, 0.01), (-0.52, 0.12), (-0.62, 0.12), (-0.62, 0.0)], 0.02, parent, 0.008, upright)
    sphere(glass(), (0, 0.32, 0.034), (0.04, 0.12, 0.04), parent)


def rotorcraft(parent):
    """Seen from its right, so it points along +X, with +Y up."""
    main, trim, dark = paint("#ff8a1f"), paint("#fff4e0"), material("dark metal", "#39424f", Metallic=0.9, Roughness=0.35)
    steel = metal("silver")
    sphere(main, (0.05, 0, 0), (0.38, 0.235, 0.21), parent)
    # Glass over the nose, just proud of the cabin.
    sphere(glass(), (0.175, 0.015, 0), (0.285, 0.2, 0.196), parent)
    sphere(main, (0.02, 0.17, 0), (0.22, 0.09, 0.12), parent)
    # A door with a window.
    box(trim, (-0.07, -0.015, 0.193), (0.012, 0.24, 0.03), parent, 0.004)
    sphere(glass(), (-0.155, 0.05, 0.158), (0.062, 0.06, 0.03), parent)
    sphere(trim, (0.0, -0.13, 0), (0.33, 0.115, 0.19), parent)
    rod(main, (-0.2, 0.06, 0), (-0.86, 0.13, 0), 0.115, 0.035, parent)
    fin = [(-0.76, 0.12), (-0.9, 0.36), (-0.99, 0.36), (-0.93, 0.1), (-0.98, -0.02), (-0.92, -0.03), (-0.82, 0.08)]
    slab(trim, fin, 0.035, parent, 0.012)
    slab(main, [(-0.66, 0.1), (-0.8, 0.1), (-0.8, 0.13), (-0.66, 0.13)], 0.32, parent, 0.01)
    # Tail rotor.
    hub = Vector((-0.92, 0.2, 0.045))
    rod(dark, hub - Vector((0, 0, 0.03)), hub + Vector((0, 0, 0.03)), 0.026, parent=parent)
    for angle in (20, 80, 140):
        way = Vector((math.cos(math.radians(angle)), math.sin(math.radians(angle)), 0)) * 0.17
        at = Matrix.Translation(hub + Vector((0, 0, 0.02))) @ Matrix.Rotation(math.radians(angle), 4, "Z")
        slab(steel, [(-way.length, -0.018), (way.length, -0.018), (way.length, 0.018), (-way.length, 0.018)], 0.01, parent, 0.004, at)
    # Main rotor, tipped towards whoever is looking so that its blades show.
    rod(dark, (0.02, 0.22, 0), (0.02, 0.36, 0), 0.028, parent=parent)
    rotor = group("rotor", (0.02, 0.36, 0), (-68, 0, 0))
    rotor.parent = parent
    rod(dark, (0, 0, -0.03), (0, 0, 0.04), 0.06, parent=rotor)
    for angle in (14, 104, 194, 284):
        turn = Matrix.Rotation(math.radians(angle), 4, "Z")
        slab(steel, [(0.04, -0.024), (0.2, -0.042), (0.9, -0.042), (0.92, 0), (0.9, 0.042), (0.2, 0.042), (0.04, 0.024)], 0.018, rotor, 0.007, turn)
        slab(paint("#ef4444"), [(0.78, -0.043), (0.9, -0.043), (0.921, 0), (0.9, 0.043), (0.78, 0.043)], 0.021, rotor, 0.007, turn)
    # Skids.
    for z in (-0.17, 0.17):
        rod(steel, (-0.3, -0.36, z), (0.34, -0.36, z), 0.02, parent=parent)
        rod(steel, (0.34, -0.36, z), (0.43, -0.31, z), 0.02, 0.016, parent)
        for x in (-0.14, 0.2):
            rod(steel, (x, -0.17, z * 0.6), (x, -0.36, z), 0.015, parent=parent)


def station(parent):
    """The ISS, simplified: the truss, eight wings of solar panels, radiators and modules."""
    white, steel = paint("#f2f5fa"), metal("silver")
    cells = material("cells", "#ffae35", Metallic=0.55, Roughness=0.3, Coat_Weight=0.8, Emission_Color=srgb("#ff8a10"), Emission_Strength=0.12)
    lines = material("cell lines", "#5b3410", Metallic=0.5, Roughness=0.4)
    box(steel, (0, 0, 0), (1.72, 0.05, 0.05), parent, 0.01)
    for i in range(29):
        x = -0.84 + i * 0.06
        box(white, (x, 0, 0), (0.018, 0.066, 0.066), parent, 0.004)
    for x in (-0.8, -0.56, 0.56, 0.8):
        for way in (-1, 1):
            rod(steel, (x, 0, 0), (x, way * 0.66, 0), 0.01, parent=parent)
            for side in (-1, 1):
                middle = (x + side * 0.05, way * 0.37, 0)
                box(cells, middle, (0.08, 0.54, 0.012), parent, 0.003)
                for i in range(1, 10):
                    box(lines, (middle[0], way * (0.1 + i * 0.054), 0), (0.08, 0.005, 0.0145), parent, 0.0005)
            box(white, (x, way * 0.655, 0), (0.2, 0.022, 0.024), parent, 0.005)
    for x in (-0.3, 0.3):
        for i in range(3):
            box(white, (x + (i - 1) * 0.062, -0.21, -0.02), (0.054, 0.3, 0.012), parent, 0.003)
    for y, length, radius in ((0.24, 0.2, 0.066), (0.03, 0.2, 0.075), (-0.19, 0.22, 0.07), (-0.41, 0.18, 0.058)):
        rod(white, (0, y - length / 2, 0.075), (0, y + length / 2, 0.075), radius, parent=parent, bevel=0.018)
        rod(steel, (0, y + length / 2 - 0.004, 0.075), (0, y + length / 2 + 0.014, 0.075), radius * 0.72, parent=parent)
    for x in (-0.17, 0.17):
        rod(white, (x * 0.35, 0.24, 0.075), (x * 1.25, 0.24, 0.075), 0.058, parent=parent, bevel=0.016)
        rod(steel, (x * 0.4, 0.24, 0.075), (x * 0.5, 0.24, 0.075), 0.061, parent=parent, bevel=0.003)
    # A visiting ship, with its own small wings.
    rod(metal("gold"), (0, -0.62, 0.075), (0, -0.5, 0.075), 0.03, 0.045, parent, 0.01)
    for way in (-1, 1):
        box(material("ship cells", "#23459b", Metallic=0.6, Roughness=0.25), (way * 0.11, -0.55, 0.075), (0.15, 0.05, 0.01), parent, 0.002)


def saturn(parent, size):
    sphere(textured("saturn-4k.webp"), (0, 0, 0), size, parent)
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new()
    steps = 256
    inner, outer = 1.24 * size, 2.25 * size
    ring = [
        [bm.verts.new((far * math.cos(TAU * i / steps), far * math.sin(TAU * i / steps), 0)) for i in range(steps)]
        for far in (inner, outer)
    ]
    for i in range(steps):
        face = bm.faces.new((ring[0][i], ring[1][i], ring[1][(i + 1) % steps], ring[0][(i + 1) % steps]))
        for loop, u in zip(face.loops, (0.002, 0.998, 0.998, 0.002)):
            loop[layer].uv = (u, 0.5)
    mesh = bpy.data.meshes.new("rings")
    bm.to_mesh(mesh)
    bm.free()
    look = textured("saturn-rings.webp")
    tree = look.node_tree
    picture = next(node for node in tree.nodes if node.type == "TEX_IMAGE")
    tree.links.new(picture.outputs["Alpha"], tree.nodes["Principled BSDF"].inputs["Alpha"])
    add("rings", mesh, look, parent=parent)


# --- The badges --------------------------------------------------------------------------------


def first_plane():
    medal("gold", round_edge, ("#4cc3ff", "#0a4fb5"), 36, 72)
    cloud((-0.4, -0.45, 0.08), 0.66, 1)
    cloud((0.47, 0.33, 0.06), 0.42, 2)
    cloud((0.42, -0.55, 0.06), 0.36, 3)
    airliner(group("plane", (0.02, 0.05, 0.4), (16, -14, -38), 1.13))


def ten_planes():
    medal("gold", scallop(10, 0.07), ("#ff9d4a", "#8e1d5b"), 40, 80)
    white = material("trail", "#ffffff", Roughness=0.6)
    for x, y, size in ((0, 0.4, 0.62), (-0.4, 0.03, 0.5), (0.4, 0.03, 0.5)):
        rod(white, (x, y - 0.95 * size, 0.1), (x, y - 0.45 * size, 0.16), 0.004, 0.035, bevel=0.002)
        airliner(group("plane", (x, y, 0.26), (14, 0, 0), size), "#2f7bff" if x == 0 else "#e23b6d", False)
    plaque("gold", "10", (0, -0.6, 0.13))


def five_types():
    medal("bronze", polygon(5, 9), ("#3fd9b4", "#075a63"), 35, 75)
    places = [
        (airliner, 0.04, 0.38, 0.4, 0),
        (glider, -0.4, 0.06, 0.38, 24),
        (fighter, 0.45, 0.08, 0.38, -24),
        (propeller_plane, -0.24, -0.4, 0.4, 14),
    ]
    for build, x, y, size, turn in places:
        build(group("aircraft", (x, y, 0.2), (12, 0, turn), size))
    rotorcraft(group("aircraft", (0.33, -0.4, 0.22), (0, 0, 6), 0.33))


def helicopter():
    medal("silver", polygon(8, 14, 90 + 22.5), ("#b8f26b", "#1d7a4a"), 32, 76)
    cloud((-0.46, -0.52, 0.05), 0.42, 4)
    cloud((0.5, 0.48, 0.04), 0.36, 5)
    rotorcraft(group("helicopter", (0.06, -0.02, 0.36), (6, -16, -5), 0.93))


def iss():
    medal("silver", polygon(6, 9, 90), ("#3a4fc4", "#0a0d38"), 48, 78)
    # The edge of the Earth, below.
    blue = material("ocean", "#2f8fff", Roughness=0.2, Coat_Weight=1.0)
    cap(blue, -1.42, 1.08, 0.055)
    cap(material("air", "#a9e2ff", Roughness=0.3, Emission_Color=srgb("#7fd0ff"), Emission_Strength=0.6), -1.42, 1.115, 0.035)
    for x, y, size in ((-0.42, 0.52, 0.045), (0.5, 0.45, 0.06), (0.12, 0.66, 0.04), (-0.62, 0.2, 0.035)):
        star(metal("gold"), (x, y, 0.02), size, points=4, waist=0.3)
    station(group("station", (0.0, 0.08, 0.32), (10, -10, 20), 0.86))


def cap(look, centre_y, radius, thickness):
    """The part of a disc that shows inside the dish."""
    points = []
    for i in range(121):
        x = -0.8 + 1.6 * i / 120
        y = centre_y + math.sqrt(max(0, radius**2 - x**2))
        points.append((x, y))
    outline = polygon(6, 9, 90)

    def inside(x, y):
        return math.hypot(x, y) < 0.8 * outline(math.atan2(y, x))

    top = [(x, y) for x, y in points if inside(x, y)]
    left, right = top[0], top[-1]
    start, end = math.atan2(left[1], left[0]), math.atan2(right[1], right[0])
    around = []
    for i in range(1, 80):
        angle = end + (start - end) * i / 80
        far = 0.8 * outline(angle)
        around.append((far * math.cos(angle), far * math.sin(angle)))
    slab(look, top + around, thickness, bevel=0.012, matrix=Matrix.Translation((0, 0, thickness / 2)))


def moon():
    medal("silver", scallop(24, 0.035), ("#5b6fd6", "#140f45"), 48, 72)
    ball = sphere(textured("moon-4k.webp", "moon-relief.webp", 1.5), (0.03, -0.01, 0.2), 0.56)
    # The side that faces the Earth is in the middle of the texture, which is at +X. North is at +Z.
    ball.rotation_euler = Matrix(((0, 1, 0), (0, 0, 1), (1, 0, 0))).to_euler()
    for x, y, size, turn in ((-0.56, 0.42, 0.13, 12), (0.6, 0.4, 0.085, -10), (0.57, -0.46, 0.11, 20), (-0.62, -0.32, 0.075, 0), (0.05, 0.69, 0.06, 8)):
        star(metal("gold"), (x, y, 0.05), size, turn=turn)


def planets():
    medal("gold", scallop(5, 0.09), ("#8b5cf6", "#1c0b4d"), 40, 78)
    gold = metal("gold")
    for size in (0.42, 0.68):
        circle_line(gold, (size, size), 0.007, at=(0, 0, 0.035))
    saturn(group("saturn", (0, 0.0, 0.34), (-62, 18, 0), 1.0), 0.29)
    others = (
        ("jupiter-4k.webp", 0.5, 0.47, 0.19),
        ("mars-4k.webp", -0.5, 0.46, 0.135),
        ("venus-4k.webp", -0.46, -0.5, 0.155),
        ("mercury-4k.webp", 0.45, -0.51, 0.11),
    )
    for name, x, y, size in others:
        sphere(textured(name), (x, y, 0.16), size, turn=(-80, 14, 0))


def constellations():
    medal("gold", soft_star(5, 0.17), ("#2563c9", "#070b3a"), 45, 85)
    # The Plough, which most people find first.
    places = [(-0.6, 0.27), (-0.37, 0.33), (-0.16, 0.2), (0.04, 0.09), (0.11, -0.2), (0.46, -0.17), (0.5, 0.17)]
    middle = Vector((sum(x for x, _ in places) / 7, sum(y for _, y in places) / 7))
    turn = Matrix.Rotation(math.radians(-6), 2)
    stars = [Vector((*(turn @ (Vector(one) - middle) * 1.02 + Vector((0, 0.02))), 0.17)) for one in places]
    light = glow("#9fdcff", 1.2)
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 3)):
        rod(light, stars[a], stars[b], 0.014)
    for i, at in enumerate(stars):
        rod(metal("gold"), (at.x, at.y, 0), at, 0.016)
        star(material("star", "#ffd75e", Metallic=0.85, Roughness=0.18, Emission_Color=srgb("#ffb52e"), Emission_Strength=0.25), at + Vector((0, 0, 0.01)), 0.135 if i % 2 else 0.155, turn=i * 11)
    rng = random.Random(8)
    for _ in range(26):
        angle, far = rng.uniform(0, TAU), 0.68 * math.sqrt(rng.random())
        at = Vector((far * math.cos(angle), far * math.sin(angle), 0.01))
        if min((at.xy - one.xy).length for one in stars) > 0.14:
            sphere(glow("#ffffff", 1.5), at, rng.uniform(0.006, 0.014))


BADGES = {
    "first-plane": first_plane,
    "ten-planes": ten_planes,
    "five-types": five_types,
    "helicopter": helicopter,
    "iss": iss,
    "moon": moon,
    "planets": planets,
    "constellations": constellations,
}


# --- The studio --------------------------------------------------------------------------------


def lamp(at, size, power, colour="#ffffff", shape="RECTANGLE"):
    light = bpy.data.lights.new("lamp", "AREA")
    light.shape = shape
    light.size, light.size_y = size
    light.energy = power
    light.color = srgb(colour)[:3]
    made = bpy.data.objects.new("lamp", light)
    bpy.context.collection.objects.link(made)
    made.location = at
    made.rotation_euler = (Vector((0, 0, 0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def set_up(size, samples):
    scene = bpy.context.scene
    for one in list(bpy.data.objects):
        bpy.data.objects.remove(one)
    scene.render.engine = "CYCLES"
    cycles = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP"):
        try:
            cycles.compute_device_type = kind
        except TypeError:
            continue
        cycles.get_devices()
        for device in cycles.devices:
            device.use = device.type != "CPU"
        scene.cycles.device = "GPU"
        break
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.seed = 1
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 90

    # Metal shows what is round it: here a dim room, lighter above.
    world = scene.world or bpy.data.worlds.new("room")
    scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    where = tree.nodes.new("ShaderNodeTexCoord")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    back = tree.nodes.new("ShaderNodeBackground")
    out = tree.nodes.new("ShaderNodeOutputWorld")
    spread = tree.nodes.new("ShaderNodeMapRange")
    spread.inputs["From Min"].default_value = -1
    ramp.color_ramp.elements[0].color = srgb("#2a2f45")
    ramp.color_ramp.elements[1].color = srgb("#dfe8ff")
    ramp.color_ramp.elements[0].position = 0.3
    tree.links.new(where.outputs["Generated"], split.inputs[0])
    tree.links.new(split.outputs[1], spread.inputs["Value"])
    tree.links.new(spread.outputs[0], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], back.inputs[0])
    tree.links.new(back.outputs[0], out.inputs[0])
    back.inputs[1].default_value = 0.55

    lamp((-3.2, 3.6, 4.6), (2.6, 2.6), 330, "#fff4e2")
    lamp((3.8, 0.8, 3.2), (0.7, 3.4), 110, "#dfeaff")
    lamp((0.5, -4.2, 2.4), (3.6, 0.6), 60, "#ffffff")
    lamp((-0.5, 3.5, -1.0), (4, 1), 120, "#bcd4ff")

    # From a little to the right and below, so that the thickness of the medal shows.
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    bpy.context.collection.objects.link(camera)
    camera.data.lens = 85
    camera.data.sensor_width = 36
    look_at = Vector((0, 0, 0.03))
    way = Vector((math.sin(math.radians(15)), -math.sin(math.radians(13)), 1)).normalized()
    camera.location = look_at + way * 5.55
    # Its own axes, with the top of the badge at the top of the picture.
    right = Vector((0, 1, 0)).cross(way).normalized()
    camera.rotation_euler = Matrix((right, way.cross(right), way)).transposed().to_euler()
    scene.camera = camera


def main():
    parser = argparse.ArgumentParser(prog="draw-badges.py")
    parser.add_argument("names", nargs="*", help="only these badges")
    parser.add_argument("--size", type=int, default=640, help="pixels across")
    parser.add_argument("--samples", type=int, default=512)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--models", type=Path, help="also save each as a .blend file here")
    chosen = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    unknown = set(chosen.names) - set(BADGES)
    if unknown:
        parser.error(f"no such badge: {', '.join(sorted(unknown))}")

    for name in chosen.names or BADGES:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        set_up(chosen.size, chosen.samples)
        BADGES[name]()
        bpy.context.scene.render.filepath = str(chosen.out.resolve() / f"{name}.webp")
        bpy.ops.render.render(write_still=True)
        if chosen.models:
            bpy.ops.wm.save_as_mainfile(filepath=str(chosen.models.resolve() / f"{name}.blend"))


main()
