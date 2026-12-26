# Tahap 1: tubuh dasar MakeHuman, diposekan ke kerangka game (soldier.js), beserta bobot tulangnya.
# Hasil: $KERJA/tubuh.npz dalam ruang game (y atas, muka ke -z, meter)
import bpy, sys, os; sys.path.insert(0, os.path.dirname(__file__))
from bentuk import *
from rangka import *
jt = {g[6:]: game(B[idx(g)].mean(0)) for g in F if g.startswith('joint-')}
P = game(B); s = {'L': 'l', 'R': 'r'}
def quads(g): return [[c[0] - 1 for c in f] for f in F[g]]
fb = quads('body'); ib = np.unique(np.concatenate(fb)); re = np.full(len(P), -1); re[ib] = np.arange(len(ib)); fb = [[int(re[i]) for i in f] for f in fb]; pb = P[ib]
# kerangka pada pose MakeHuman, hanya untuk mencari bobot
SEG = {'hips': ('pelvis', 'spine-4'), 'spine': ('spine-4', 'spine-2'), 'chest': ('spine-2', 'neck'), 'head': ('neck', 'head-2')}
for n, k in s.items(): SEG |= {'arm' + n: (k + '-shoulder', k + '-elbow'), 'fore' + n: (k + '-elbow', k + '-hand'), 'hand' + n: (k + '-hand', k + '-hand-2'), 'thigh' + n: (k + '-upper-leg', k + '-knee'), 'shin' + n: (k + '-knee', k + '-ankle'), 'foot' + n: (k + '-ankle', k + '-foot-2')}
me = bpy.data.meshes.new('t'); me.from_pydata(pb @ G2B, [], fb); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob)
ar = bpy.data.objects.new('r', bpy.data.armatures.new('r')); bpy.context.collection.objects.link(ar); bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT')
for n in BN: e = ar.data.edit_bones.new(n); e.head = jt[SEG[n][0]] @ G2B; e.tail = jt[SEG[n][1]] @ G2B
bpy.ops.object.mode_set(mode='OBJECT'); ob.select_set(True); ar.select_set(True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W = np.zeros((len(pb), len(BN))); gi = {g.index: BN.index(g.name) for g in ob.vertex_groups}
for v in me.vertices:
    for g in v.groups: W[v.index, gi[g.group]] = g.weight
print('tanpa bobot', int((W.sum(1) < .01).sum())); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
# batang tubuh: ketinggian disesuaikan; anggota badan: tiap ruas dipasang ke sendi game
ky, kv = [.0, .966, 1.10, 1.25, 1.417, 1.522, 1.6632, 2], [-.036, .93, 1.075, 1.245, 1.445, 1.532, 1.6632, 2]
def torso(p): return np.stack([p[:, 0] * 1.06, np.interp(p[:, 1], ky, kv), p[:, 2] - .025], 1)
def ruas(p, a, b, A, Bb, w):
    a, b, A, Bb = map(np.asarray, (a, b, A, Bb)); u = (b - a) / np.linalg.norm(b - a); v = (Bb - A) / np.linalg.norm(Bb - A); c = np.cross(u, v); d = u @ v; K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); R = np.eye(3) + K + K @ K / (1 + d)
    q = p - a; t = q @ u; r = q - t[:, None] * u; return A + (r * w + (t * np.linalg.norm(Bb - A) / np.linalg.norm(b - a))[:, None] * u) @ R.T
def warp(p, W):
    o = np.zeros_like(p)
    for i, n in enumerate(BN):
        if W[:, i].max() == 0: continue
        if n in ('hips', 'spine', 'chest', 'head'): q = torso(p)
        else:
            k = n[:-1]; N = n[-1]; a, b = SEG[n]; A = J[n]
            E = {'arm': J.get('fore' + N), 'fore': J['hand' + N], 'thigh': J['shin' + N], 'shin': J['foot' + N]}.get(k)
            if k == 'hand': E = A + np.array([(-1 if N == 'L' else 1) * AD[0], AD[1], 0]) * .05
            if k == 'foot': E = A + np.array([0, -.062, -.2])
            q = ruas(p, jt[a], jt[b], A, E, {'arm': 1.1, 'fore': 1.08, 'thigh': 1.04, 'shin': 1.04}.get(k, 1))
        o += W[:, i:i + 1] * q
    return o
T0 = warp(pb, W)
# selubung ketat MakeHuman: dasar pola seragam
ft = quads('helper-tights'); it = np.unique(np.concatenate(ft)); re[:] = -1; re[it] = np.arange(len(it)); ft = [[int(re[i]) for i in f] for f in ft]; pt = P[it]
Wt = np.zeros((len(pt), len(BN)))
for i, q in enumerate(pt): d = ((pb - q) ** 2).sum(1); k = np.argsort(d)[:6]; w = 1 / (d[k] + 1e-6); Wt[i] = (w[:, None] * W[k]).sum(0) / w.sum()
simpan('tubuh', p=T0, f=np.array([f if len(f) == 4 else f + f[:1] for f in fb]), w=W, tp=warp(pt, Wt), tf=np.array([f if len(f) == 4 else f + f[:1] for f in ft]), tw=Wt)
for y in (.95, 1.1, 1.2, 1.3, 1.4): q = T0[(abs(T0[:, 1] - y) < .02) & (abs(T0[:, 0]) < .2)]; print(y, q.min(0).round(3), q.max(0).round(3))
