# Alat bersama untuk merakit jala ringan: petak UV, panggang dari jala rapat, dan tekstur. Dipakai rakit.py (badan, tangan, helm) dan rakit_tangan.py (tangan sudut pandang sendiri).
import bpy, bmesh, os
from rangka import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mesh(n, p, f, halus=True): me = bpy.data.meshes.new(n); me.from_pydata(p @ G2B, [], f.tolist()); (me.shade_smooth() if halus else None); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
def pilih(*L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[-1]
def terap(o, t, **k): pilih(o); m = o.modifiers.new('m', t); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
def data(o): me = o.data; p = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', p); return p.reshape(-1, 3) @ B2G, np.array([list(q.vertices) for q in me.polygons])
def lipatan(o, id):  # jahitan UV di batas antar petak
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    for e in bm.edges: e.seam = len(e.link_faces) == 2 and bool(id[e.link_faces[0].index] != id[e.link_faces[1].index])
    bm.to_mesh(o.data); bm.free()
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
def bahan(o, img): m = bpy.data.materials.new('b'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t; o.data.materials.clear(); o.data.materials.append(m)
px = lambda im: (lambda b: (im.pixels.foreach_get(b), b.reshape(im.size[1], im.size[0], 4))[1])(np.empty(im.size[0] * im.size[1] * 4, 'f'))
def isi_uv(o): b = np.empty(len(o.data.loops) * 2, 'f'); o.data.uv_layers[0].data.foreach_get('uv', b); return b
def kemas(obs):  # semua petak masuk satu atlas; hasil: lebar atlas dalam meter
    pilih(*obs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0016, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
def bukaan(o, id): lipatan(o, id); pilih(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0); bpy.ops.object.mode_set(mode='OBJECT')
def kali_uv(o, k): a = isi_uv(o); o.data.uv_layers[0].data.foreach_set('uv', a * k)
def panggang(PART, obs, UK, jauh=(), sinar=80, jam=print):  # PART: nama, rapat, ringan, kelas, topeng (titik jala rapat). Hasil: normal, keteduhan, topeng
    sp = lambda i: np.array([(i % 9) * 2.5, 0, (i // 9) * 2.5]); hp = np.concatenate([q[1] + sp(i) for i, q in enumerate(PART)]); s = np.cumsum([0] + [len(q[1]) for q in PART]); hi = bpy.data.meshes.new('rapat'); L4 = np.concatenate([q[2] + s[i] for i, q in enumerate(PART)]).astype(np.int32)  # tiap pasangan di tempatnya sendiri supaya tidak saling tertangkap
    hi.vertices.add(len(hp)); hi.vertices.foreach_set('co', (hp @ G2B).astype('f').ravel()); hi.loops.add(L4.size); hi.loops.foreach_set('vertex_index', L4.ravel()); hi.polygons.add(len(L4)); hi.polygons.foreach_set('loop_start', np.arange(0, L4.size, 4)); hi.update(calc_edges=True); hi.validate(); hi.shade_smooth(); mk = np.repeat(np.concatenate([q[6] for q in PART]).astype('f')[:, None], 4, 1); hi.color_attributes.new('m', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', mk.ravel()); ho = bpy.data.objects.new('rapat', hi); sc.collection.objects.link(ho); jam('jala rapat', len(L4))
    def gabungan(geser):
        p = np.concatenate([q[3] + (sp(i) if geser else np.array((0, 4., 0)) if jauh and q[0].startswith(jauh) else 0) for i, q in enumerate(PART)]) ; s = np.cumsum([0] + [len(q[3]) for q in PART]); f = np.concatenate([q[4] + s[i] for i, q in enumerate(PART)]); o = mesh('ringan', p, f); o.data.uv_layers.new(name='UV').data.foreach_set('uv', np.concatenate([isi_uv(q) for q in obs])); return o
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
    N = bpy.data.images.new('normal', UK, UK, float_buffer=True, is_data=True); lo = gabungan(True); bahan(lo, N); pilih(ho, lo); bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.0065, max_ray_distance=.016, normal_space='TANGENT'); jam('normal')
    mh = bpy.data.materials.new('mh'); mh.use_nodes = True; nt = mh.node_tree; nt.nodes.clear(); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'm'; em = nt.nodes.new('ShaderNodeEmission'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(at.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], ou.inputs[0]); hi.materials.append(mh); IM = bpy.data.images.new('anyam', UK, UK, float_buffer=True, is_data=True); bahan(lo, IM); pilih(ho, lo); bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.0065, max_ray_distance=.016); jam('topeng'); bpy.data.objects.remove(ho); bpy.data.objects.remove(lo)
    A = bpy.data.images.new('teduh', UK // 2, UK // 2, float_buffer=True, is_data=True); lo = gabungan(False); bahan(lo, A); sc.cycles.samples = sinar; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .22; pilih(lo); sc.render.bake.margin = 3; bpy.ops.object.bake(type='AO'); jam('teduh'); bpy.data.objects.remove(lo); return px(N)[..., :3], px(A)[..., 0], px(IM)[..., 0]
def lebar_atlas(PART, obs, UK):
    U = M = 0
    for o, q in zip(obs, PART): u = isi_uv(o).reshape(-1, 3, 2); a, b = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; U += abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2; a = q[3][q[4]]; M += np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum() / 2
    w = float(np.sqrt(M / U)); print('atlas terisi', round(float(U), 3), 'luas', round(float(M), 2), 'm2, lebar atlas', round(w, 3), 'm, mm per titik', round(w / UK * 1000, 2)); return w
def blur2(A, s): r = int(np.ceil(s * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); return (lambda P: sum(k[j] * P[:, j:j + A.shape[1]] for j in range(2 * r + 1)))(np.pad((lambda P: sum(k[i] * P[i:i + A.shape[0]] for i in range(2 * r + 1)))(np.pad(A, ((r, r), (0, 0)), 'edge')), ((0, 0), (r, r)), 'edge'))
def gambar(nm, A): H = len(A); im = bpy.data.images.new(nm, H, H, is_data=True); q = np.ones((H, H, 4), 'f'); q[..., :3] = A; im.pixels.foreach_set(q.ravel()); im.pack(); im.colorspace_settings.name = 'Non-Color'; return im
def bahan_atlas(nama, n, a, topeng):  # tekstur: normal; lalu merah = keteduhan, hijau = lengkung (tepi menonjol terang, celah gelap), biru = topeng warna
    n = np.array(n, 'f'); kos = n.sum(-1) < .05; n[kos] = (.5, .5, 1); a = blur2(np.array(a, 'f'), .8); print('teduh persentil', np.percentile(a[a > .02], [5, 25, 50, 75, 95]).round(2)); a = np.clip(a / np.percentile(a[a > .02], 92), 0, 1) ** .9; a = np.repeat(np.repeat(a, 2, 0), 2, 1); a = blur2(a, 1.2)
    x, y = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; L = lambda s: (lambda X, Y: np.gradient(X, axis=1) + np.gradient(Y, axis=0))(blur2(x, s), blur2(y, s)); c = L(1.2) * 1.6 + L(4) * 3.5; c = np.clip(.5 + .5 * np.tanh(c * 1.5), 0, 1); print('lengkung', np.percentile(c, [2, 50, 98]).round(2))
    n[-8:, -8:] = (.5, .5, 1); a[-8:, -8:] = 1; c[-8:, -8:] = .5; kos[-8:, -8:] = True  # titik polos (PLAIN di badan.js)
    IN = gambar(nama + '_normal', n); IO = gambar(nama + '_teduh', np.stack([a, c, np.where(kos, .5, blur2(np.clip(np.array(topeng, 'f'), 0, 1), .7))], -1))
    m = bpy.data.materials.new(nama); m.use_nodes = True; nt = m.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = IN; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(ti.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    to = nt.nodes.new('ShaderNodeTexImage'); to.image = IO; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bs.inputs['Metallic'])
    return m
