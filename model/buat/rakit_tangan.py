# Tahap 4b: tangan sudut pandang sendiri, dengan lengan baju dan atlas sendiri yang lebih rapat -> model/tangan.blend. Setelah itu jalankan model/ekspor-tangan.py.
import bpy, sys, os, json, time; sys.path.insert(0, os.path.dirname(__file__))
from jala import *
T0 = time.time(); jam = lambda *a: print(*a, f'{time.time() - T0:.1f} s', flush=True); UK = int(os.environ.get('UKURAN', '2048')); PART = []
for q in 'RL':
    D = buka('g-tangan' + q)
    for n, k, t in json.loads(str(D['meta'])):
        if n.startswith('fp_pita') and q == 'R': continue
        hp = D[n + '_h'].astype(float); m = D[n + '_m'] * .23 + .27 if n.startswith('sarung') else D[n + '_m'] if n.startswith('kulit') else np.full(len(hp), .5); PART.append((n, hp, D[n + '_hf'], D[n + '_l'].astype(float), D[n + '_lf'], k, m))
# bagian lengan baju yang tertutup manset atau pita tim, dan sisi dalam yang tidak terlihat, dibuang lewat sinar
from mathutils.bvhtree import BVHTree
from mathutils import Vector
for q in 'RL':
    I = [i for i, v in enumerate(PART) if v[0][-1] == q]; s = np.cumsum([0] + [len(PART[i][3]) for i in I]); T = BVHTree.FromPolygons(np.concatenate([PART[i][3] for i in I]).tolist(), np.concatenate([PART[i][4] + s[j] for j, i in enumerate(I)]).tolist()); g1 = (np.arange(20) + .5) / 20; g2 = np.arange(20) * 2.39996; r = np.sqrt(1 - g1 ** 2)
    for i in I:
        n, hp, hf, p, f, k, m = PART[i]; a = p[f]; c = a.mean(1); z = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); z /= np.linalg.norm(z, axis=1, keepdims=True) + 1e-12; ada = np.zeros(len(f), bool)
        for j in range(len(f)): x = np.cross(z[j], (0, 1, 0) if abs(z[j][1]) < .9 else (1, 0, 0)); x /= np.linalg.norm(x); y = np.cross(z[j], x); ada[j] = any(T.ray_cast(Vector(o + z[j] * .0004), Vector(r[h] * np.cos(g2[h]) * x + r[h] * np.sin(g2[h]) * y + g1[h] * z[j]), .16)[0] is None for o in (c[j], *(a[j] * .85 + c[j] * .15)) for h in range(20))
        f = f[ada]; f = f[np.unique(np.sort(f, 1), axis=0, return_index=True)[1]]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; u = np.unique(f); w = np.full(len(p), -1); w[u] = np.arange(len(u)); print(n, len(ada), '->', len(f)); PART[i] = (n, hp, hf, p[u], w[f], k, m)
jam('segitiga', sum(len(q[4]) for q in PART)); obs = []
for n, _, _, p, f, k, _ in PART: o = mesh(n, p, f); obs.append(o); o.data.uv_layers.new(name='UV'); id, kel = petak(p, f); bukaan(o, id); skala(o, kel); kali_uv(o, {'fp_lengan': .42, 'fp_manset': .75, 'fp_pita': .6}.get(n[:-1], 1))
kemas(obs); jam('UV'); W = lebar_atlas(PART, obs, UK)
for i, v in enumerate(PART):  # tangan kiri dijauhkan supaya tidak saling membayangi
    if v[0][-1] == 'L': PART[i] = (v[0], v[1] + (-3, 0, 0), v[2], v[3] + (-3, 0, 0), *v[4:])
SIMPAN = [isi_uv(o) for o in obs]; n, a, m = panggang(PART, obs, UK, (), 96, jam); B = bahan_atlas('tangan', n, a, m)
for o in list(sc.collection.objects): bpy.data.objects.remove(o)
for q in 'RL':
    I = [i for i, v in enumerate(PART) if v[0][-1] == q]; s = np.cumsum([0] + [len(PART[i][3]) for i in I]); p = np.concatenate([PART[i][3] for i in I]) + ((3, 0, 0) if q == 'L' else 0); f = np.concatenate([PART[i][4] + s[j] for j, i in enumerate(I)]); o = mesh('tangan' + q, p, f); o.data.uv_layers.new(name='UV').data.foreach_set('uv', np.concatenate([SIMPAN[i] for i in I])); o.data.attributes.new('_kelas', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate([np.full(len(PART[i][3]), PART[i][5]) for i in I]).astype('f')); o.data.materials.append(B); o['meter'] = W
sc.render.filepath = '//'; out = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'tangan.blend')); bpy.data.libraries.write(out, {sc}, compress=True); jam('BLEND', round(os.path.getsize(out) / 1e6, 2), 'MB')
