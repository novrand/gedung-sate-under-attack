# Tahap 4: rakit. Jala ringan + UV satu atlas, bobot tulang, panggang normal dan keteduhan dari jala rapat, lalu simpan model/badan.blend.
import bpy, bmesh, sys, os, json, time; sys.path.insert(0, os.path.dirname(__file__))
from rangka import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector
T0 = time.time(); jam = lambda *a: print(*a, f'{time.time() - T0:.1f} s', flush=True)
from jala import *
UK = int(os.environ.get('UKURAN', '2048')); AKHIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'badan.blend'))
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
# ── daftar potongan ──
MASUK = [('dada_web', 'pelat_depan', 1), ('ikat_web', 'ikat', 1), ('ransel_web', 'ransel', 1), ('ransel_tali', 'ransel', 0), ('ransel_tali', 'ransel_tutup', 0), ('ransel_tali', 'ransel_saku', 0)]  # anyaman tipis: cukup dipanggang ke induknya, warnanya lewat saluran biru
PART = []  # nama, rapat(p,f), ringan(p,f), kelas, bobot
G = {}
for g in ('rompi', 'ransel', 'kaki', 'lengan', 'lars', 'helm', 'tanganR', 'tanganL'):
    D = buka('g-' + g)
    for n, k, t in json.loads(str(D['meta'])):
        if n.startswith('fp_'): continue
        G[n] = (g, k, t, D[n + '_h'].astype(float), D[n + '_hf'], D[n + '_l'].astype(float), D[n + '_lf'])
TOP = {}
for q in 'RL':  # tangan: dari ruang senjata ke pose istirahat badan (sama dengan HQ di body.js)
    T = buka('tangan-' + q); a = T['u']; b = np.array([(1 if q == 'L' else -1) * AD[0], -AD[1], 0]); v = np.cross(a, b); c = a @ b; X = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + X + X @ X / (1 + c); D = buka('g-tangan' + q)
    for n in [n for n in G if G[n][0] == 'tangan' + q]:
        v = G[n]; o = mesh('t', v[5], v[6]); terap(o, 'DECIMATE', ratio={'sarung': 1700, 'kulit': 760, 'buku': 520}.get(n[:-1], 240) / len(v[6]), use_collapse_triangulate=True); p, f = data(o); bpy.data.objects.remove(o); G[n] = (*v[:3], (v[3] - T['w']) @ R.T + J['hand' + q], v[4], (p - T['w']) @ R.T + J['hand' + q], f)
        if n + '_m' in D: TOP[n] = D[n + '_m'] * .23 + .27 if n[0] == 's' else np.full(len(v[3]), .5)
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
    if len(f) > 250 and g[:6] != 'tangan' and 'kaca' not in n and not n.startswith(('sabuk', 'lutut_tali', 'paha_tali', 'pita_tim', 'manset')): o = mesh(n, p, f); terap(o, 'DECIMATE', ratio=.74, use_collapse_triangulate=True); p, f = data(o); bpy.data.objects.remove(o)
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
TP = [q for q in PART if not q[0].startswith(('gn_', 'gt_', 'telinga', 'mik'))]; s = np.cumsum([0] + [len(q[3]) for q in TP]); TS = BVHTree.FromPolygons(np.concatenate([q[3] for q in TP]).tolist(), np.concatenate([q[4] + s[i] for i, q in enumerate(TP)]).tolist()); g1 = (np.arange(18) + .5) / 18; g2 = np.arange(18) * 2.39996; DR = np.stack([np.sqrt(1 - g1 ** 2) * np.cos(g2), np.sqrt(1 - g1 ** 2) * np.sin(g2), g1], 1)
for i, (n, hp, hf, p, f, k, W) in enumerate(PART):
    if i < 2 or n.startswith(('tali_bahu', 'pelat')) or G[n][2] == 'badan' and G[n][0] in ('kaki', 'lengan'): continue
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
    if G[n][0] == 'rompi':  # tepi potongan rompi digeser lebih dalam, karena kain bergeser menjauh saat lengan terangkat
        for _ in range(2): v = np.zeros(len(p), bool); v[f[ada].ravel()] = True; ada = v[f].any(1)
    f = f[ada]; u = np.unique(f); r = np.full(len(p), -1); r[u] = np.arange(len(u)); PART[i] = (n, hp, hf, p[u], r[f], k, W[u])
jam('potongan', len(PART), 'segitiga', sum(len(q[4]) for q in PART))
# ── UV ──
obs = []
for n, hp, hf, p, f, k, W in PART:
    o = mesh(n, p, f); obs.append(o); o.data.uv_layers.new(name='UV')
KAIN_ID = []
for o in obs[:2]:
    p, f = data(o); c = p[f].mean(1); s = (c[:, 0] > 0).astype(int)
    if o.name == 'celana': id = s * 2 + (c[:, 2] > .01)
    else: t = (abs(c[:, 0]) - .195) * AD[0] + (c[:, 1] - 1.445) * AD[1]; a = (t > -.015) & (abs(c[:, 0]) > .15); id = np.where(a, 2 + s * 2 + (c[:, 2] > .015), (c[:, 2] > .012))
    KAIN_ID.append(id)
for i, o in enumerate(obs): p, f = data(o); id, kel = petak(p, f) if i > 1 else (KAIN_ID[i], KAIN_ID[i]); bukaan(o, id); skala(o, kel)
for o, q in zip(obs, PART):  # potongan kecil dan halus dapat petak lebih rapat, yang jarang terlihat lebih renggang
    g = 'tangan' if q[0][:-1] in ('sarung', 'kulit', 'buku', 'tali_pgl') else G[q[0]][0] if q[0] in G else ''; kali_uv(o, {'lars_tali': .75, 'kabel': .6, 'antena': .5, 'lars': 1.15, 'lars_sol': .8, 'pelat_belakang': .7, 'paha_tali': .8, 'kerah': .8, 'helm_busa': .5, 'helm_kabel': .7}.get(q[0], 1.65 if g == 'tangan' else (1.4 if q[0].startswith('helm') or 'kaca' in q[0] else 1.8) if g == 'helm' else 1.2 if q[5] in (3, 5) and not q[0].startswith('ransel') else 1))
kemas(obs); jam('UV'); METER = lebar_atlas(PART, obs, UK)
# ── panggang ──
def topeng(q):
    m = TOP[q[0]].copy() if q[0] in TOP else np.full(len(q[1]), .5)
    for a, b, v in WEB.get(q[0], []): m[a:b] = v
    return m
n, a, m = panggang([(*q[:6], topeng(q)) for q in PART], obs, UK, ('gn_',), 80, jam); np.savez_compressed(KERJA + 'panggang.npz', n=n.astype(np.float16), a=a.astype(np.float16), m=m.astype(np.float16), meter=METER)
# ── simpan bahan rakitan untuk tahap akhir ──
s = np.cumsum([0] + [len(q[3]) for q in PART]); uv = np.concatenate([isi_uv(q) for q in obs]).reshape(-1, 3, 2)
simpan('rakit', p=np.concatenate([q[3] for q in PART]), f=np.concatenate([q[4] + s[i] for i, q in enumerate(PART)]), w=np.concatenate([q[6] for q in PART]), k=np.concatenate([np.full(len(q[3]), q[5]) for q in PART]), b=np.concatenate([np.full(len(q[3]), i) for i, q in enumerate(PART)]), uv=uv, nama=np.array([q[0] for q in PART]), meter=np.array(METER)); jam('selesai')
