# Tahap 2: seragam. Pola longgar dari selubung MakeHuman, lalu simulasi kain: bahannya lebih panjang dari badan, jadi mengerut sendiri di sendi.
# Dijalankan dua kali, boleh bersamaan: BAGIAN=celana dan BAGIAN=jaket. Hasil: $KERJA/<bagian>.npz (ruang game)
import bpy, bmesh, sys, os; sys.path.insert(0, os.path.dirname(__file__))
from rangka import *
import mathutils
CEL = os.environ['BAGIAN'] == 'celana'; KAKU = float(os.environ.get('KAKU', '.7')); NAMA = os.environ.get('NAMA', os.environ['BAGIAN'])
D = buka('tubuh'); p, f, W = D['tp'].copy(), D['tf'], D['tw']
sm = lambda x, a, b: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
arm = W[:, [BN.index(n) for n in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(1); hd = W[:, BN.index('handL')] + W[:, BN.index('handR')]
sx = np.where(p[:, 0] < 0, -1, 1); S0 = np.stack([J['armR'][0] * sx, np.full(len(p), J['armR'][1]), np.full(len(p), .015)], 1); ax = np.stack([sx * AD[0], np.full(len(p), AD[1]), np.zeros(len(p))], 1)
ta = ((p - S0) * ax).sum(1)  # jarak sepanjang lengan dari bahu
lengan = (arm > .5) & (ta > .0)
keep = ~(lengan & (ta > UA + FA - .004)) & (p[:, 1] > .235) & ((p[:, 1] < 1.535) | lengan)
keep &= ((p[:, 1] < 1.075) & ~lengan) if CEL else ((p[:, 1] > .985) | lengan)
fk = [q for q in f if keep[q].all()]
me = bpy.data.meshes.new('kain'); me.from_pydata(p @ G2B, [], [list(dict.fromkeys(int(i) for i in q)) for q in fk]); bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for _ in range(6): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update()
def ruang(g):  # kelonggaran menurut tempat
    x, y, z = g; s = -1 if x < 0 else 1; t = (abs(x) - .195) * AD[0] + (y - 1.445) * AD[1]; d = abs(abs(x) - (.195 + AD[0] * t)); a = sm(t, .02, .1) * (1 if abs(x) > .17 else 0) * (y > 1.0 - .0)
    kaki = np.interp(y, [.23, .27, .33, .5, .62, .8, .93, 1.02, 1.08, 1.2, 1.45, 1.53], [.004, .018, .028, .024, .026, .02, .012, .008, .013, .016, .012, .008]); le = np.interp(t, [0, .1, .25, .35, .48, .53, .56], [.013, .017, .021, .021, .017, .008, .002]); return kaki * (1 - a) + le * a
for v in bm.verts:
    g = np.array(v.co) @ B2G; n = v.normal; v.co += n * float(ruang(g))
    if abs(v.co.x) < .006 and v.co.z < .86: v.co.x = .006 * (1 if v.co.x > 0 else -1)
bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('kain', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
m = ob.modifiers.new('s', 'SUBSURF'); m.levels = 2; bpy.ops.object.modifier_apply(modifier='s'); me = ob.data
co = np.array([v.co for v in me.vertices]) @ B2G; print('titik kain', len(co))
# yang dijepit: pinggang di balik sabuk, ujung celana di dalam lars, pergelangan, kerah
x, y, z = co.T; s = np.where(x < 0, -1, 1); t = (abs(x) - .195) * AD[0] + (y - 1.445) * AD[1]; L = (abs(x) > .2) & (t > .1)
bd = np.zeros(len(co), bool); bmk = bmesh.new(); bmk.from_mesh(me)
for v in bmk.verts: bd[v.index] = v.is_boundary
bmk.free()
pin = np.where(L, sm(t, .515, .535), np.maximum.reduce([1 - sm(y, .245, .27), sm(y, 1.0, 1.02), y * 0] if CEL else [1 - sm(y, 1.03, 1.05), sm(y, 1.5, 1.52), y * 0])); pin[bd] = 1
# tali pelindung lutut, tali sarung pistol, dan pita lengan mengikat kain: kainnya mengerut di atas dan di bawahnya
from mathutils.bvhtree import BVHTree
TB = BVHTree.FromPolygons([tuple(v) for v in D['p']], [list(dict.fromkeys(int(i) for i in q)) for q in D['f']])
def ikat(m, d, cx, cy, cz, ux, h=.006, w=.012, kuat=.92):
    global pin
    k = m * (1 - sm(np.abs(d), w * .5, w * 1.3)); v = np.stack([x - cx, y - cy, z - cz], 1); a = (v * ux).sum(1, keepdims=True) * ux; q = v - a; r = np.linalg.norm(q, axis=1, keepdims=True); R = r.copy()
    for i in np.nonzero(k > 0)[0]:  # setinggi h di atas kulit
        o = np.array([cx, cy, cz]) + a[i]; u = q[i] / r[i]; hit = TB.ray_cast(o + u * .14, -u, .14)[0]
        if hit: R[i] = (np.array(hit) - o) @ u + h
    co[:] += q / np.maximum(r, 1e-6) * (np.minimum(r, R) - r) * k[:, None]; pin = np.maximum(pin, k * kuat)
Y = np.array([[0, 1, 0.]])
if CEL:
    for g in (-1, 1):
        for yy in (.545, .468): ikat(s == g, y - yy, g * .115, yy, .004, Y, .013)
    ikat(s == 1, y - .79, .1, .79, 0, Y, .006, .015)
else:
    for g in (-1, 1): ikat(L & (s == g), t - .105, g * (.195 + AD[0] * .105), 1.445 + AD[1] * .105, .015, np.array([[g * AD[0], AD[1], 0]]), .009, .022)
# ujung celana mengecil masuk ke lars, pergelangan mengecil masuk ke sarung tangan
q = ~L & (y < .29); k = (1 - sm(y[q], .24, .29)); cx, cz = s[q] * .12, .021; dx, dz = x[q] - cx, z[q] - cz; r = np.hypot(dx, dz); R = r + (np.minimum(r, .054) - r) * k; co[q, 0] = cx + dx / r * R; co[q, 2] = cz + dz / r * R; x, y, z = co.T
# lebih panjang di lutut, betis, siku, dan lengan bawah
gem = np.where(L, .45 + .55 * np.exp(-((t - UA) / .07) ** 2) + .3 * sm(t, .33, .45), np.interp(y, [.24, .3, .42, .5, .6, .75, .9, 1.02, 1.1, 1.25, 1.5], [1, 1, .9, 1, .8, .65, .5, .3, .5, .25, .25])); gem = np.clip(gem, 0, 1)
for v, c in zip(me.vertices, co @ G2B): v.co = c
for n, w in (('pin', pin), ('gem', gem)):
    g = ob.vertex_groups.new(name=n)
    for i, a in enumerate(w):
        if a > 0: g.add([i], float(a), 'REPLACE')
b = bpy.data.meshes.new('badan'); b.from_pydata(D['p'] @ G2B, [], [list(dict.fromkeys(int(i) for i in q)) for q in D['f']]); bo = bpy.data.objects.new('badan', b); bpy.context.collection.objects.link(bo); c = bo.modifiers.new('c', 'COLLISION'); bo.collision.thickness_outer = .004; bo.collision.cloth_friction = 40
cl = ob.modifiers.new('cl', 'CLOTH'); cs = cl.settings; cs.quality = 5; cs.mass = .25; cs.tension_stiffness = cs.compression_stiffness = 22; cs.shear_stiffness = 9; cs.bending_stiffness = KAKU; cs.tension_damping = cs.compression_damping = 8; cs.air_damping = 2.5
cc = cl.collision_settings; cc.friction = 30; cs.vertex_group_mass = 'pin'; cs.pin_stiffness = 1; cs.vertex_group_shrink = 'gem'; cs.shrink_min = -.04; cs.shrink_max = -float(os.environ.get('LEBIH', '.18'))
cc = cl.collision_settings; cc.collision_quality = 2; cc.distance_min = .003; cc.use_self_collision = CEL; cc.self_distance_min = .003
sc = bpy.context.scene; sc.gravity = (0, 0, -9.8 * float(os.environ.get('BERAT', '.22'))); N = int(os.environ.get('LANGKAH', '32')); cl.point_cache.frame_end = N; import time; t0 = time.time()
for i in range(1, N + 1): sc.frame_set(i)
print(NAMA, 'simulasi', round(time.time() - t0, 1), 's'); e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.array([v.co for v in e.vertices]) @ B2G; print('geser maks', np.abs(q - co).max().round(3))
simpan(NAMA, p=q, p0=co, f=np.array([list(o.vertices) for o in e.polygons]), pin=pin)
