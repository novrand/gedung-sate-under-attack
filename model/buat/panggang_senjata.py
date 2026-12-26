# Panggang satu senjata: bentuk (KERJA/<id>-bentuk.blend) → jala siap pakai bertekstur (KERJA/<id>.blend): warna, keteduhan+kasar+logam, dan normal.
# Jalankan: SENJATA=ss2 KERJA=folder blender -b --python model/buat/panggang_senjata.py     (UKURAN=2048, CEPAT=1 untuk percobaan)
import sys, os, time, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
ID = os.environ['SENJATA']; KERJA = os.environ['KERJA'].replace('\\', '/').rstrip('/') + '/'; CEPAT = bool(os.environ.get('CEPAT')); UK = int(os.environ.get('UKURAN', 1024 if ID in ('knife', 'he', 'flash', 'smoke', 'c4') else 2048)); t0 = time.time()
def jam(*a): print(f'{time.time() - t0:5.0f}s', ID, *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(KERJA + ID + '-bentuk.blend') as (a, b): b.scenes = a.scenes
S0 = b.scenes[0]; sc = bpy.context.scene; INFO = S0['info']; OB = list(S0.objects); [sc.collection.objects.link(o) for o in OB]; bpy.data.scenes.remove(S0)
R = sorted([o for o in OB if o.name[:3].isdigit()], key=lambda o: o.name); H = [[] for _ in R]
for o in OB:
    if o not in R and 'induk' in o: H[o['induk']].append(o)
def pilih(*L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[-1]
# warna dasar (linear), kasar, logam, bintik permukaan, aus tepi
BH = dict(blk=(.062, .064, .069, .47, .55, .25, 1), stl=(.150, .153, .160, .36, .85, .15, .8), srb=(.42, .43, .45, .30, .95, .12, .3), pol=(.034, .0345, .036, .62, .0, 1, .45), kar=(.022, .022, .023, .84, .0, .8, .15), brs=(.58, .37, .13, .30, .95, .1, .3), tmb=(.52, .24, .12, .33, .95, .1, .3), gls=(.012, .022, .045, .06, .6, 0, 0), put=(.72, .72, .68, .55, .0, .1, 0), kun=(.60, .36, .03, .52, .0, .2, .3), mrh=(.42, .018, .013, .45, .0, .2, .2), olv=(.150, .160, .058, .62, .05, .5, .9), grn=(.040, .068, .030, .48, .05, .3, .9), hit=(.022, .022, .024, .30, .1, .15, .8), tan=(.36, .27, .15, .62, .0, .5, 0), pita=(.024, .028, .024, .80, .0, 1, 0), nyl=(.95, .03, .015, .4, .0, 0, 0))
# 1. buang muka yang seluruhnya terkubur di bagian lain dari kelompok yang sama
P0 = []
for o in R:
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY'); bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); P0.append((bm, BVHTree.FromBMesh(bm), np.array([v.co for v in bm.verts]).min(0), np.array([v.co for v in bm.verts]).max(0)))
ar = Vector((.5312, .6127, .5851)).normalized()
def didalam(t, p):
    n = 0; q = p.copy()
    for _ in range(40):
        h = t.ray_cast(q, ar); 
        if h[0] is None: break
        n += 1; q = h[0] + ar * 1e-6
    return n % 2 == 1
hap = tot = 0
def titik(f):  # contoh rapat di seluruh muka: segitiga panjang bisa tertutup di kedua ujung tetapi tampak di tengah
    a, b, c = [v.co for v in f.verts]; k = min(60, max(2, math.ceil(max((a - b).length, (b - c).length, (c - a).length) / .003))); o = f.normal * 5e-5; m = (a + b + c) / 3; s = lambda i, j: m + (a + (b - a) * (i / k) + (c - a) * (j / k) - m) * .96 + o; yield m + o; yield from (s(i, j) for i in range(k + 1) for j in range(k + 1 - i))
for i, (o, (bm, _, lo, hi)) in enumerate(zip(R, P0)):
    B = [q for j, q in enumerate(P0) if j != i and R[j]['grup'] == o['grup'] and (q[2] < hi).all() and (q[3] > lo).all()]; mati = []
    for f in bm.faces:
        T = titik(f)
        if all(any((np.array(p) > q[2]).all() and (np.array(p) < q[3]).all() and didalam(q[1], p) for q in B) for p in T): mati.append(f)
    tot += len(bm.faces); hap += len(mati); P0[i] = (bm, _, lo, hi, mati)
for o, (bm, _, _, _, mati) in zip(R, P0): bmesh.ops.delete(bm, geom=mati, context='FACES'); bm.to_mesh(o.data); bm.free()
jam('segitiga', tot, 'terkubur', hap)
# 2. halus di lengkung, tajam di sudut; normal ditimbang luas muka
for o in R + sum(H, []): o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(o.get('sudut', 38)))
for o in R + sum(H, []): pilih(o); m = o.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; bpy.ops.object.modifier_apply(modifier='n')
# 3. satu jala ringan, UV satu atlas
for i, o in enumerate(R):
    n = len(o.data.vertices); a = o.data.attributes.new('bagian', 'INT', 'POINT'); a.data.foreach_set('value', [i] * n); g = o.data.attributes.new('grup', 'INT', 'POINT'); g.data.foreach_set('value', [{'': 0, 'm': 1, 's': 2}[o['grup']]] * n); o.data.materials.clear(); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; o.data.uv_layers.new(name='UV')
R = [o for o in R if len(o.data.polygons)]; pilih(*R); bpy.ops.object.join(); lo = bpy.context.view_layer.objects.active; lo.name = ID
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0, area_weight=.2, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=3.2 / UK, shape_method='CONCAVE' if not CEPAT else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
me = lo.data; nl = len(me.loops); uv = np.empty(nl * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); co = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi); tri = co[vi.reshape(-1, 3)]
aU = abs(np.cross(uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0])).sum() / 2; aM = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1).sum() / 2; jam('atlas terisi', round(float(aU), 3), 'mm per titik', round(math.sqrt(aM / aU) / UK * 1000, 3), 'segitiga', len(me.polygons), 'titik', len(co))
bag = np.empty(len(co), int); me.attributes['bagian'].data.foreach_get('value', bag)
# 4. bahan panggangan: tiap bagian dijauhkan supaya tidak saling tertangkap
sp = lambda i: np.array([(i % 8) * 2., (i // 8) * 2., 0]); geser = np.stack([sp(i) for i in range(len(H))])[bag]
for i, L in enumerate(H):
    for o in L:
        n = len(o.data.vertices); b = BH[o['bahan']]
        for nm, v in (('warna', (*b[:3], 1)), ('sifat', (b[3], b[4], b[5], 1)), ('aus', (b[6],) * 3 + (1,))): c = o.data.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.tile(np.array(v, 'f'), n))
        o.data.materials.clear(); o.data.transform(__import__('mathutils').Matrix.Translation(sp(i)))
hi = sum(H, []); pilih(*hi); bpy.ops.object.join(); hi = bpy.context.view_layer.objects.active; hi.name = 'rapat'
MT = bpy.data.materials.new('rapat'); MT.use_nodes = True; nt = MT.node_tree; hi.data.materials.append(MT)
def simpul(f): nt.nodes.clear(); N = lambda t, **k: (lambda n: ([setattr(n, a, v) for a, v in k.items()], n)[1])(nt.nodes.new(t)); ou = N('ShaderNodeOutputMaterial'); f(N, nt.links.new, ou)
def m_normal(N, L, ou):  # tepi dibulatkan, permukaan berbintik halus
    bv = N('ShaderNodeBevel', samples=6); bv.inputs['Radius'].default_value = .00055; at = N('ShaderNodeAttribute', attribute_name='sifat'); se = N('ShaderNodeSeparateColor'); L(at.outputs['Color'], se.inputs[0]); tc = N('ShaderNodeNewGeometry'); ns = N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 900; ns.inputs['Detail'].default_value = 2; L(tc.outputs['Position'], ns.inputs['Vector']); mu = N('ShaderNodeMath', operation='MULTIPLY'); L(ns.outputs[0], mu.inputs[0]); L(se.outputs[2], mu.inputs[1]); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .00016; L(mu.outputs[0], bp.inputs['Height']); L(bv.outputs[0], bp.inputs['Normal']); bs = N('ShaderNodeBsdfDiffuse'); L(bp.outputs[0], bs.inputs['Normal']); L(bs.outputs[0], ou.inputs[0])
def m_tepi(N, L, ou):  # merah: celah sempit, hijau: rusuk menonjol
    a = N('ShaderNodeAmbientOcclusion', samples=6, only_local=True); a.inputs['Distance'].default_value = .0035; b = N('ShaderNodeAmbientOcclusion', samples=6, inside=True, only_local=True); b.inputs['Distance'].default_value = .0015; c = N('ShaderNodeCombineColor'); L(a.outputs['AO'], c.inputs[0]); L(b.outputs['AO'], c.inputs[1]); at = N('ShaderNodeAttribute', attribute_name='aus'); s = N('ShaderNodeSeparateColor'); L(at.outputs['Color'], s.inputs[0]); L(s.outputs[0], c.inputs[2]); e = N('ShaderNodeEmission'); L(c.outputs[0], e.inputs[0]); L(e.outputs[0], ou.inputs[0])
def m_ciri(n):
    def f(N, L, ou): at = N('ShaderNodeAttribute', attribute_name=n); e = N('ShaderNodeEmission'); L(at.outputs['Color'], e.inputs[0]); L(e.outputs[0], ou.inputs[0])
    return f
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 5; sc.render.bake.margin_type = 'EXTEND'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('UTAS', 5)); sc.world = bpy.data.worlds.new('w')
px = lambda im: (lambda b: (im.pixels.foreach_get(b), b.reshape(im.size[1], im.size[0], 4))[1])(np.empty(im.size[0] * im.size[1] * 4, 'f'))
ML = bpy.data.materials.new('tuju'); ML.use_nodes = True; ti = ML.node_tree.nodes.new('ShaderNodeTexImage'); ML.node_tree.nodes.active = ti; me.materials.clear(); me.materials.append(ML)
def panggang(nm, f, jenis, spp, uk=UK):
    im = bpy.data.images.new(nm, uk, uk, float_buffer=True, is_data=True); ti.image = im; simpul(f); sc.cycles.samples = max(1, spp // 4) if CEPAT else spp; pilih(hi, lo); bpy.ops.object.bake(type=jenis, use_selected_to_active=True, cage_extrusion=.0024, max_ray_distance=.0062, normal_space='TANGENT'); jam(nm); a = px(im); bpy.data.images.remove(im); return a
me.vertices.foreach_set('co', (co + geser).astype('f').ravel()); me.update()
NR = panggang('normal', m_normal, 'NORMAL', 9)[..., :3]; TP = panggang('tepi', m_tepi, 'EMIT', 9)[..., :3]; WR = panggang('warna', m_ciri('warna'), 'EMIT', 4); SF = panggang('sifat', m_ciri('sifat'), 'EMIT', 4)[..., :3]
bpy.data.objects.remove(hi); me.vertices.foreach_set('co', co.ravel()); me.update()
# letak tiap titik tekstur dalam ruang senjata, untuk pola goresan tanpa sambungan
im = bpy.data.images.new('letak', UK, UK, float_buffer=True, is_data=True); ti.image = im; n2 = ML.node_tree; g = n2.nodes.new('ShaderNodeNewGeometry'); e = n2.nodes.new('ShaderNodeEmission'); ou = next(q for q in n2.nodes if q.type == 'OUTPUT_MATERIAL'); n2.links.new(g.outputs['Position'], e.inputs[0]); n2.links.new(e.outputs[0], ou.inputs[0]); sc.cycles.samples = 1; pilih(lo); bpy.ops.object.bake(type='EMIT'); LT = px(im)[..., :3]; jam('letak')
# keteduhan besar: badan dengan semua bagian terpasang, magasin dan kokang sendiri-sendiri
UA = UK // 2; gr = np.empty(len(co), int); me.attributes['grup'].data.foreach_get('value', gr); AO = []
for k in sorted(set(gr)):
    q = co.copy()
    if k: q[gr != k] += (0, 0, 50)
    me.vertices.foreach_set('co', q.astype('f').ravel()); me.update(); im = bpy.data.images.new(f'ao{k}', UA, UA, float_buffer=True, is_data=True); ti.image = im; sc.cycles.samples = 12 if CEPAT else 56; sc.world.light_settings.distance = .09; sc.render.bake.margin = 3; pilih(lo); bpy.ops.object.bake(type='AO'); A = px(im)[..., 0]
    M = np.zeros((UA, UA), bool); f3 = gr[vi.reshape(-1, 3)[:, 0]] == k; U3 = (uv[f3] * UA); mn = np.floor(U3.min(1) - 1.5).astype(int); mx = np.ceil(U3.max(1) + 1.5).astype(int)
    for t, a, b in zip(U3, mn, mx):
        X, Y = np.meshgrid(np.arange(max(a[0], 0), min(b[0], UA)), np.arange(max(a[1], 0), min(b[1], UA)))
        if not X.size: continue
        P = np.stack([X + .5, Y + .5], -1); s = np.full(X.shape, 1e9); w = np.sign((t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[1, 1] - t[0, 1]) * (t[2, 0] - t[0, 0])) or 1
        for i in range(3): d = t[(i + 1) % 3] - t[i]; s = np.minimum(s, w * (d[0] * (P[..., 1] - t[i, 1]) - d[1] * (P[..., 0] - t[i, 0])) / (np.hypot(*d) + 1e-9))
        M[Y[s > -1.6], X[s > -1.6]] = True
    AO.append((A, M)); jam('teduh', k)
me.vertices.foreach_set('co', co.ravel()); me.update()
ao = AO[0][0].copy()
for A, M in AO[1:]: ao[M] = A[M]
def blur(A, s): r = int(np.ceil(s * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); A = np.pad(A, ((r, r), (0, 0)), 'edge'); A = sum(k[i] * A[i:i + len(A) - 2 * r] for i in range(2 * r + 1)); A = np.pad(A, ((0, 0), (r, r)), 'edge'); return sum(k[i] * A[:, i:i + A.shape[1] - 2 * r] for i in range(2 * r + 1))
ao = np.repeat(np.repeat(blur(ao, .7), 2, 0), 2, 1); ao = blur(ao, .9); ao = np.clip(ao / np.percentile(ao[ao > .02], 93), 0, 1)
isi = LT.any(-1); jam('titik terpakai', round(float(isi.mean()), 3))
# 5. warna akhir: aus di rusuk, debu di celah, bercak minyak, dan goresan
TT = LT[isi]
def acak(P, sk, benih=0):  # derau halus tiga dimensi, hanya di titik yang terpakai
    Q = TT * np.array(sk, 'f') + np.float32(benih * 17.31); I = np.floor(Q).astype(np.int64); F = Q - I.astype('f'); F = F * F * (3 - 2 * F); o = 0
    for d in range(8):
        c = [(d >> k) & 1 for k in range(3)]; h = ((I[..., 0] + c[0]) * 73856093) ^ ((I[..., 1] + c[1]) * 19349663) ^ ((I[..., 2] + c[2]) * 83492791) ^ (benih * 7919 + 12345); h = (h ^ (h >> 13)) * 1274126177; h = ((h ^ (h >> 16)) & 0xffff) / 65535.; o = o + h * np.prod([F[..., k] if c[k] else 1 - F[..., k] for k in range(3)], 0)
    q = np.full((UK, UK), .5, 'f'); q[isi] = o; return q
ls = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
W = WR[..., :3].copy(); KS, LG, BT = SF[..., 0].copy(), SF[..., 1].copy(), SF[..., 2]; celah = blur(TP[..., 0], .6); rusuk = 1 - blur(TP[..., 1], .6); au = TP[..., 2]; jam('rusuk', np.percentile(rusuk[isi], [5, 50, 90, 98]).round(2), 'celah', np.percentile(celah[isi], [2, 10, 50]).round(2))
n1, n2_, n3 = acak(LT, (38,) * 3, 1), acak(LT, (160,) * 3, 2), acak(LT, (620,) * 3, 3); n4 = acak(LT, (12,) * 3, 4)
gemuk = np.mean(W, -1) < .5
aus = ls(.16, .50, rusuk + (n2_ - .5) * .30 + (n1 - .5) * .34 + (n3 - .5) * .12) * au
gores = np.zeros_like(n1)
for i, (a, b) in enumerate((((60, 900, 1500), .86), ((900, 45, 1300), .88), ((1100, 1000, 60), .88))): gores = np.maximum(gores, ls(b, b + .10, acak(LT, a, 10 + i)) * ls(.52, .72, acak(LT, (30, 30, 30), 20 + i)))
gores *= au * .5; lg = LG > .3; baja = np.array((.40, .40, .415), 'f'); pol = np.array((.120, .120, .124), 'f')
k = np.clip(aus * .80 + gores * .55, 0, 1); T = np.where(lg[..., None], baja, np.where((LG > .02)[..., None], np.array((.24, .24, .25), 'f'), pol)); k *= gemuk; W = W * (1 - k[..., None]) + T * k[..., None]; KS = KS * (1 - k) + np.where(LG > .02, .34, .5) * k; LG = LG * (1 - k) + np.where(LG > .02, .9, 0) * k
W *= (1 + (n1 - .5) * .22 + (n2_ - .5) * .14 + (n3 - .5) * .16 * (.4 + BT))[..., None]; KS += (n4 - .5) * .16 + (n1 - .5) * .12 + (n3 - .5) * .07 * BT - ls(.56, .75, n1 * .6 + n4 * .4) * .10
db = np.clip((1 - celah) * 1.5, 0, 1) * ls(.3, .7, n1) * .42 + ls(.62, .9, n4) * .05; db *= gemuk | (LG > .5); W = W * (1 - db[..., None]) + np.array((.115, .098, .074), 'f') * db[..., None]; KS = KS * (1 - db) + .88 * db; LG = LG * (1 - db * .8); W *= (.62 + .38 * celah)[..., None]
AOo = np.clip(ao * (.45 + .55 * celah), 0, 1) ** .9; KS = np.clip(KS, .05, 1); LG = np.clip(LG, 0, 1); W = np.clip(W, 0, 1)
kos = NR.sum(-1) < .05; NR = NR.copy(); NR[kos] = (.5, .5, 1)
s = np.where(W <= .0031308, W * 12.92, 1.055 * np.clip(W, 1e-9, 1) ** (1 / 2.4) - .055)
def gambar(nm, A, warna): im = bpy.data.images.new(f'{ID}_{nm}', A.shape[1], A.shape[0]); im.colorspace_settings.name = 'sRGB' if warna else 'Non-Color'; q = np.ones((*A.shape[:2], 4), 'f'); q[..., :3] = A; im.pixels.foreach_set(q.ravel()); im.update(); im.pack(); return im
kecil = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
IW, IN, IO = gambar('warna', s, True), gambar('normal', NR, False), gambar('sifat', kecil(np.stack([AOo, KS, LG], -1)), False)
# 6. bahan akhir
m = bpy.data.materials.new(ID); m.use_nodes = True; nt = m.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); tx = lambda i: (lambda n: (setattr(n, 'image', i), n)[1])(nt.nodes.new('ShaderNodeTexImage')); L = nt.links.new
L(tx(IW).outputs[0], bs.inputs['Base Color']); nm = nt.nodes.new('ShaderNodeNormalMap'); L(tx(IN).outputs[0], nm.inputs['Color']); L(nm.outputs[0], bs.inputs['Normal']); se = nt.nodes.new('ShaderNodeSeparateColor'); L(tx(IO).outputs[0], se.inputs[0]); L(se.outputs[1], bs.inputs['Roughness']); L(se.outputs[2], bs.inputs['Metallic'])
gt = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); (gt.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat') if not len(gt.interface.items_tree) else None); go = nt.nodes.new('ShaderNodeGroup'); go.node_tree = gt; L(se.outputs[0], go.inputs[0])
me.materials.clear(); me.materials.append(m); me.attributes.remove(me.attributes['bagian']); lo['info'] = INFO
# 7. pisahkan badan, magasin, dan kokang; tambahkan versi jauh
lo.name = me.name = 'semua'; hasil = []; TJ = {0: 2600, 1: 420, 2: 260} if ID not in ('g2', 'g2e', 'knife', 'flash', 'smoke', 'c4') else {0: 1100, 1: 160, 2: 320}
for k, nmg in ((0, ''), (1, '_m'), (2, '_s')):
    if not (gr == k).any(): continue
    o = lo.copy(); o.data = me.copy(); o.name = o.data.name = ID + nmg; sc.collection.objects.link(o); pilih(o)
    a = np.array([gr[v] != k for v in range(len(co))]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); o.data.vertices.foreach_set('select', a); o.data.polygons.foreach_set('select', a[vi.reshape(-1, 3)[:, 0]]); e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); o.data.edges.foreach_set('select', a[e[::2]]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT'); o.data.attributes.remove(o.data.attributes['grup']); hasil.append(o)
    j = o.copy(); j.data = o.data.copy(); j.name = j.data.name = o.name + '_jauh'; sc.collection.objects.link(j); pilih(j); n0 = len(j.data.polygons); bm = bmesh.new(); bm.from_mesh(j.data)
    sudah = set(); buang = []  # serpihan kecil (sekrup, pasak) tidak tampak dari jauh
    for v in bm.verts:
        if v.index in sudah: continue
        s_ = [v]; g_ = []; sudah.add(v.index)
        while s_:
            q = s_.pop(); g_.append(q)
            for ed in q.link_edges:
                w = ed.other_vert(q)
                if w.index not in sudah: sudah.add(w.index); s_.append(w)
        c = np.array([q.co for q in g_]); d = np.sort(c.max(0) - c.min(0)); 
        if d[2] < .011 and ID not in ('he', 'flash', 'smoke', 'knife', 'c4'): buang += g_
    bmesh.ops.delete(bm, geom=buang, context='VERTS'); bm.to_mesh(j.data); bm.free(); j.data.materials.clear(); j.data.materials.append(m); mo = j.modifiers.new('d', 'DECIMATE'); mo.ratio = min(1, max(.12, TJ[k] / max(1, len(j.data.polygons)))); mo.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); jam(j.name, n0, '->', len(j.data.polygons)); hasil.append(j)
bpy.data.objects.remove(lo); out = bpy.data.scenes.new(ID)
for o in hasil: o['info'] = INFO; out.collection.objects.link(o)
bpy.context.window.scene = out; bpy.data.scenes.remove(sc); bpy.data.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=KERJA + ID + '.blend', compress=False); jam('selesai')
