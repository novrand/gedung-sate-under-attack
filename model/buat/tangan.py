# Tahap 3b: sarung tangan setengah jari di atas tangan yang sudah menggenggam (pose_tangan.py), dalam ruang senjata.
# SISI=R|L. Hasil: $KERJA/g-tangan<SISI>.npz: jala rapat (h), jala ringan sudut pandang sendiri (l), topeng warna (m), kelas, tulang. Lengan baju (fp_*) hanya untuk sudut pandang sendiri.
import bpy, sys, os, json, time; sys.path.insert(0, os.path.dirname(__file__))
from padat import *; from rangka import *
SISI = os.environ['SISI']; D = buka('tangan-' + SISI); T0 = time.time(); OUT = {}; META = []; VX = float(os.environ.get('VOX', '.00055')); nz = lambda v: v / np.linalg.norm(v)
# kelas: 13 kain sarung tangan (topeng 0 = kulit sintetis hitam), 14 karet pelindung, 15 kulit (topeng 1 = kuku), 6 webbing hitam, 0/1/4 lengan baju dan pita tim
def ringan(p, f, n):
    me = bpy.data.meshes.new('l'); me.from_pydata(p, [], f.tolist()); ob = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / (2 * len(f))); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data; v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); g = np.empty(len(me.polygons) * 3, 'i'); me.polygons.foreach_get('vertices', g); bpy.data.objects.remove(ob); return v.reshape(-1, 3), g.reshape(-1, 3)
def jadi(nama, K, d, kelas, tulang, n, topeng=None):
    p, f = K.jala(d); assert len(f), nama; v, g = ringan(p, f, n); nama += SISI
    if topeng is not None: OUT[nama + '_m'] = sampel(topeng.astype(F4), *((p - K.lo) / K.vox).T.astype(F4)).astype(F4)
    OUT[nama + '_h'], OUT[nama + '_hf'], OUT[nama + '_l'], OUT[nama + '_lf'] = p.astype(F4), f.astype(np.int32), v, g; META.append([nama, kelas, tulang]); print(f'{nama:12s} rapat {len(f):7d}  ringan {len(g):5d}  {time.time() - T0:.1f} s', flush=True)
# ── tangan ── medan jarak dari jala kulit; semua hiasan dihitung di pita tipis sekitar permukaan saja
s, W, u, pun = D['s'], D['w'], D['u'], D['g']; vp = D['p'].astype(float); t = (vp - W) @ u; vq = vp[t < .046]; K = Kisi(vq.min(0) - .009, vq.max(0) + .009, VX); n3 = K.x.shape
G = openvdb.FloatGrid.createLevelSetFromPolygons(((vp - K.lo) / VX).astype(F4), quads=D['f'].astype(np.uint32), transform=openvdb.createLinearTransform(1.0), exBandWidth=.0095 / VX, inBandWidth=.007 / VX); KS = np.empty(n3, F4); G.copyToArray(KS); KS *= VX; HL = blur(KS, 1.6)
pita = (KS < .0085) & (KS > -.0055); ix = np.nonzero(pita); P = np.stack([K.x[ix], K.y[ix], K.z[ix]]).astype(F4); k = KS[ix]; h = HL[ix]; print('kisi', n3, 'pita', len(k), f'{time.time() - T0:.1f} s')
def penuh(d, dalam=-1.): A = np.where(KS < 0, F4(dalam), F4(1)); A[ix] = d; return A
dot = lambda a, v: a[0] * F4(v[0]) + a[1] * F4(v[1]) + a[2] * F4(v[2]); sel = lambda c: [P[i] - F4(c[i]) for i in range(3)]
LEN = np.linalg.norm(s[:, 1:] - s[:, :-1], axis=2); DB = np.full((5, P.shape[1]), 9, F4); AL = np.zeros_like(DB); LT = np.zeros_like(DB); HT = np.zeros_like(DB)
for i in range(5):
    for j in range(3):
        a = s[i, j]; ax = nz(s[i, j + 1] - a); g = nz(pun[i, j] - (pun[i, j] @ ax) * ax); sd = np.cross(ax, g); q = sel(a); t = dot(q, ax); tc = np.clip(t, 0, LEN[i, j]); hh, ll = dot(q, g), dot(q, sd); d = np.sqrt((t - tc) ** 2 + hh ** 2 + ll ** 2); m = d < DB[i]; DB[i][m] = d[m]; AL[i][m] = (LEN[i, :j].sum() + (t if j else tc))[m]; LT[i][m] = ll[m]; HT[i][m] = hh[m]
JR = DB.argmin(0); pil = lambda A: np.take_along_axis(A, JR[None], 0)[0]; al, lt, ht = pil(AL), pil(LT), pil(HT); FL = pil(DB); jari = lambda i: JR == i
ujung = np.array([LEN[0, 0] + LEN[0, 1] * .72] + [LEN[i, 0] + LEN[i, 1] * .66 for i in range(1, 5)], F4)[JR]; pj0 = LEN[JR, 0].astype(F4); pj1 = (LEN[JR, 0] + LEN[JR, 1]).astype(F4); pj2 = LEN[JR].sum(1).astype(F4)
# sumbu telapak: a ke arah jari, l dari telunjuk ke kelingking, n ke punggung
mc = s[1:, 0]; ea = nz(mc.mean(0) - W); el = nz(mc[3] - mc[0] - ((mc[3] - mc[0]) @ ea) * ea); en = np.cross(el, ea); en *= np.sign(en @ pun[1:, 0].mean(0)); q0 = sel(mc.mean(0)); pn = dot(q0, en); pa = dot(q0, ea); pl = dot(q0, el); wa = dot(sel(W), u)
badan = pa < -.004; ang = np.arctan2(lt, ht)  # 0 = punggung jari
er = np.array([nz(np.cross(u, en)), nz(np.cross(np.cross(u, en), u))]); wc = np.arctan2(dot(sel(W), er[0]), dot(sel(W), er[1])); wr = np.sqrt(dot(sel(W), er[0]) ** 2 + dot(sel(W), er[1]) ** 2)
# topeng telapak: sisi dalam jari dan telapak
jt = step(abs(ang), 1.75, 1.75 + .05); tp = 1 - step(pn - (-.002 + .004 * np.cos(pl / .011)), -.0006, .0006); wj = step(pa, -.012, .004); wj = np.where(jari(0), step(al, LEN[0, 0] * .55, LEN[0, 0] * .85), wj); kulit_sintetis = jt * wj + tp * (1 - wj); kulit_sintetis = np.where(wa > -.012, 0, kulit_sintetis)
# ── kain sarung tangan ──
def kerut(x, c, lam, w, amp): return amp * np.cos((x - c) / lam * 2 * np.pi) * np.exp(-((x - c) / w) ** 2)
d = h - .0014 + derau(*P, 95, 1) * .00035 + derau(*P, 210, 2) * .00016
atas = step(ht, -.002, .004); bawah = 1 - atas
for J_, w_ in ((pj0, .0075), (np.where(jari(0), pj1, 0), .0075)): d += np.where(al > .004, kerut(al, J_, .0036, w_, .00055) * (.35 + .65 * bawah), 0) * (J_ > 0)
d += np.where(badan & (pn > 0), (np.abs(derau(dot(q0, ea) * 1.0, pl * .45, pn, 80, 3)) - .4) * .0011 * step(pa, -.02, -.05), 0)  # kerut punggung tangan
d += np.where(badan & (pn < 0), kerut(pa + .35 * pl, -.034, .012, .03, .0005) + kerut(pa - .5 * pl, -.06, .013, .02, .0005), 0)
sm = np.abs(kulit_sintetis - .5) * 2; tepi = np.exp(-(1 - np.clip(1 - sm, 0, 1)) ** 2 / .5)  # garis sambungan bahan
sl = np.where(wj > .5, (abs(ang) - 1.775) * np.maximum(FL, .006), pn - (-.002 + .004 * np.cos(pl / .011))); d += .0006 * np.exp(-(sl / .0006) ** 2); run = np.where(wj > .5, al, pa); tisik = lambda off, r, p=.0026: -.00042 * np.exp(-((sl - off) / .00042) ** 2) * step(np.cos(r / p * 2 * np.pi), -.35, .35)
d += (tisik(.0016, run) + tisik(-.0016, run)) * (wa < -.01)
kel = al - ujung; d = smax(d, kel, .0006); lip = np.sqrt(np.maximum(abs(kel + .0022) - .0016, 0) ** 2 + (h - .0014) ** 2) - .00085; d = np.where(al > .01, smin(d, lip, .0008), d); d += np.where(al > .01, .0004 * np.exp(-((kel + .0048) / .0004) ** 2), 0)  # keliman ujung jari
batas = wa - .03 - .002 * np.cos(wc); d = smax(d, batas, .0008); d = smin(d, np.sqrt((batas + .002) ** 2 + (h - .0014) ** 2) - .0014, .001)
# telapak: tambalan penguat di tumit dan pangkal jari, permukaan bertekstur
tb = np.minimum(rk2(pl - .012, pa + .062, .022, .019, .008), rk2(pl + .0, pa + .014, .036, .009, .006)); dl = pn < -.004; d = np.where(dl & badan, d - .0008 * (1 - step(tb, -.0006, .0004)) + .0005 * np.exp(-((tb + .0018) / .0004) ** 2), d)
tit = np.cos(pl / .0046 * 2 * np.pi) * np.cos(pa / .0046 * 2 * np.pi); d = np.where(dl & (tb < -.003), d - .0003 * step(tit, .1, .7), d)
SR = penuh(d); jadi('sarung', K, SR, 13, 'hand' + SISI, 5600, (lambda A: (A.__setitem__(ix, (1 - kulit_sintetis).astype(F4)), A)[1])(np.full(n3, .5, F4)))
# ── kulit ujung jari ──
d = k.copy()
for q_, w_ in ((pj1, .0036),): d += np.where(al > .01, (kerut(al, q_, .0019, w_, .00022)) * atas - .00012 * atas * np.exp(-((al - q_) / .004) ** 2) + .00045 * bawah * np.exp(-((al - q_) / .0006) ** 2), 0)
d += derau(*P, 420, 5) * .00007; d = np.maximum(d, ujung - .005 - al)
last = LEN[JR, 2]; v_ = (al - pj1) / last; lk = lt / np.array([.0072, .0062, .0066, .0062, .0052], F4)[JR]; kuku = step(ht, .0005, .002) * (1 - step(np.abs(lk), .82, .95)) * step(v_ + .12 * lk ** 2, .4, .45) * (1 - step(v_ + .18 * lk ** 2, 1.12, 1.2)); tepi_k = kuku * (1 - kuku) * 4; d += .00028 * tepi_k
A = np.zeros(n3, F4); A[ix] = kuku; B_ = penuh(d, 1); dl_ = np.nonzero(KS <= -.0055); Q = [K.x[dl_], K.y[dl_], K.z[dl_]]; isi = np.zeros(len(Q[0]), bool)  # isi ujung jari di bawah pita
for i in range(5): j = 1; ax = nz(s[i, 2] - s[i, 1]); c = s[i, 1] + ax * (float((LEN[0, 1] * .72) if i == 0 else LEN[i, 1] * .66) - .005); e = [Q[m] - F4(c[m]) for m in range(3)]; isi |= (dot(e, ax) > 0) & (btg(Q, s[i, 1], s[i, 2], .0065) < 0) | (btg(Q, s[i, 2], s[i, 3], .0065) < 0)
B_[dl_] = np.where(isi, F4(-1), F4(1)); jadi('kulit', K, B_, 15, 'hand' + SISI, 2600, A)
# ── pelindung buku jari dan ruas jari ──
def muka(c, v):  # titik permukaan sarung dari c ke arah v
    q = np.array(c) + np.linspace(0, .03, 200)[:, None] * v; e = sampel(HL, *((q - K.lo) / VX).T.astype(F4)); return q[np.argmax(e > .0014)]
d = np.full(len(k), .02, F4); PB = []
for i in range(1, 5):  # tempurung tiap buku jari, disambung jadi satu lempeng
    a0 = nz(mc[i - 1] - W); a1 = nz(s[i, 1] - s[i, 0]); ax = nz(a0 + a1 * .8); g = nz(nz(en - (en @ a0) * a0) + pun[i, 0]); g = nz(g - (g @ ax) * ax); sd = np.cross(ax, g); c = muka(mc[i - 1] - ax * .002, g); PB.append(c - g * .001); q = sel(c); a_, l_, n_ = dot(q, ax), dot(q, sd), dot(q, g); lb = (.0092, .0097, .0092, .0084)[i - 1]
    m_ = n_ + (a_ / .034) ** 2 * .034 * .5 + (l_ / .03) ** 2 * .03 * .5; e = smax(rk2(l_, a_, lb - .0012 * step(np.abs(a_), .006, .016), .0155, .0062), np.abs(m_) - .0046, .0042); e += .0011 * np.exp(-((np.abs(a_ + .001) - .0062 - np.abs(l_) * .35) / .0008) ** 2) * (m_ > 0); d = smin(d, e, .0012)
for a_, b_ in zip(PB, PB[1:]): d = smin(d, smax(btg(P, a_, b_, .0058), h - .0036, .0015), .002)
for i in range(1, 5):  # rusuk karet di ruas jari pertama
    ax = nz(s[i, 1] - s[i, 0]); g = pun[i, 0]; g = nz(g - (g @ ax) * ax); sd = np.cross(ax, g); hp = float(min(.0085, LEN[i, 0] * .24)); c = muka(s[i, 0] + ax * LEN[i, 0] * .76, g); q = sel(c); a_, l_, n_ = dot(q, ax), dot(q, sd), dot(q, g); m_ = n_ + l_ ** 2 / .018; e = smax(rk2(l_, a_, .0062, hp, .003), np.abs(m_) - .0024 - .0009 * step(np.cos((a_ - np.abs(l_) * .5) / .0052 * 2 * np.pi), -.35, .25), .0009); d = np.minimum(d, e)
d = np.maximum(d, -.0022 - h)
jadi('buku', K, penuh(d, 1), 14, 'hand' + SISI, 1700)
# ── tali pergelangan ── dengan ujung perekat yang menumpuk di punggung tangan
c = .0055; e = np.abs(wa - c) - .0125; hw = h; lap = step(np.sin(wc - .5), -.02, .02) * step(np.cos(wc - .5 - .6), .1, .14); d = np.maximum(smax(np.abs(hw - .0034) - .0011, e, .0008), -1); d += .0003 * np.exp(-((np.abs(wa - c) - .0098) / .0005) ** 2); jh = (np.arctan2(np.sin(wc - .35), np.cos(wc - .35))) * .031; tab = rk2(jh, wa - c, .024, .0112, .003); d2 = smax(np.abs(hw - .0056) - .0012, tab, .0007) + .0004 * np.exp(-((tab + .0028) / .0005) ** 2) - .0003 * np.exp(-((tab + .0028) / .0004) ** 2) * step(np.cos((jh + wa) / .0028 * 2 * np.pi), -.3, .3); d = np.minimum(d, d2); d = np.where(np.abs(wa - c) < .017, d, .01)
jadi('tali_pgl', K, penuh(d, 1), 6, 'hand' + SISI, 900)
# ── lengan baju, hanya untuk sudut pandang sendiri ──
LU = .46; R = arah(u, en); A = np.array([[0, 0, 0], [0, 0, LU]]) @ R.T + W; K = Kisi(A.min(0) - .078, A.max(0) + .078, .0019); x, y, z = K.di(W, R); th = np.arctan2(x, y); jr = np.sqrt((x / 1.06) ** 2 + (y / .94) ** 2)
RT = np.interp(z, [0, .02, .05, .12, .25, LU], [.0345, .0365, .0415, .046, .052, .06]).astype(F4); cx, cy = np.cos(th) * .05, np.sin(th) * .05; mel = z + .012 * np.sin(th * 2 + 1.3) + .016 * np.cos(th + z * 9)
lip = (.0052 * (1 - np.abs(derau(cx * .55, cy * .55, mel, 27, 1)) * 2.1) + .003 * (1 - np.abs(derau(cx * .8, cy * .8, mel + th * .004, 52, 2)) * 2.2) + .0009 * derau(x, y, z, 120, 3)) * step(z, .03, .075); lip *= .75 + .55 * np.exp(-((z - .1) / .05) ** 2)
d = jr - RT - lip; e = np.abs(np.arctan2(np.sin(th - 2.6), np.cos(th - 2.6))) * jr; d += .0012 * np.exp(-(e / .0014) ** 2) + .0007 * np.exp(-((e - .007) / .001) ** 2); d = np.maximum(d, -(jr - RT + .009) * 1.0) if 0 else d
dl = (np.sqrt(x * x + y * y) - np.interp(z, [0, .03, .05], [.0318, .0335, .02])); d = smax(d, -dl, .002); d = smax(d, .0475 - z, .002); d = np.maximum(d, z - LU); jadi('fp_lengan', K, d, 0, 'fore' + SISI, 3000)
K2 = Kisi((W + R @ np.array([0, 0, .035])) - .055, (W + R @ np.array([0, 0, .035])) + .055, .001); x, y, z = K2.di(W, R); th = np.arctan2(x, y); jr = np.sqrt((x / 1.06) ** 2 + (y / .94) ** 2); RT = np.interp(z, [0, .02, .06], [.0355, .0368, .043]).astype(F4) + .0011 * derau(np.cos(th) * .05, np.sin(th) * .05, z, 45, 6)
d = np.maximum(np.abs(jr - RT) - .0019, np.abs(z - .0355) - .0185) - .0007; d += .0009 * np.exp(-((np.abs(z - .0355) - .0145) / .0009) ** 2); w2 = np.arctan2(np.sin(th - 1.0), np.cos(th - 1.0)) * .038; tb = rk2(w2, z - .0355, .021, .0115, .003); d = smin(d, np.maximum(np.abs(jr - RT - .0031) - .0014, tb), .0008); d += .0006 * np.exp(-((tb + .0026) / .0006) ** 2) * (jr > RT + .002); jadi('fp_manset', K2, d, 1, 'fore' + SISI, 1300)
c = .155; K3 = Kisi((W + u * c) - .085, (W + u * c) + .085, .0014); x, y, z = K3.di(W, R); th = np.arctan2(x, y); jr = np.sqrt((x / 1.06) ** 2 + (y / .94) ** 2); RT = np.interp(z, [.05, .12, .25], [.0415, .046, .052]).astype(F4); d = np.maximum(np.abs(jr - RT - .0062 - .0012 * derau(np.cos(th) * .05, np.sin(th) * .05, z, 30, 8)) - .0022, np.abs(z - c - .003 * np.sin(th)) - .024) - .0009; d += .0009 * np.exp(-((np.abs(z - c - .003 * np.sin(th)) - .0195) / .001) ** 2); jadi('fp_pita', K3, d, 4, 'fore' + SISI, 900)
np.savez(KERJA + 'g-tangan' + SISI + '.npz', meta=json.dumps(META), **OUT); print('selesai', round(time.time() - T0, 1))
