# Tahap 5: dua tingkat rincian (dekat, sedang), tekstur, dan kerangka -> model/badan.blend. Setelah itu jalankan model/ekspor-badan.py.
import bpy, sys, os; sys.path.insert(0, os.path.dirname(__file__))
from rangka import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; D = buka('rakit'); B = np.load(KERJA + 'panggang.npz'); nama = [str(q) for q in D['nama']]; KEL = os.path.dirname(__file__)
def blur2(A, s): r = int(np.ceil(s * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); return (lambda P: sum(k[j] * P[:, j:j + A.shape[1]] for j in range(2 * r + 1)))(np.pad((lambda P: sum(k[i] * P[i:i + A.shape[0]] for i in range(2 * r + 1)))(np.pad(A, ((r, r), (0, 0)), 'edge')), ((0, 0), (r, r)), 'edge'))
# ── tekstur ── normal; lalu merah = keteduhan, hijau = lengkung (tepi menonjol terang, celah gelap), biru = 1 anyaman terang, 0 tali hitam, 0,5 polos
n = B['n'].astype('f'); H = n.shape[0]; kos = n.sum(-1) < .05; n[kos] = (.5, .5, 1); a = blur2(B['a'].astype('f'), .8); print('teduh persentil', np.percentile(a[a > .02], [5, 25, 50, 75, 95]).round(2)); a = np.clip(a / np.percentile(a[a > .02], 92), 0, 1) ** .9; a = np.repeat(np.repeat(a, 2, 0), 2, 1); a = blur2(a, 1.2)
x, y = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; L = lambda s: (lambda X, Y: np.gradient(X, axis=1) + np.gradient(Y, axis=0))(blur2(x, s), blur2(y, s)); c = L(1.2) * 1.6 + L(4) * 3.5; c = np.clip(.5 + .5 * np.tanh(c * 1.5), 0, 1); print('lengkung', np.percentile(c, [2, 50, 98]).round(2))
def gambar(nm, A): im = bpy.data.images.new(nm, H, H, is_data=True); q = np.ones((H, H, 4), 'f'); q[..., :3] = A; im.pixels.foreach_set(q.ravel()); im.pack(); im.colorspace_settings.name = 'Non-Color'; return im
n[-8:, -8:] = (.5, .5, 1); a[-8:, -8:] = 1; c[-8:, -8:] = .5; kos[-8:, -8:] = True  # titik polos untuk tangan (PLAIN di badan.js)
IN = gambar('badan_normal', n); IO = gambar('badan_teduh', np.stack([a, c, np.where(kos, .5, blur2(np.clip(B['m'].astype('f'), 0, 1), .7))], -1))
m = bpy.data.materials.new('badan'); m.use_nodes = True; nt = m.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = IN; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(ti.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
to = nt.nodes.new('ShaderNodeTexImage'); to.image = IO; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bs.inputs['Metallic'])
# ── kerangka ──
ar = bpy.data.objects.new('kerangka', bpy.data.armatures.new('kerangka')); sc.collection.objects.link(ar); bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT'); IBU = {'spine': 'hips', 'chest': 'spine', 'head': 'chest'}
for q in 'LR': IBU |= {'arm' + q: 'chest', 'fore' + q: 'arm' + q, 'hand' + q: 'fore' + q, 'thigh' + q: 'hips', 'shin' + q: 'thigh' + q, 'foot' + q: 'shin' + q}
for b in BN: e = ar.data.edit_bones.new(b); e.head = J[b] @ G2B; e.tail = e.head + __import__('mathutils').Vector((0, 0, .08)); e.parent = ar.data.edit_bones.get(IBU.get(b, ''))
bpy.ops.object.mode_set(mode='OBJECT')
def buat(nm, p, f, w, k, uv):
    me = bpy.data.meshes.new(nm); me.from_pydata(p @ G2B, [], f.tolist()); me.shade_smooth(); u = me.uv_layers.new(name='UV'); u.data.foreach_set('uv', uv.astype('f').ravel()); me.attributes.new('_kelas', 'FLOAT', 'POINT').data.foreach_set('value', k.astype('f')); me.materials.append(m); o = bpy.data.objects.new(nm, me); sc.collection.objects.link(o)
    q = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, q, 1); ww[ww < .02] = 0; ww /= ww.sum(1, keepdims=True); G = [o.vertex_groups.new(name=b) for b in BN]
    for i in range(len(p)):
        for j, z in zip(q[i], ww[i]):
            if z > 0: G[j].add([i], float(z), 'REPLACE')
    o.parent = ar; o.modifiers.new('rangka', 'ARMATURE').object = ar; return o
def sari(o):
    me = o.data; N = len(me.vertices); p = np.empty(N * 3, 'f'); me.vertices.foreach_get('co', p); f = np.array([list(q.vertices) for q in me.polygons]); uv = np.empty(len(f) * 6, 'f'); me.uv_layers[0].data.foreach_get('uv', uv); k = np.empty(N, 'f'); me.attributes['_kelas'].data.foreach_get('value', k); w = np.zeros((N, 16))
    for v in me.vertices:
        for g in v.groups: w[v.index, g.group] = g.weight
    return p.reshape(-1, 3) @ B2G, f, w, k, uv.reshape(-1, 3, 2)
def kiri(T, sel):  # lars kiri: cerminan yang kanan, tekstur sama
    p, f, w, k, uv = T; g = f[sel]; u = np.unique(g); r = np.full(len(p), -1); r[u] = np.arange(len(u)); q = p[u] * (-1, 1, 1); W = w[u][:, [BN.index(b[:-1] + ('L' if b[-1] == 'R' else 'R')) if b[-1] in 'LR' else i for i, b in enumerate(BN)]]; return np.concatenate([p, q]), np.concatenate([f, r[g][:, ::-1] + len(p)]), np.concatenate([w, W]), np.concatenate([k, k[u]]), np.concatenate([uv, uv[sel][:, ::-1]])
p, f, w, k, b, uv = (D[q] for q in ('p', 'f', 'w', 'k', 'b', 'uv')); lars = np.array([q.startswith('lars') for q in nama]); fb = b[f[:, 0]]
dekat = buat('dekat', *kiri((p, f, w, k, uv), lars[fb])); print('dekat', len(dekat.data.polygons), 'segitiga', len(dekat.data.vertices), 'titik')
# sedang: potongan kecil ditinggal, sisanya disederhanakan
kecil = np.array([q.startswith(('kabel', 'lars_tali', 'pita', 'kancing', 'peta_tarik', 'gesper', 'samping_kancing', 'obat_tutup', 'lars_pelipit', 'ransel_gesper', 'ransel_gagang', 'pistol_isi')) and not q.startswith('pita_tim') for q in nama]); s = ~kecil[fb]; g = f[s]; u = np.unique(g); r = np.full(len(p), -1); r[u] = np.arange(len(u))
t = buat('t', p[u], r[g], w[u], k[u], uv[s]); t.modifiers.clear(); bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); bpy.context.view_layer.objects.active = t; md = t.modifiers.new('d', 'DECIMATE'); md.ratio = float(os.environ.get('SEDANG', '9500')) / len(g); md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); T = sari(t); bpy.data.objects.remove(t)
c = T[0][T[1]].mean(1); kk = T[3].round()[T[1][:, 0]]; sedang = buat('sedang', *kiri((*T[:3], T[3].round(), T[4]), np.isin(kk, (8, 9)))); sedang.location = (1.4, 0, 0); print('sedang', len(sedang.data.polygons), 'segitiga')
sc['meter'] = float(D['meter']); dekat['meter'] = float(D['meter']); sc.render.filepath = '//'; out = os.path.abspath(os.path.join(KEL, '..', 'badan.blend')); bpy.data.libraries.write(out, {sc}, compress=True); print('BLEND', round(os.path.getsize(out) / 1e6, 2), 'MB')
