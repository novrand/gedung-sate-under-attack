# Tahap 4: rakit. Jala ringan + UV satu atlas, bobot tulang, panggang normal dan keteduhan dari jala rapat, lalu simpan model/badan.blend.
import bpy, bmesh, sys, os, json, time; sys.path.insert(0, os.path.dirname(__file__))
from rangka import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector
T0 = time.time(); jam = lambda *a: print(*a, f'{time.time() - T0:.1f} s', flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; UK = int(os.environ.get('UKURAN', '2048')); AKHIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'badan.blend'))
tb = buka('tubuh'); BB = tb['p']; BW = tb['w']
def st(x, a, b): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
def terdekat(p, Q, W, k=8):  # bobot dari titik terdekat
    o = np.zeros((len(p), W.shape[1]))
    for i in range(0, len(p), 512): d = ((p[i:i + 512, None] - Q[None]) ** 2).sum(-1); j = np.argpartition(d, k, 1)[:, :k]; w = 1 / (np.take_along_axis(d, j, 1) + 4e-6); o[i:i + 512] = (w[..., None] * W[j]).sum(1) / w.sum(1, keepdims=True)
    return o
def rata(W, f, n):  # haluskan bobot di sepanjang jala
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(n): s = W.copy(); c = np.ones(len(W)); np.add.at(s, e[:, 0], W[e[:, 1]]); np.add.at(c, e[:, 0], 1); W = s / c[:, None]
    return W
def mesh(n, p, f, halus=True): me = bpy.data.meshes.new(n); me.from_pydata(p @ G2B, [], f.tolist()); (me.shade_smooth() if halus else None); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
def pilih(*L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[-1]
def terap(o, t, **k): pilih(o); m = o.modifiers.new('m', t); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
def data(o): me = o.data; p = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', p); return p.reshape(-1, 3) @ B2G, np.array([list(q.vertices) for q in me.polygons])
# ── daftar potongan ──
MASUK = [('dada_web', 'pelat_depan', 1), ('ikat_web', 'ikat', 1), ('ransel_web', 'ransel', 1), ('ransel_tali', 'ransel', 0), ('ransel_tali', 'ransel_tutup', 0), ('ransel_tali', 'ransel_saku', 0)]  # anyaman tipis: cukup dipanggang ke induknya, warnanya lewat saluran biru
PART = []  # nama, rapat(p,f), ringan(p,f), kelas, bobot
G = {}
for g in ('rompi', 'ransel', 'kaki', 'lengan', 'lars'):
    D = buka('g-' + g)
    for n, k, t in json.loads(str(D['meta'])): G[n] = (g, k, t, D[n + '_h'].astype(float), D[n + '_hf'], D[n + '_l'].astype(float), D[n + '_lf'])
tutup = [v for n, v in G.items() if n.startswith(('pelat', 'ikat', 'tali_bahu', 'kerah', 'sabuk', 'lutut_alas', 'ransel'))]; oP = np.concatenate([v[5] for v in tutup]); oF = np.concatenate([v[6] + s for v, s in zip(tutup, np.cumsum([0] + [len(v[5]) for v in tutup[:-1]]))]); TT = BVHTree.FromPolygons(oP.tolist(), oF.tolist())
def buang_tertutup(p, f, ring, lebih=None):
    c = p[f].mean(1); n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; h = np.array([TT.ray_cast(Vector(a + b * .0005), Vector(b), .045)[0] is not None for a, b in zip(c, n)])
    h &= (abs(c[:, 0]) < .1) & (c[:, 1] > 1.13) & (c[:, 1] < 1.43) | (c[:, 1] < 1.0) * (lebih is None)
    if lebih is not None: h |= lebih(c)
    for _ in range(ring): v = np.zeros(len(p), bool); v[f[~h].ravel()] = True; h &= ~v[f].any(1)
    f = f[~h]; u = np.unique(f); r = np.full(len(p), -1); r[u] = np.arange(len(u)); return p[u], r[f]
for n, tri in (('celana', 7600), ('jaket', 11000)):
    D = buka(n); o = mesh(n, D['p'], D['f']); terap(o, 'DECIMATE', ratio=tri / (2 * len(D['f'])), use_collapse_triangulate=True); p, f = data(o); bpy.data.objects.remove(o)
    p, f = buang_tertutup(p, f, 2, (lambda c: c[:, 1] > 1.066) if n == 'celana' else (lambda c: (c[:, 1] < 1.012) & (abs(c[:, 0]) < .2))); h = mesh(n + '_h', D['p'], D['f']); terap(h, 'SUBSURF', levels=1); hp, hf = data(h); bpy.data.objects.remove(h)
    W = rata(terdekat(p, BB, BW, 12), f, 6)
    for q in 'LR': i, j = BN.index('foot' + q), BN.index('shin' + q); W[:, j] += W[:, i]; W[:, i] = 0  # ujung celana ikut tulang kering, bukan telapak
    PART.append((n, hp, hf, p, f, 0, W)); jam(n, len(f))
kp = np.concatenate([q[3] for q in PART]); kw = np.concatenate([q[6] for q in PART]); I = {n: i for i, n in enumerate(BN)}
WEB = {}
for n, (g, k, t, hp, hf, p, f) in G.items():
    if n in [q[0] for q in MASUK]: continue
    for a, b, v in MASUK:
        if b == n: WEB.setdefault(n, []).append((len(hp), len(hp) + len(G[a][3]), v)); hf = np.concatenate([hf, G[a][4] + len(hp)]); hp = np.concatenate([hp, G[a][3]])
    if len(f) > 250 and not n.startswith(('sabuk', 'lutut_tali', 'paha_tali', 'pita_tim', 'manset')): o = mesh(n, p, f); terap(o, 'DECIMATE', ratio=.74, use_collapse_triangulate=True); p, f = data(o); bpy.data.objects.remove(o)
    W = np.zeros((len(p), 16)); y = p[:, 1]
    if t == 'badan' and g in ('rompi', 'ransel'): c = st(y, 1.1, 1.28); W[:, I['chest']] = c; W[:, I['spine']] = 1 - c
    elif t == 'badan':
        W = rata(terdekat(p, kp, kw, 6), f, 2)
    elif t == 'lars': c = 1 - st(y + np.minimum(0, p[:, 2] + .0) * .5, .085, .165); W[:, I['footR']] = c; W[:, I['shinR']] = 1 - c
    elif t == 'foot': W[:, I['footR']] = 1
    else: W[:, I[t]] = 1
    if n.startswith('lutut'):  # pelindung lutut ikut setengah paha setengah betis supaya tetap menempel di tempurung saat menekuk; talinya menyambung ke situ
        c = st(-p[:, 2], -.01, .05)[:, None] if 'tali' in n else 1; e = np.zeros(16); e[I['shin' + n[-1]]] = e[I['thigh' + n[-1]]] = .5; W = W * (1 - c) + e * c
    PART.append((n, hp, hf, p, f, k, W))
# sisi perlengkapan yang tidak mungkin terlihat (punggung kantong, bagian yang tertanam) dibuang: semua sinar keluarnya terhalang
s = np.cumsum([0] + [len(q[3]) for q in PART]); TS = BVHTree.FromPolygons(np.concatenate([q[3] for q in PART]).tolist(), np.concatenate([q[4] + s[i] for i, q in enumerate(PART)]).tolist()); g1 = (np.arange(18) + .5) / 18; g2 = np.arange(18) * 2.39996; DR = np.stack([np.sqrt(1 - g1 ** 2) * np.cos(g2), np.sqrt(1 - g1 ** 2) * np.sin(g2), g1], 1)
for i, (n, hp, hf, p, f, k, W) in enumerate(PART):
    if i < 2 or G[n][2] == 'badan' and G[n][0] in ('kaki', 'lengan'): continue
    a = p[f]; c = a.mean(1); m = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12; ada = np.zeros(len(f), bool)
    for j in range(len(f)):
        u = np.cross(m[j], (0, 1, 0) if abs(m[j][1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(m[j], u); D = DR[:, :1] * u + DR[:, 1:2] * w + DR[:, 2:] * m[j]
        ada[j] = any(TS.ray_cast(Vector(o + m[j] * .0006), Vector(d), .12)[0] is None for o in (c[j], *(a[j] * .85 + c[j] * .15)) for d in D)
    # serpihan terpencil yang sangat kecil ikut dibuang
    T = {}; [T.setdefault(int(q), []).append(j) for j in np.nonzero(ada)[0] for q in f[j]]; cek = np.zeros(len(f), bool); la = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) / 2
    for j in np.nonzero(ada)[0]:
        if cek[j]: continue
        cek[j] = True; s_ = [j]; g_ = [j]
        while s_:
            for v_ in f[s_.pop()]:
                for q in T[int(v_)]:
                    if not cek[q]: cek[q] = True; s_.append(q); g_.append(q)
        if la[g_].sum() < 6e-5 and len(g_) < 8: ada[g_] = False
    f = f[ada]; u = np.unique(f); r = np.full(len(p), -1); r[u] = np.arange(len(u)); PART[i] = (n, hp, hf, p[u], r[f], k, W[u])
jam('potongan', len(PART), 'segitiga', sum(len(q[4]) for q in PART))
# ── UV ──
obs = []
for n, hp, hf, p, f, k, W in PART:
    o = mesh(n, p, f); obs.append(o); o.data.uv_layers.new(name='UV')
def lipatan(o, id):  # jahitan UV di batas antar petak
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    for e in bm.edges: e.seam = len(e.link_faces) == 2 and bool(id[e.link_faces[0].index] != id[e.link_faces[1].index])
    bm.to_mesh(o.data); bm.free()
KAIN_ID = []
for o in obs[:2]:
    p, f = data(o); c = p[f].mean(1); s = (c[:, 0] > 0).astype(int)
    if o.name == 'celana': id = s * 2 + (c[:, 2] > .01)
    else: t = (abs(c[:, 0]) - .195) * AD[0] + (c[:, 1] - 1.445) * AD[1]; a = (t > -.015) & (abs(c[:, 0]) > .15); id = np.where(a, 2 + s * 2 + (c[:, 2] > .015), (c[:, 2] > .012))
    KAIN_ID.append(id)
def petak(p, f):  # enam arah kotak, lalu tetangga menyamakan diri supaya tidak ada serpihan
    a = p[f]; m = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); A = np.linalg.norm(m, axis=1); m /= A[:, None] + 1e-15; _, _, V = np.linalg.svd((p - p.mean(0))[::max(1, len(p) // 2000)], full_matrices=False); V = np.eye(3) if abs(V).max(1).min() > .93 else V; S6 = np.concatenate([m @ V.T, -m @ V.T], 1)
    E = {}; T = [set() for _ in f]
    for i, q in enumerate(f):
        for j in range(3): k = tuple(sorted((q[j], q[j - 1]))); (T[i].add(E[k]), T[E[k]].add(i)) if k in E else E.__setitem__(k, i)
    id = S6.argmax(1)
    for _ in range(6):
        v = S6 * 1.3
        for i, q in enumerate(T):
            for j in q: v[i, id[j]] += .55
        v[S6 < .15] -= 9; id = v.argmax(1)
    for _ in range(4):  # kelompok sambung; yang kecil ikut tetangga terbesarnya
        kel = np.full(len(f), -1); L = []
        for i in range(len(f)):
            if kel[i] >= 0: continue
            kel[i] = len(L); s = [i]; g = [i]
            while s:
                for j in T[s.pop()]:
                    if kel[j] < 0 and id[j] == id[i]: kel[j] = kel[i]; s.append(j); g.append(j)
            L.append(g)
        lu = np.array([A[g].sum() for g in L]); ubah = False
        for q in np.argsort(lu):
            if len(L[q]) >= 9 and lu[q] > .012 * A.sum(): continue
            c = {}
            for i in L[q]:
                for j in T[i]:
                    if kel[j] != q: c[kel[j]] = c.get(kel[j], 0) + 1
            if c: b = max(c, key=c.get); id[L[q]] = id[L[b][0]]; ubah = True
        if not ubah: break
    return id, kel
def skala(o, kel):  # tiap petak seukuran aslinya (UV dalam meter)
    p, f = data(o); u = np.empty(len(f) * 6, 'f'); L = o.data.uv_layers[0].data; L.foreach_get('uv', u); u = u.reshape(-1, 3, 2); e3 = np.linalg.norm(p[f] - p[np.roll(f, 1, 1)], axis=2); eu = np.linalg.norm(u - np.roll(u, 1, 1), axis=2)
    nf = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in np.unique(kel):
        m = kel == k; q = np.log((eu[m] + 1e-9) / (e3[m] + 1e-9)); w = e3[m]; mu = (q * w).sum() / w.sum()
        if not np.sqrt((w * (q - mu) ** 2).sum() / max(w.sum(), 1e-12)) <= .5:  # hasil bukaan terlalu melar: pakai proyeksi datar
            z = nf[m].sum(0); z = z / np.linalg.norm(z) if np.linalg.norm(z) > 1e-10 else np.array((0, 0, 1.)); x = np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z); x /= np.linalg.norm(x); y = np.cross(z, x); u[m] = np.stack([p[f[m]] @ x, p[f[m]] @ y], -1); continue
        u[m] *= e3[m].sum() / max(eu[m].sum(), 1e-9)
    assert np.isfinite(u).all(), o.name; L.foreach_set('uv', u.ravel())
for i, o in enumerate(obs):
    p, f = data(o); id, kel = petak(p, f) if i > 1 else (KAIN_ID[i], KAIN_ID[i]); lipatan(o, id); pilih(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0); bpy.ops.object.mode_set(mode='OBJECT'); skala(o, kel)
pilih(*obs)
for o, q in zip(obs, PART):  # potongan kecil dan halus dapat petak lebih rapat, yang jarang terlihat lebih renggang
    k = {'lars_tali': .75, 'kabel': .6, 'antena': .5, 'lars': 1.15, 'lars_sol': .8, 'pelat_belakang': .7, 'paha_tali': .8, 'kerah': .8}.get(q[0], 1.2 if q[5] in (3, 5) and not q[0].startswith('ransel') else 1); u = o.data.uv_layers[0].data; a = np.empty(len(u) * 2, 'f'); u.foreach_get('uv', a); u.foreach_set('uv', a * k)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0016, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); jam('UV')
luasU = luas3 = 0
for o, q in zip(obs, PART):
    u = np.empty(len(o.data.loops) * 2, 'f'); o.data.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 3, 2); luasU += abs(np.cross(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0])).sum() / 2; a = q[3][q[4]]; luas3 += np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum() / 2
METER = float(np.sqrt(luas3 / luasU)); print('atlas terisi', round(float(luasU), 3), 'luas', round(float(luas3), 2), 'm2, lebar atlas', round(METER, 3), 'm, mm per titik', round(METER / UK * 1000, 2))
# ── panggang ── tiap pasangan dipindah ke tempatnya sendiri supaya tidak saling tertangkap, lalu semuanya sekali jalan
def gabung(L, n): me = bpy.data.meshes.new(n); return L
sp = lambda i: np.array([(i % 9) * 2.5, 0, (i // 9) * 2.5])
hp = np.concatenate([q[1] + sp(i) for i, q in enumerate(PART)]); s = np.cumsum([0] + [len(q[1]) for q in PART]); hi = bpy.data.meshes.new('rapat'); L4 = np.concatenate([q[2] + s[i] for i, q in enumerate(PART)]).astype(np.int32)
hi.vertices.add(len(hp)); hi.vertices.foreach_set('co', (hp @ G2B).astype('f').ravel()); hi.loops.add(L4.size); hi.loops.foreach_set('vertex_index', L4.ravel()); hi.polygons.add(len(L4)); hi.polygons.foreach_set('loop_start', np.arange(0, L4.size, 4)); hi.update(calc_edges=True); hi.validate(); hi.shade_smooth(); mk = np.full((len(hp), 4), .5, 'f'); [mk.__setitem__(slice(s[i] + a, s[i] + b), v) for i, q in enumerate(PART) for a, b, v in WEB.get(q[0], [])]; hi.color_attributes.new('m', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', mk.ravel()); ho = bpy.data.objects.new('rapat', hi); sc.collection.objects.link(ho); jam('jala rapat', len(L4))
def gabungan(geser):  # semua jala ringan jadi satu
    p = np.concatenate([q[3] + (sp(i) if geser else 0) for i, q in enumerate(PART)]); s = np.cumsum([0] + [len(q[3]) for q in PART]); f = np.concatenate([q[4] + s[i] for i, q in enumerate(PART)]); o = mesh('ringan', p, f); u = o.data.uv_layers.new(name='UV'); a = np.concatenate([(lambda b: (q.data.uv_layers[0].data.foreach_get('uv', b), b)[1])(np.empty(len(q.data.loops) * 2, 'f')) for q in obs]); u.data.foreach_set('uv', a); return o
def bahan(o, img): m = bpy.data.materials.new('b'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t; o.data.materials.clear(); o.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
N = bpy.data.images.new('normal', UK, UK, float_buffer=True, is_data=True); lo = gabungan(True); bahan(lo, N); pilih(ho, lo); bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.0065, max_ray_distance=.016, normal_space='TANGENT'); jam('normal')
mh = bpy.data.materials.new('mh'); mh.use_nodes = True; nt = mh.node_tree; nt.nodes.clear(); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'm'; em = nt.nodes.new('ShaderNodeEmission'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(at.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], ou.inputs[0]); hi.materials.append(mh); IM = bpy.data.images.new('anyam', UK, UK, float_buffer=True, is_data=True); bahan(lo, IM); pilih(ho, lo); bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.0065, max_ray_distance=.016); jam('anyaman'); bpy.data.objects.remove(ho); bpy.data.objects.remove(lo)
A = bpy.data.images.new('teduh', UK // 2, UK // 2, float_buffer=True, is_data=True); lo = gabungan(False); lf = lo.copy(); lf.data = lo.data.copy()  # lars kiri ikut membayangi celana kiri
bahan(lo, A); sc.cycles.samples = 80; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .22; pilih(lo); sc.render.bake.margin = 3; bpy.ops.object.bake(type='AO'); jam('teduh'); bpy.data.objects.remove(lf)
px = lambda im: (lambda b: (im.pixels.foreach_get(b), b.reshape(im.size[1], im.size[0], 4))[1])(np.empty(im.size[0] * im.size[1] * 4, 'f'))
n = px(N); a = px(A)[..., 0]; np.savez_compressed(KERJA + 'panggang.npz', n=n[..., :3].astype(np.float16), a=a.astype(np.float16), m=px(IM)[..., 0].astype(np.float16), meter=METER)
# ── simpan bahan rakitan untuk tahap akhir ──
s = np.cumsum([0] + [len(q[3]) for q in PART]); uv = np.concatenate([(lambda b: (q.data.uv_layers[0].data.foreach_get('uv', b), b)[1])(np.empty(len(q.data.loops) * 2, 'f')) for q in obs]).reshape(-1, 3, 2)
simpan('rakit', p=np.concatenate([q[3] for q in PART]), f=np.concatenate([q[4] + s[i] for i, q in enumerate(PART)]), w=np.concatenate([q[6] for q in PART]), k=np.concatenate([np.full(len(q[3]), q[5]) for q in PART]), b=np.concatenate([np.full(len(q[3]), i) for i, q in enumerate(PART)]), uv=uv, nama=np.array([q[0] for q in PART]), meter=np.array(METER)); jam('selesai')
