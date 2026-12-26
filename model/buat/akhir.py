# Tahap 5: dua tingkat rincian (dekat, sedang), tekstur, dan kerangka -> model/badan.blend. Setelah itu jalankan model/ekspor-badan.py.
import bpy, sys, os; sys.path.insert(0, os.path.dirname(__file__))
from jala import *
D = buka('rakit'); B = np.load(KERJA + 'panggang.npz'); nama = [str(q) for q in D['nama']]; KEL = os.path.dirname(__file__)
m = bahan_atlas('badan', B['n'], B['a'], B['m'])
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
# ratusan pada _kelas = pilihan perlengkapan kepala: 1 helm, 2 dudukan teropong, 3 pelindung telinga, 4 kacamata turun, 5 kacamata naik
PILIH = {'helm': 1, 'bendera': 1, 'rel': 1, 'lampu': 1, 'nvg': 2, 'telinga': 3, 'mik': 3, 'gt_': 4, 'gn_': 5}; k = k + 100 * np.array([next((v for a, v in PILIH.items() if q.startswith(a)), 0) for q in nama])[b]
dekat = buat('dekat', *kiri((p, f, w, k, uv), lars[fb])); print('dekat', len(dekat.data.polygons), 'segitiga', len(dekat.data.vertices), 'titik')
# sedang: potongan kecil ditinggal, sisanya disederhanakan
kecil = np.array([q.startswith(('kabel', 'lars_tali', 'pita', 'kancing', 'peta_tarik', 'gesper', 'samping_kancing', 'obat_tutup', 'lars_pelipit', 'ransel_gesper', 'ransel_gagang', 'pistol_isi', 'helm_kabel', 'helm_busa', 'mik', 'tali_pgl')) and not q.startswith('pita_tim') for q in nama]); s = ~kecil[fb]; g = f[s]; u = np.unique(g); r = np.full(len(p), -1); r[u] = np.arange(len(u))
t = buat('t', p[u], r[g], w[u], k[u], uv[s]); t.modifiers.clear(); bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); bpy.context.view_layer.objects.active = t; md = t.modifiers.new('d', 'DECIMATE'); md.ratio = float(os.environ.get('SEDANG', '13500')) / len(g); md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); T = sari(t); bpy.data.objects.remove(t)
c = T[0][T[1]].mean(1); kk = T[3].round()[T[1][:, 0]]; sedang = buat('sedang', *kiri((*T[:3], T[3].round(), T[4]), np.isin(kk, (8, 9)))); sedang.location = (1.4, 0, 0); print('sedang', len(sedang.data.polygons), 'segitiga')
sc['meter'] = float(D['meter']); dekat['meter'] = float(D['meter'])
for q in 'RL': T = buka('tangan-' + q); dekat['pergelangan' + q] = [float(v) for v in T['w']]; dekat['arah' + q] = [float(v) for v in T['u']]  # titik pergelangan dan arah lengan bawah dalam ruang senjata
sc.render.filepath = '//'; out = os.path.abspath(os.path.join(KEL, '..', 'badan.blend')); bpy.data.libraries.write(out, {sc}, compress=True); print('BLEND', round(os.path.getsize(out) / 1e6, 2), 'MB')
