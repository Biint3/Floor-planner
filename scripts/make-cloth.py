#!/usr/bin/env python3
"""Lets Blender's cloth simulation shape the cushions, pillows and duvets of the 3D furniture.

    pip install bpy        # Blender as a Python module
    python3 scripts/make-cloth.py

Writes src/furn/cloth-data.ts: for each piece a grid of points (one or two sheets) as base64.
Two flat sheets joined at the edge are blown up with a little air inside: that pulls the edges in and gives the
puckers and creases a filled cover has. Duvets fall over a mattress.
"""
import base64
import os

import bpy
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'furn', 'cloth-data.ts')
made = {}


def fresh(frames):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, frames


def sheet(name, w, h, nx, ny, two, seed, bump, place):
    """One sheet, or two joined along the edge, (nx + 1) x (ny + 1) points; `place` puts (u, v, side) in the room."""
    rng = np.random.default_rng(seed)
    kx, ky, ph = rng.uniform(4, 14, 6), rng.uniform(4, 14, 6), rng.uniform(0, 6.28, 6)
    verts, ids, faces = [], {}, []
    for s in range(2 if two else 1):
        for j in range(ny + 1):
            for i in range(nx + 1):
                edge = i in (0, nx) or j in (0, ny)
                if s and edge:
                    ids[s, i, j] = ids[0, i, j]
                    continue
                u, v = (i / nx - 0.5) * w, (j / ny - 0.5) * h
                n = float(np.sum(np.sin(kx * u + ph) * np.sin(ky * v + ph[::-1]))) * bump
                ids[s, i, j] = len(verts)
                verts.append(place(u, v, (0.004 if not edge else 0) * (1 if s == 0 else -1) * (1 if two else 0) + n))
        for j in range(ny):
            for i in range(nx):
                q = [ids[s, i, j], ids[s, i + 1, j], ids[s, i + 1, j + 1], ids[s, i, j + 1]]
                faces.append(q if s == 0 else q[::-1])
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob, [[ids[s, i, j] for j in range(ny + 1) for i in range(nx + 1)] for s in range(2 if two else 1)]


def cloth(ob, air=0.0, mass=0.3, tension=15.0, bend=0.5, gravity=1.0, shrink=0.0, thick=0.004, quality=8, selfhit=False, damp=5.0):
    c = ob.modifiers.new('cloth', 'CLOTH')
    s = c.settings
    s.quality, s.mass, s.air_damping = quality, mass, 1.0
    s.tension_stiffness = s.compression_stiffness = tension
    s.shear_stiffness, s.bending_stiffness = tension * 0.35, bend
    s.tension_damping = s.compression_damping = s.shear_damping = damp
    s.bending_damping = 0.5
    s.effector_weights.gravity = gravity
    s.shrink_min = shrink
    if air:
        s.use_pressure, s.uniform_pressure_force = True, air
    c.collision_settings.use_collision = True
    c.collision_settings.distance_min = thick
    c.collision_settings.collision_quality = 3
    c.collision_settings.use_self_collision = selfhit
    if selfhit:
        c.collision_settings.self_distance_min = thick
    c.point_cache.frame_end = bpy.context.scene.frame_end


def block(w, d, h, r, x=0, y=0, z=0):
    """A rounded box to fall on, its top at z."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z - h / 2))
    ob = bpy.context.object
    ob.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    b = ob.modifiers.new('b', 'BEVEL')
    b.width, b.segments = r, 5
    hit(ob)
    return ob


def hit(ob, friction=25.0, thick=0.004):
    ob.modifiers.new('hit', 'COLLISION')
    ob.collision.cloth_friction, ob.collision.thickness_outer = friction, thick
    ob.collision.damping = 0.6


def play():
    sc = bpy.context.scene
    for f in range(sc.frame_start, sc.frame_end + 1):
        sc.frame_set(f)


def points(ob):
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    return np.array([ob.matrix_world @ v.co for v in me.vertices])


def keep(name, pts, ids, nx, ny, size):
    a = np.stack([pts[i] for i in ids])  # sheets x points x 3
    k = float(np.abs(a).max()) / 32000
    made[name] = dict(n=[nx, ny, len(ids)], size=[round(v, 3) for v in size], k=k, d=base64.b64encode(np.round(a / k).astype('<i2').tobytes()).decode())
    print(name, a.shape, a.reshape(-1, 3).min(0).round(3), a.reshape(-1, 3).max(0).round(3), flush=True)


def cushion(name, w, h, nx, ny, air, seed, bend=0.6, tension=20.0):
    """Standing in the x/y plane, its middle at the origin; three's axes."""
    fresh(46)
    ob, ids = sheet(name, w, h, nx, ny, True, seed, 0.0007, lambda u, v, t: (u, v, t))
    cloth(ob, air=air, tension=tension, bend=bend, gravity=0, mass=0.25)
    play()
    p = points(ob)
    keep(name, p - p.mean(0), ids, nx, ny, (w, h))


def bed(name, w, d):
    """Duvet on a mattress w x d with its top at y = 0 and the foot at +z; the head end stays free."""
    fresh(64)
    block(w, d, 0.42, 0.05)
    dl, side = d * 0.7, 0.27
    W, D = w + 2 * side, dl + 0.2
    nx, ny = round(W / 0.036), round(D / 0.04)
    cy = -d / 2 + D / 2 - 0.2 + 0.01  # Blender's -y is the foot
    ob, ids = sheet(name, W, D, nx, ny, True, 3, 0.006, lambda u, v, t: (u, v + cy, 0.05 + t))
    cloth(ob, air=5.3, mass=0.5, tension=10, bend=0.6, shrink=-0.045, thick=0.006)
    play()
    p = points(ob)
    # three's axes: y up, the foot at +z
    keep(name, np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1), ids, nx, ny, (W, D))


cushion('cushion', 0.5, 0.5, 32, 32, 9, 1)
cushion('cushionB', 0.5, 0.5, 32, 32, 6, 5, 0.4)
cushion('lumbar', 0.55, 0.34, 34, 22, 9, 3)
cushion('pillow', 0.72, 0.5, 38, 28, 6, 4, 0.35)
cushion('pillowB', 0.72, 0.5, 38, 28, 7, 9, 0.35)
cushion('back', 0.85, 0.52, 42, 26, 8, 6, 0.5)
bed('bedDouble', 1.55, 2.0)
bed('bedSingle', 0.85, 2.0)

with open(OUT, 'w') as f:
    f.write('// Made by scripts/make-cloth.py (Blender cloth simulation). Do not edit by hand.\n\n')
    f.write('/** Points across, points down and sheets (n), the flat size in metres, and the positions: 16-bit steps of `k` metres. */\n')
    f.write('export interface ClothData { n: [number, number, number]; size: [number, number]; k: number; d: string }\n\n')
    f.write('export const CLOTH = {\n')
    for name, v in made.items():
        f.write(f"  {name}: {{ n: [{v['n'][0]}, {v['n'][1]}, {v['n'][2]}], size: [{v['size'][0]}, {v['size'][1]}], k: {v['k']:.4e}, d: '{v['d']}' }},\n")
    f.write('} satisfies Record<string, ClothData>;\nexport type ClothName = keyof typeof CLOTH;\n')
print(os.path.getsize(OUT) // 1024, 'KB')
