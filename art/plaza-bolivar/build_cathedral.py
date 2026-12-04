"""Build the original, editable-source Cathedral GLB with Blender 5.2.

blender --background --factory-startup --python art/plaza-bolivar/build_cathedral.py
"""
from pathlib import Path
from math import cos, pi, sin
from array import array

import bpy

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)


def material(name, color, roughness, metal=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    bsdf = result.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metal
    return result


brick = material("Terracotta brick", (0.36, 0.118, 0.065), 0.88)
brick_light = material("Brick courses and piers", (0.46, 0.176, 0.103), 0.87)
stone = material("Warm grey plaster and stone", (0.56, 0.53, 0.45), 0.83)
roof = material("Weathered clay roof", (0.255, 0.061, 0.035), 0.89)
zinc = material("Zinc cupolas", (0.34, 0.40, 0.40), 0.47, 0.62)
wood = material("Carved timber and recesses", (0.051, 0.022, 0.016), 0.75)
glass = material("Deep teal glazing", (0.048, 0.107, 0.125), 0.35, 0.19)
iron = material("Ironwork", (0.07, 0.065, 0.057), 0.52, 0.52)


def finish(obj, mat):
    obj.data.materials.append(mat)
    return obj


def box(mat, position, size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.dimensions = size
    return finish(obj, mat)


def mesh(mat, vertices, faces):
    data = bpy.data.meshes.new(mat.name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(mat.name, data)
    bpy.context.collection.objects.link(obj)
    return finish(obj, mat)


def arch(mat, x, y, spring, radius, thickness):
    vertices = []
    for i in range(17):
        angle = pi * i / 16
        for depth in (y, y - 0.24):
            for r in (radius, radius + thickness):
                vertices.append((x + cos(angle) * r, depth, spring + sin(angle) * r))
    faces = [(0, 1, 3, 2), (64, 66, 67, 65)]
    for i in range(0, 64, 4):
        faces.extend(((i, i+4, i+5, i+1), (i+2, i+3, i+7, i+6),
                      (i, i+2, i+6, i+4), (i+1, i+5, i+7, i+3)))
    return mesh(mat, vertices, faces)


def opening(mat, x, y, bottom, spring, radius):
    vertices = [(x-radius, y, bottom), (x+radius, y, bottom)]
    vertices.extend((x+cos(pi*i/16)*radius, y, spring+sin(pi*i/16)*radius)
                    for i in range(17))
    return mesh(mat, vertices, [tuple(range(len(vertices)))])


def gable(mat, width, y0, y1, eaves, ridge):
    half = width / 2
    vertices = [(-half, y0, eaves), (half, y0, eaves), (0, y0, ridge),
                (-half, y1, eaves), (half, y1, eaves), (0, y1, ridge)]
    return mesh(mat, vertices, [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)])


def cupola(x, y, base, radius, height):
    profile = [(1.0, 0.0), (1.04, 0.13), (0.97, 0.40), (0.70, 0.70), (0.29, 0.88), (0.17, 1.0)]
    count = 16
    vertices = [(x+radius*r*cos(2*pi*i/count), y+radius*r*sin(2*pi*i/count), base+z*height)
                for r, z in profile for i in range(count)]
    faces = [tuple(reversed(range(count)))]
    for ring in range(len(profile) - 1):
        for i in range(count):
            a = ring*count+i
            b = ring*count+(i+1)%count
            faces.append((a, b, b+count, a+count))
    faces.append(tuple(range(len(vertices)-count, len(vertices))))
    mesh(zinc, vertices, faces)
    box(iron, (x, y, base+height+0.45), (0.11, 0.11, 0.9))
    box(iron, (x, y, base+height+0.62), (0.62, 0.11, 0.11))


def disc(mat, x, y, z, radius):
    vertices = [(x+cos(2*pi*i/24)*radius, y, z+sin(2*pi*i/24)*radius) for i in range(24)]
    mesh(mat, vertices, [tuple(range(24))])


def add_brick_surface(obj):
    size = 256
    pixels = array("f")
    for y in range(size):
        row, course = divmod(y, 32)
        for x in range(size):
            column, brick_x = divmod(x + 32*(row % 2), 64)
            noise = ((x*1337 ^ y*179) % 41)/1000
            if course < 2 or brick_x < 2:
                color = (0.42, 0.35, 0.29)
            else:
                variation = 0.88 + ((row*73 + column*151) % 19)/100 + noise
                color = (0.68*variation, 0.40*variation, 0.28*variation)
            pixels.extend((*color, 1))
    image = bpy.data.images.new("Original terracotta coursing", size, size)
    image.pixels.foreach_set(pixels)
    image.pack()
    nodes = brick.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    brick.node_tree.links.new(texture.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
    uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name="UVMap")
    for polygon in obj.data.polygons:
        if obj.data.materials[polygon.material_index] != brick:
            continue
        normal = polygon.normal
        for index in polygon.loop_indices:
            co = obj.data.vertices[obj.data.loops[index].vertex_index].co + obj.location
            if abs(normal.z) > 0.7:
                u, v = co.x, co.y
            else:
                u, v = (co.y if abs(normal.x) > abs(normal.y) else co.x), co.z
            uv.data[index].uv = (u/2.4, v/1.25)


# The facade faces Blender -Y, which exports as glTF +Z.
box(stone, (0, 0.5, 0.42), (33, 76, 0.84))
for i in range(4):
    box(stone, (0, -37.6 - i*0.42, 0.59 - i*0.14), (29.4 + i*0.35, 0.65, 0.22))
box(brick, (0, 0, 7.2), (20.8, 71, 13))
gable(roof, 22.1, -35.7, 36.5, 13.7, 19.6)
for side in (-1, 1):
    box(brick, (side*12.3, 1.3, 5), (7.4, 67, 8.7))
    low = 8.95
    high = 11.6
    x = side*16.45
    x_in = side*9.0
    mesh(roof, [(x, -32.7, low), (x, 35.3, low), (x_in, 35.3, high), (x_in, -32.7, high)],
         [tuple(range(4))])
    for row in range(11):
        y = -29 + row*5.7
        box(brick_light, (side*16.1, y, 4.4), (0.65, 0.63, 7.8))
        box(stone, (side*16.05, y+2.6, 5.15), (0.18, 1.67, 3.3))
        box(glass, (side*16.17, y+2.6, 5.16), (0.16, 1.17, 2.78))
        box(brick_light, (side*10.45, y+2.6, 11.93), (0.18, 1.48, 1.81))
        box(glass, (side*10.56, y+2.6, 11.91), (0.13, 1.02, 1.41))

# Three arched doorways, masonry bands, paired belfries and the central clock.
box(brick, (0, -35.25, 7), (32.5, 2.35, 12.5))
box(stone, (0, -36.56, 12.98), (33.0, 0.65, 0.49))
for x, radius, spring in ((-10.4, 2.03, 5.32), (0, 2.72, 6.12), (10.4, 2.03, 5.32)):
    opening(wood, x, -36.46, 0.79, spring, radius)
    opening(glass, x, -36.5, spring-0.42, spring, radius*0.83)
    arch(stone, x, -36.62, spring, radius, 0.24)
    arch(brick_light, x, -36.75, spring, radius+0.24, 0.43)
    for side in (-1, 1):
        box(stone, (x+side*(radius+0.43), -36.67, (spring+0.85)/2), (0.51, 0.7, spring-0.85))
    for i in range(-3, 4):
        box(brick_light, (x+radius*i/4, -36.53, (spring+0.85)/2), (0.045, 0.06, spring-0.85))
    box(stone, (x, -36.55, spring-0.48), (radius*1.83, 0.13, 0.13))

for x in (-15.4, -5.55, 5.55, 15.4):
    box(brick_light, (x, -36.5, 6.7), (0.77, 0.82, 11.78))
    for z in (1.35, 4.35, 8.45, 11.3):
        box(stone, (x, -36.77, z), (1.08, 0.54, 0.22))

for x, z in ((-10.4, 9.37), (0, 10.42), (10.4, 9.37)):
    disc(stone, x, -36.55, z, 1.22)
    disc(glass, x, -36.58, z, 0.96)
    for i in range(8):
        angle = pi*i/4
        bar = box(stone, (x+0.45*sin(angle), -36.64, z+0.45*cos(angle)), (0.08, 0.08, 0.9))
        bar.rotation_euler.y = angle

for x in (-11.6, 11.6):
    box(stone, (x, -34.7, 15.7), (6.2, 5.7, 5.85))
    opening(wood, x, -37.59, 14.04, 16.6, 1.25)
    arch(brick_light, x, -37.61, 16.6, 1.25, 0.22)
    for z in (14.5, 15.03, 15.56, 16.09):
        box(iron, (x, -37.66, z), (2.18, 0.12, 0.12))
    box(stone, (x, -34.7, 18.8), (6.62, 6.0, 0.53))
    cupola(x, -34.7, 19.04, 2.67, 3.45)

box(stone, (0, -34.2, 17.9), (8.0, 6.5, 9.05))
box(stone, (0, -34.2, 22.45), (8.43, 6.87, 0.47))
disc(brick_light, 0, -37.48, 19.2, 2.04)
disc(stone, 0, -37.52, 19.2, 1.81)
for i in range(12):
    angle = pi*i/6
    mark = box(iron, (1.51*sin(angle), -37.57, 19.2+1.51*cos(angle)), (0.11, 0.08, 0.25))
    mark.rotation_euler.y = angle
for length, angle in ((0.81, 0.85), (1.08, -0.92)):
    hand = box(iron, (length*0.45*sin(angle), -37.62, 19.2+length*0.45*cos(angle)),
               (0.13, 0.09, length))
    hand.rotation_euler.y = angle
cupola(0, -34.2, 22.69, 3.25, 4.1)

for z in (2.08, 3.12, 8.78, 11.77):
    box(brick_light, (0, -36.46, z), (31.75, 0.13, 0.11))
box(brick, (0, 27.0, 11.8), (23.0, 13.3, 8.0))
gable(roof, 24, 19.5, 34.0, 15.8, 20.1)
cupola(0, 17.4, 17.45, 4.3, 3.7)
for y in range(-31, 35, 4):
    box(roof, (0, y, 19.56), (0.32, 2.8, 0.15))

# Join by material to keep the draw-call budget independent of architectural detail.
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.ops.object.join()
obj = bpy.context.object
obj.name = "Pereira Cathedral"
obj["buildingId"] = "bld_osm_w384169521"
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
add_brick_surface(obj)

output = Path(__file__).resolve().parents[2] / "public/models/plaza-bolivar/cathedral.glb"
output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", export_extras=True)
