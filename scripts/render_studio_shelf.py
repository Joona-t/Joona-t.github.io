"""Render the shelf objects for lovespark.love/studio/ on true transparency, with a soft contact shadow, all at one
scale (PPM pixels per metre) and from one camera angle, so they stand together at believable sizes.

    blender -b -P scripts/render_studio_shelf.py -- <out_dir> <model.glb> [<model.glb> ...]

Writes <out_dir>/<name>.png (RGBA, shadow in the alpha) and <out_dir>/<name>.json: the object's size in metres and the
row (from the bottom of the picture, in px) where its front touches the floor, so the page can put every object on
one floor line. The models are our own (the BOOTH sets' GLB files).
env: PPM (default 520), SPP (Cycles samples, default 160)
"""
import bpy, json, math, os, sys
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT, MODELS = args[0], args[1:]
PPM = float(os.environ.get("PPM", "520"))
SPP = int(os.environ.get("SPP", "160"))
AZ, EL = math.radians(-28), math.radians(11)          # three-quarter view, eye a little above the seat
os.makedirs(OUT, exist_ok=True)


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = SPP
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"; prefs.get_devices()
        for d in prefs.devices: d.use = True
        sc.cycles.device = "GPU"
    except Exception:
        pass
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform = "Standard"     # the page shows colours as they are, no filmic roll-off
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (1, .985, .99, 1); bg.inputs[1].default_value = .4
    return sc


def area(loc, target, power, size, color):
    d = bpy.data.lights.new("l", "AREA"); d.energy = power; d.size = size; d.color = color
    o = bpy.data.objects.new("l", d); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def render(path):
    name = os.path.splitext(os.path.basename(path))[0]
    sc = setup()
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in sc.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    shift = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for o in sc.objects:
        if o.parent is None: o.location -= shift
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    size = hi - lo
    # the floor: a shadow catcher, so only the shadow reaches the picture
    bpy.ops.mesh.primitive_plane_add(size=40); floor = bpy.context.active_object; floor.is_shadow_catcher = True
    # light: a large soft key from the front left and above, a cool fill from the right, a little rim from behind
    R = max(size.x, size.y, size.z)
    area((-1.6 * R, -2.2 * R, 2.6 * R), (0, 0, size.z * .4), 110 * R * R, 2.6 * R, (1, .97, .93))
    area((2.4 * R, -1.4 * R, 1.2 * R), (0, 0, size.z * .4), 34 * R * R, 2.4 * R, (.93, .95, 1))
    area((.6 * R, 2.4 * R, 2.2 * R), (0, 0, size.z * .5), 30 * R * R, 1.6 * R, (1, 1, 1))
    # an orthographic camera: true relative sizes; frame the object plus room for its shadow
    d = Vector((math.sin(AZ) * math.cos(EL), -math.cos(AZ) * math.cos(EL), math.sin(EL)))
    right = Vector((math.cos(AZ), math.sin(AZ), 0))
    up = d.cross(right).normalized()
    corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    us = [c.dot(right) for c in corners]; vs = [c.dot(up) for c in corners]
    foot = min(c.dot(up) for c in corners if c.z == lo.z)            # the front of the footprint
    m = .06                                                          # metres of floor kept around for the shadow
    u0, u1 = min(us) - m, max(us) + m * 2.2
    v0, v1 = foot - m * 1.2, max(vs) + m * .5
    W, H = u1 - u0, v1 - v0
    sc.render.resolution_x, sc.render.resolution_y = round(W * PPM), round(H * PPM)
    sc.render.resolution_percentage = 100
    cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = max(W, H); cd.sensor_fit = "AUTO"
    cam = bpy.data.objects.new("c", cd); bpy.context.collection.objects.link(cam); sc.camera = cam
    centre = right * ((u0 + u1) / 2) + up * ((v0 + v1) / 2)
    cam.location = centre + d * (R * 6)
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    # two passes: with the floor (its alpha holds the shadow) and without it (the object's own, clean alpha). The
    # floor also catches the sky's occlusion as a faint wash to the edge of the frame; make_studio_assets.py keeps
    # only the contact shadow (floor alpha minus object alpha, faded out away from the footprint).
    if os.environ.get("ONLY_OBJ") != "1":
        sc.render.filepath = os.path.join(OUT, name + ".png")
        bpy.ops.render.render(write_still=True)
    floor.hide_render = True
    sc.render.filepath = os.path.join(OUT, name + "_obj.png")
    bpy.ops.render.render(write_still=True)
    info = {"name": name, "metres": [round(size.x, 3), round(size.y, 3), round(size.z, 3)], "ppm": PPM,
            "px": [sc.render.resolution_x, sc.render.resolution_y], "floor_from_bottom_px": round((foot - v0) * PPM, 1)}
    json.dump(info, open(os.path.join(OUT, name + ".json"), "w"), indent=1)
    print("SHELF", json.dumps(info), flush=True)


for p in MODELS:
    render(p)
