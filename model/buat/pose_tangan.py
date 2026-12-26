# Tahap 1b: tangan MakeHuman ditekuk mengikuti genggaman game. Sasaran tiap ruas jari sama dengan public/js/hands.js, dalam ruang senjata.
# Hasil: $KERJA/tangan-R.npz dan tangan-L.npz: jala kulit tertutup (p,f), sendi (s: 5 jari x 4 titik), pergelangan, arah punggung tiap jari
import bpy, sys, os; sys.path.insert(0, os.path.dirname(__file__))
from bentuk import *
from rangka import *
WRIST = {'R': (.038, -.049, .092), 'L': (-.0365, -.0655, .0925)}; ELBOW = {'R': (.143, -.323, .935), 'L': (-.241, -.386, .89)}
# bentuk yang digenggam: penampang cembung (a,b) dan setengah lebarnya. Kanan: gagang (z,y) dengan lebar x. Kiri: popor depan (x,y) sepanjang z.
GENGGAM = {'R': (np.array([(-.046, .05), (-.036, -.004), (-.014, -.075), (.05, -.075), (.03, -.02), (.007, .022), (-.006, .05)]), .0155), 'L': (np.array([(-.0245, .075), (-.0245, .014), (-.0195, .0085), (.0195, .0085), (.0245, .014), (.0245, .075)]), .5)}
def jarak(sisi, P):  # jarak titik ke benda yang digenggam (di dalam = negatif)
    V, h = GENGGAM[sisi]; a, b, c = (P[:, 2], P[:, 1], P[:, 0]) if sisi == 'R' else (P[:, 0], P[:, 1], P[:, 2]); d = np.full(len(P), 1e9); m = np.full(len(P), -1e9); n = len(V); lu_ = sum(V[i - 1][0] * V[i][1] - V[i][0] * V[i - 1][1] for i in range(n)); s = 1 if lu_ > 0 else -1
    for i in range(n): p, q = V[i - 1], V[i]; e = q - p; wx, wy = a - p[0], b - p[1]; t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(wx - e[0] * t, wy - e[1] * t)); m = np.maximum(m, s * (wx * e[1] - wy * e[0]) / np.hypot(*e))
    d = np.where(m > 0, d, m); z = abs(c) - h; return np.where((d > 0) & (z > 0), np.hypot(np.maximum(d, 0), np.maximum(z, 0)), np.maximum(d, z))
# jempol, telunjuk, tengah, manis, kelingking
SASARAN = {'R': [[(.014, .026, .032), (-.012, .0295, .022), (-.0235, .0285, .004), (-.0265, .026, -.021)], [(.031, .021, -.006), (.0245, .021, -.034), (.012, .019, -.046), (-.002, .0165, -.0495)]] + [[(.034, y, -.012), (.0215, y - .002, -.042), (-.012, y - .003, -.0415), (-.026, y - .003, -.018)] for y in (0, -.0205, -.04)],
           'L': [[(-.03, -.031, .03), (-.036, .0, .01), (-.0365, .02, -.012), (-.035, .036, -.032)]] + [[(-.004 + i * .004, -.012, z + .012), (.03, .0, z), (.036, .028, z), (.032, .05, z)] for i, z in enumerate((-.032, -.0108, .0104, .0316))]}
P0 = game(B); jt = lambda g: P0[idx('joint-r-' + g)].mean(0); W0 = jt('hand'); E0 = jt('elbow'); S0 = np.array([[jt(f'finger-{i}-{j}') for j in (1, 2, 3, 4)] for i in (1, 2, 3, 4, 5)])
fb = [[c[0] - 1 for c in q] for q in F['body']]; ua = (W0 - E0) / np.linalg.norm(W0 - E0); ok = ((P0 - W0) @ ua > -.095) & (P0[:, 0] > .36); fb = [q for q in fb if ok[q].all()]; ib = np.unique(np.concatenate(fb)); re = np.full(len(P0), -1); re[ib] = np.arange(len(ib)); fb = [[int(re[i]) for i in q] for q in fb]; p0 = P0[ib]
nz = lambda v: v / np.linalg.norm(v)
def putar(a, t): a = nz(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
# bobot tiap ruas
me = bpy.data.meshes.new('t'); me.from_pydata(p0, [], fb); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob); ar = bpy.data.objects.new('r', bpy.data.armatures.new('r')); bpy.context.collection.objects.link(ar); bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT')
seg = [('lengan', E0 * .4 + W0 * .6, W0)] + [(f'telapak{i}', W0 * .9 + S0[i, 0] * .1, S0[i, 0]) for i in range(1, 5)] + [(f'{i}-{j}', S0[i, j], S0[i, j + 1]) for i in range(5) for j in range(3)]
for n, a, b in seg: e = ar.data.edit_bones.new(n); e.head = a; e.tail = b
bpy.ops.object.mode_set(mode='OBJECT'); ob.select_set(True); ar.select_set(True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
NB = 17; W = np.zeros((len(p0), NB)); nb = lambda n: 0 if n == 'lengan' else 1 if n[0] == 't' else 2 + int(n[0]) * 3 + int(n[2]); gi = {g.index: nb(g.name) for g in ob.vertex_groups}
for v in me.vertices:
    for g in v.groups: W[v.index, gi[g.group]] += g.weight
print('tanpa bobot', int((W.sum(1) < .01).sum())); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
for sisi in 'RL':
    m = np.array([1 if sisi == 'R' else -1, 1, 1.]); s0 = S0 * m; w0 = W0 * m; e0 = E0 * m; p = p0 * m; Q = np.array(SASARAN[sisi], float); Wq = np.array(WRIST[sisi]); lu = nz(np.array(ELBOW[sisi]))
    pal = nz(np.cross(s0[1, 0] - w0, s0[4, 0] - w0)); t3 = s0[2, 3] - s0[2, 0]; a3 = nz(s0[2, 0] - w0); pal = pal if (t3 - (t3 @ a3) * a3) @ pal > 0 else -pal  # ke arah telapak
    flex = [None] * 5
    for i in range(1, 5): flex[i] = nz(np.cross(nz(s0[i, 1] - s0[i, 0]), pal))
    d1 = nz(s0[0, 2] - s0[0, 1]); d2 = nz(s0[0, 3] - s0[0, 2]); k = np.cross(d1, d2); ref = nz(np.cross(d1, nz(s0[1, 0] - s0[0, 1]))); flex[0] = nz(nz(k) * .5 + ref * .5) if k @ ref > 0 else ref
    def maju(x):  # sudut -> matriks tiap tulang
        R0 = putar(x[:3] + 1e-9, np.linalg.norm(x[:3])); T0 = x[3:6]; M = [None] * NB; M[1] = (R0, T0 + w0 - R0 @ w0); s = np.zeros((5, 4, 3)); o = 6
        for i in range(5):
            R = R0; c = R0 @ (s0[i, 0] - w0) + w0 + T0; s[i, 0] = c
            for j in range(3):
                if j == 0: n = nz(np.cross(flex[i], s0[i, 1] - s0[i, 0])); r = putar(flex[i], x[o]) @ putar(n, x[o + 1]) @ putar(s0[i, 1] - s0[i, 0], x[o + 2]); o += 3
                else: r = putar(flex[i], x[o]); o += 1
                R = R @ r; M[2 + i * 3 + j] = (R, c - R @ s0[i, j]); c = c + R @ (s0[i, j + 1] - s0[i, j]); s[i, j + 1] = c
        return M, s
    awal = np.zeros(6 + 25); A = np.concatenate([[w0], s0[1:, 0]]); Bq = np.concatenate([[Wq], Q[1:, 0]]); ca, cb = A.mean(0), Bq.mean(0); U, _, Vt = np.linalg.svd((A - ca).T @ (Bq - cb)); D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ D @ U.T
    an = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)); awal[:3] = nz(np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])) * an; awal[3:6] = cb + R @ (w0 - ca) - w0
    x = awal.copy(); lo = np.full(31, -9.); hi = np.full(31, 9.); mid = np.zeros(31); wt = np.zeros(31)
    for i in range(5):
        o = 6 + i * 5
        if i: lo[o:o + 5] = np.radians([-15, -14, -8, 0, 0]); hi[o:o + 5] = np.radians([95, 14, 8, 110, 72]); mid[o:o + 5] = np.radians([40, 0, 0, 55, 35]); wt[o:o + 5] = [.0015, .006, .02, .0015, .003]
        else: lo[o:o + 5] = np.radians([-45, -50, -50, -10, -10]); hi[o:o + 5] = np.radians([45, 50, 50, 55, 70]); wt[o:o + 5] = [.004, .004, .006, .004, .004]
        x[o:o + 5] = mid[o:o + 5]
    bw = np.array([[0, .12, .25, .3]] + ([[.1, .4, .7, 1]] + [[.15, .25, .3, .3]] * 3 if sisi == 'R' else [[.1, .2, .3, .3]] * 4))[..., None]
    RJ = np.array([.0118, .0104, .0108, .0104, .0094]) + .0014; fe = nz(e0 - w0); TB = np.array([[1, .97, .84]] * 5) * RJ[:, None]
    def sisa(x, a=1.):  # a: 0 = ikuti titik sasaran saja, 1 = utamakan sentuhan ke senjata
        M, s = maju(x); wr = x[3:6] + w0; r = np.stack([s[:, :-1] * (1 - k) + s[:, 1:] * k for k in (.3, .75)], 2).reshape(-1, 3); d = jarak(sisi, r).reshape(5, 3, 2) - TB[..., None]; w = np.where(d < 0, 2.2, .55); w[0, 0] *= .25
        if sisi == 'R': w[1] = np.where(d[1] < 0, w[1], 0)
        tl = np.concatenate([s[1:, 0] * k + wr * (1 - k) for k in (.95, .7, .45)]); e = jarak(sisi, tl) - np.repeat([.0135, .0165, .02], 4); w2 = np.where(e < 0, 1.6, .22)
        return np.concatenate([((s - Q) * (bw * a + BW0 * (1 - a))).ravel(), (wr - Wq) * .1, (x - mid) * wt, (d * w * a).ravel(), e * w2 * a, (M[1][0] @ fe - lu) * .018])
    BW0 = np.array([[0, .3, .6, .7]] + [[.4, .8, 1, 1]] * 4)[..., None]; LANGKAH = [(0, 60), (.15, 25), (.4, 25), (1, 90)] if sisi == 'L' else [(1, 120)]
    for a_, it in [(a, i) for a, n in LANGKAH for i in range(n)]:
        if it == 0: lam = 1e-3; f0 = sisa(x, a_); henti = False
        if henti: continue
        Jm = np.stack([(sisa(x + np.eye(31)[k] * 1e-5, a_) - f0) / 1e-5 for k in range(31)], 1); h = np.linalg.solve(Jm.T @ Jm + lam * np.diag((Jm ** 2).sum(0) + 1e-7), -Jm.T @ f0); y = np.clip(x + h, lo, hi); f1 = sisa(y, a_)
        if f1 @ f1 < f0 @ f0:
            selesai = f0 @ f0 - f1 @ f1 < 1e-10; x, f0, lam = y, f1, lam * .4
            henti = selesai
        else: lam *= 4
    M, s = maju(x); r = np.stack([s[:, :-1] * (1 - k) + s[:, 1:] * k for k in (.3, .75)], 2).reshape(-1, 3); print(sisi, 'celah ke senjata mm', ((jarak(sisi, r).reshape(5, 3, 2) - TB[..., None]) * 1000).round(1).reshape(5, 6).tolist()); err = np.linalg.norm(s - Q, axis=2) * 1000; print('  selisih ujung mm', err[:, 3].round(1).tolist()); print('  sudut', np.degrees(x[6:]).round(0).reshape(5, 5).tolist()); wr = x[3:6] + w0
    # lengan bawah searah siku game; puntirannya dibuat sekecil mungkin terhadap telapak
    R0 = M[1][0]; a = nz(R0 @ (e0 - w0)); lu = nz(lu * .42 + a * .58) if sisi == 'L' else lu; b = lu; v = np.cross(a, b); Rl = putar(v, np.arctan2(np.linalg.norm(v), a @ b)) @ R0; print('  tekuk pergelangan', round(float(np.degrees(np.arccos(a @ b)))), 'pergelangan', wr.round(4).tolist(), 'arah lengan', lu.round(4).tolist()); M[0] = (Rl, wr - Rl @ w0)
    def dq(R, t):
        q = np.array(mathutils.Matrix(R.tolist()).to_quaternion()); w, v = q[0], q[1:]; return q, .5 * np.concatenate([[-t @ v], w * t + np.cross(t, v)])
    import mathutils
    DQ = [dq(*q) for q in M]; qr = np.array([d[0] for d in DQ]); qd = np.array([d[1] for d in DQ]); sg = np.sign(qr @ qr[1]); qr *= sg[:, None]; qd *= sg[:, None]
    r = W @ qr; d = W @ qd; n = np.linalg.norm(r, axis=1, keepdims=True); r /= n; d /= n; w_, v_ = r[:, :1], r[:, 1:]; g = p + 2 * np.cross(v_, np.cross(v_, p) + w_ * p) + 2 * (w_ * d[:, 1:] - d[:, :1] * v_ + np.cross(v_, d[:, 1:]))
    pun = np.array([-(M[2 + i * 3 + j][0] @ nz(np.cross(flex[i], s0[i, j + 1] - s0[i, j]))) for i in range(5) for j in range(3)]).reshape(5, 3, 3)  # punggung ruas
    # haluskan (Catmull-Clark) lalu tutup ujung lengan
    q = bpy.data.meshes.new('s'); q.from_pydata(g, [], [c if sisi == 'R' else c[::-1] for c in fb]); o = bpy.data.objects.new('s', q); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); md = o.modifiers.new('h', 'CORRECTIVE_SMOOTH'); o.modifiers.remove(md)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.region_to_loop(); bpy.ops.mesh.edge_face_add(); bpy.ops.object.mode_set(mode='OBJECT'); md = o.modifiers.new('s', 'SUBSURF'); md.levels = 3; bpy.ops.object.modifier_apply(modifier='s'); q = o.data; vp = np.empty(len(q.vertices) * 3, 'f'); q.vertices.foreach_get('co', vp)
    vq = vp.reshape(-1, 3).astype(float); dj = jarak(sisi, vq); print('  titik tertanam', int((dj < -.0005).sum()), 'terdalam mm', round(float(dj.min() * 1000), 1), vq[dj.argmin()].round(3))
    simpan('tangan-' + sisi, p=vp.reshape(-1, 3), f=np.array([list(c.vertices) for c in q.polygons]), s=s, w=wr, u=lu, g=pun, q=Q)
