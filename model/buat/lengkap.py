# Tahap 3: rompi, kantong, ransel, sabuk, sarung pistol, pelindung lutut, dan lars, menempel pada kain hasil simulasi.
# GRUP=rompi|ransel|kaki|lengan|helm|lars (boleh bersamaan). Hasil: $KERJA/g-<grup>.npz: tiap potongan punya jala rapat (h), jala ringan (l), kelas bahan, dan tulang
import bpy, sys, os, json, time; sys.path.insert(0, os.path.dirname(__file__))
from padat import *; from rangka import *
GRUP = os.environ['GRUP']; OUT = {}; META = []; T0 = time.time()
# kelas bahan, diwarnai di public/js/badan.js: 0 kain, 1 kain tua, 2 rompi, 3 webbing, 4 warna tim, 5 plastik hitam, 6 webbing hitam, 7 pelindung lutut, 8 kulit lars, 9 karet, 10 tali lars, 11 webbing tua, 12 pelipit lars, 13-15 tangan (tangan.py), 16 kain helm, 17-18 bendera, 19 plastik pelindung telinga, 20 busa, 21 kaca
def ringan(p, f, n):
    me = bpy.data.meshes.new('l'); me.from_pydata(p, [], f.tolist()); ob = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / (2 * len(f))); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data; v = np.array([q.co for q in me.vertices]); g = np.array([list(q.vertices) for q in me.polygons]); bpy.data.objects.remove(ob); return v, g
HANYA = os.environ.get('HANYA', '').split(',') if os.environ.get('HANYA') else None  # hanya potongan ini yang dibuat ulang; sisanya dari hasil sebelumnya
def jadi(nama, K, d, kelas, tulang, n, buang=None):  # buang: medan; sisi yang tenggelam di dalamnya dibuang dari jala ringan, kecuali tali bahu dan pelat yang tepinya terlihat saat lengan terangkat
    if HANYA and nama.rstrip('LR0123456789') not in HANYA: return
    p, f = K.jala(d); assert len(f), nama; v, g = ringan(p, f, n)
    if buang is not None and not nama.startswith(('tali_bahu', 'pelat')): c = v[g].mean(1).astype(F4); g = g[buang(*c.T) > -.004]; u = np.unique(g); r = np.full(len(v), -1); r[u] = np.arange(len(u)); v, g = v[u], r[g]
    OUT[nama + '_h'], OUT[nama + '_hf'], OUT[nama + '_l'], OUT[nama + '_lf'] = p.astype(F4), f.astype(np.int32), v.astype(F4), g.astype(np.int32); META.append([nama, kelas, tulang]); print(f'{nama:12s} rapat {len(f):7d}  ringan {len(g):5d}  {time.time() - T0:.1f} s')
def cincin(nama, L, kelas, tulang='badan'):  # jala ringan untuk pita melingkar: L = daftar [medan, tinggi permukaan, pusat, sumbu, lebar setengah, jari-jari cari, jumlah ruas]
    P, F, s = [], [], 0
    for fn, h, c, u, hw, R0, n in L:
        c = np.array(c, float); u = np.array(u, float); a = np.cross(u, (0, 0, 1.)); a /= np.linalg.norm(a); b = np.cross(u, a)
        for i in range(n):
            t = i / n * 2 * np.pi; d = a * np.cos(t) + b * np.sin(t); q = [kena(fn, c + u * k * hw + d * R0, -d, R0, h) for k in (-.86, 0, .86)]
            P += [q[0] - u * hw * .14 - d * .006, *q, q[2] + u * hw * .14 - d * .006]
        for i in range(n):
            for j in range(4): e, g = s + i * 5 + j, s + (i + 1) % n * 5 + j; F += [[e, e + 1, g], [g, e + 1, g + 1]]
        s += n * 5
    P, F = np.array(P), np.array(F); m = np.cross(P[F[1::8, 1]] - P[F[1::8, 0]], P[F[1::8, 2]] - P[F[1::8, 0]]); o = P[F[1::8, 0]] - np.array(L[0][2])
    if nama + '_l' not in OUT: return
    if (m * (o - (o @ np.array(L[0][3], float))[:, None] * np.array(L[0][3], float))).sum() < 0: F = F[:, ::-1]
    OUT[nama + '_l'], OUT[nama + '_lf'] = P.astype(F4), F.astype(np.int32); print(nama, 'cincin', len(F))
def lipit(x, y, z, a=.0012, f=38, s=0): return derau(x, y, z, f, s) * a + derau(x, y, z, f * 2.3, s + 1) * a * .4  # kain tebal yang tidak rata
def webbing(P, hx, hy, t=.0011, tack=.038, off=0):  # pita anyaman di bidang xy lokal, dijahit tiap tack meter
    x, y, z = P; k = np.exp(-(((x - off) / tack - np.round((x - off) / tack)) * tack / .0024) ** 2); return np.maximum(rk2(x, y, hx, hy, .001), abs(z) - t * (1 - .75 * k)) - .0006
def kantong(P, h, r=.009, bibir=.0022, a=.0014, s=0):  # badan kantong dengan pinggiran berlapis pita
    x, y, z = P; d = rk((x, y, z), h, r) + lipit(x, y, z, a, 34, s); ring = np.sqrt(rk2(x, y, h[0] - .001, h[1] - .001, r) ** 2 + (z - h[2] + .004) ** 2) - bibir; g = abs(rk2(x, y, h[0] - .008, h[1] - .008, r)); d = d + .0009 * np.exp(-(g / .0011) ** 2) * (z > 0); return smin(d, ring, .002)
def gesper(P, w=.013):  # gesper jepit
    x, y, z = P; d = rk(P, (w, .0165, .0042), .0025); d = np.maximum(d, -rk((abs(x) - w * .98, y - .003, z), (.0032, .006, .01), .001)); return smin(d, rk((x, y - .013, z - .001), (w * .82, .004, .0046), .0018), .001)
M = lambda n, lo, hi, vox=.007, halus=0: Medan(buka(n)['p'], buka(n)['f'], lo, hi, vox, halus)

if GRUP in ('rompi', 'ransel'):
    tor = M('jaket', (-.26, 1.0, -.22), (.26, 1.62, .2), .009, .019); TEB = .026; muka = lambda x, y, z: tor(x, y, z) - TEB
    def di_dada(x, y, h=0, s=-1): q = kena(muka, (x, y, s * .24), (0, 0, -s), .24, h); return q, normal(muka, q)
if GRUP == 'rompi':
    lebar = lambda y: np.interp(y, [1.08, 1.12, 1.37, 1.43, 1.49], [.128, .134, .132, .098, .088])
    for n, s in (('depan', -1), ('belakang', 1)):  # kantong pelat, bagian atasnya dipotong untuk gerak lengan
        K = Kisi((-.15, 1.09, -.2 if s < 0 else -.0), (.15, 1.5, .0 if s < 0 else .2), .0019); x, y, z = K.x, K.y, K.z; t = tor(x, y, z); d2 = smax(abs(x) - lebar(y).astype(F4), abs(y - 1.292) - .188, .022)
        d = smax(smax(d2, t - TEB, .016), s * -z + .02, .01) + lipit(x, y, z, .0016, 17); g = abs(d2 + .011); d += .0011 * np.exp(-(g / .0013) ** 2); d = smin(d, np.sqrt((d2 + .002) ** 2 + (t - TEB + .006) ** 2) - .0036, .003); jadi('pelat_' + n, K, d, 2, 'badan', 1500, tor)
    # ikat pinggang rompi dan tiga baris webbing-nya
    K = Kisi((-.21, 1.085, -.16), (.21, 1.265, .16), .002); x, y, z = K.x, K.y, K.z; t = tor(x, y, z); d = smax(smax(abs(y - 1.172) - .073, t - .0145, .01), .108 - abs(x), .006) + lipit(x, y, z, .0012, 22); g = abs(abs(y - 1.172) - .064); d += .001 * np.exp(-(g / .0014) ** 2); jadi('ikat', K, d, 2, 'badan', 1000, tor)
    d = None; ang = np.arctan2(z, x) * .17
    for yy in (1.122, 1.172, 1.222): k = np.exp(-((ang / .038 - np.round(ang / .038)) * .038 / .0026) ** 2); q = np.maximum(np.maximum(abs(y - yy) - .0125, abs(t - .0148) - .0022 * (1 - .8 * k)), .12 - abs(x)); d = q if d is None else np.minimum(d, q)
    jadi('ikat_web', K, d, 3, 'badan', 700, lambda x, y, z: tor(x, y, z) - .0125)
    # tali bahu berlapis busa, dengan jahitan melintang dan gesper
    for s, n in ((-1, 'L'), (1, 'R')):
        K = Kisi((min(s * .055, s * .145), 1.41, -.17), (max(s * .055, s * .145), 1.6, .17), .0019); x, y, z = K.x, K.y, K.z; t = tor(x, y, z); lj = np.arctan2(y - 1.39, z) * .13; q = np.exp(-((lj / .026 - np.round(lj / .026)) * .026 / .0016) ** 2); w = .031 - .006 * step(abs(z), .07, .13)
        d = smax(smax(abs(x - s * .099) - w, t - .0205 + .0016 * q, .009), 1.425 - y, .004) + lipit(x, y, z, .0009, 25); d = smin(d, np.sqrt((abs(x - s * .099) - w + .0015) ** 2 + (t - .012) ** 2) - .0028, .002); d = np.maximum(d, 1.427 - y); jadi('tali_bahu' + n, K, d, 2, 'badan', 800, tor)
        o, nn = di_dada(s * .092, 1.438); K = Kisi(o - .03, o + .03, .0009); jadi('gesper_bahu' + n, K, gesper(K.di(o + nn * .006, arah(nn)), .017), 5, 'chest', 260)
    # baris webbing di dada
    K = Kisi((-.13, 1.245, -.2), (.13, 1.44, -.06), .0014); x, y, z = K.x, K.y, K.z; t = tor(x, y, z) - TEB; d = None
    for yy in (1.262, 1.3, 1.338, 1.376, 1.414): k = np.exp(-((x / .038 - np.round(x / .038)) * .038 / .0024) ** 2); q = np.maximum(np.maximum(abs(y - yy) - .0125, abs(x) - .104 + .1 * np.maximum(0, y - 1.39)), abs(t - .0008) - .0024 * (1 - .8 * k)); d = q if d is None else np.minimum(d, q)
    jadi('dada_web', K, d, 3, 'badan', 900, lambda x, y, z: tor(x, y, z) - TEB + .0005)
    # tiga kantong magasin: badan, tutup, pita penarik, gesper
    for i, xx in enumerate((-.087, 0, .087)):
        o, nn = di_dada(xx, 1.158); nn[1] *= .3; R = arah(nn); H = (.0385, .062, .0195); c = o + R[:, 2] * (H[2] - .002); K = Kisi(c - (.07, .09, .06), c + (.07, .09, .06), .0013); P = K.di(c, R); x, y, z = P
        d = kantong((x, y, z - .003 * np.cos(y * 20)), H, .009, .002, .0016, i); d += .0012 * np.exp(-((abs(x) - .0195) / .0016) ** 2) * (z > .005); jadi(f'mag{i}', K, d, 3, 'spine', 560)
        Pt = (x, y - .044, z - .0025); t = kantong(Pt, (H[0] + .0022, .0245, H[2] + .003), .0085, .0018, .001, i + 5); t = np.maximum(t, -rk((x, y - .03, z + .006), (H[0] - .002, .03, H[2]), .006)); jadi(f'tutup{i}', K, t, 3, 'spine', 460)
        jadi(f'pita{i}', K, np.maximum(rk((x, y + .002, z - H[2] - .0058 + .02 * np.maximum(0, -y - .01)), (.0105, .043, .0011), .0008), -1), 11, 'spine', 110); jadi(f'kancing{i}', K, gesper((x, y - .018, z - H[2] - .0085), .0125), 5, 'spine', 220)
    # kantong peta dengan ritsleting dan papan nama
    o, nn = di_dada(-.05, 1.335); R = arah(nn); H = (.0595, .041, .0125); c = o + R[:, 2] * (H[2] - .001); K = Kisi(c - (.09, .07, .05), c + (.09, .07, .05), .0013); P = K.di(c, R); x, y, z = P
    d = kantong(P, H, .008, .002, .001, 9); zr = np.exp(-((y - .024) / .0028) ** 2) * (z > 0); d = d - .0016 * zr * (.55 + .45 * np.sign(np.sin(x * 2 * np.pi / .0036))); jadi('peta', K, d, 3, 'chest', 520); jadi('peta_tarik', K, np.minimum(rk((x + .043, y - .015, z - H[2] - .003), (.0022, .009, .0012), .001), rk((x + .043, y - .024, z - H[2] - .0025), (.0045, .0042, .0026), .0012)), 5, 'chest', 120)
    jadi('papan', K, rk((x, y + .0085, z - H[2] - .0016), (.048, .0135, .0024), .0012), 4, 'chest', 60)
    # radio: kantong, badan, kenop, antena, kabel ke penutup telinga
    o, nn = di_dada(.087, 1.325); R = arah(nn); H = (.027, .046, .0165); c = o + R[:, 2] * (H[2] - .001); K = Kisi(c - (.06, .075, .055), c + (.06, .15, .055), .0014); P = K.di(c, R); x, y, z = P
    jadi('radio_kantong', K, kantong(P, H, .008, .002, .0012, 12), 3, 'chest', 460); d = rk((x, y - .055, z), (.0225, .027, .0125), .004); d = smin(d, rk((x + .004, y - .085, z), (.0065, .008, .0065), .002), .002); d = smin(d, rk((x - .0135, y - .084, z), (.0055, .006, .0055), .0018), .001); d += .0009 * (np.sin(y * 1500) > .3) * (abs(x - .001) < .011) * (abs(y - .062) < .011); jadi('radio', K, d, 5, 'chest', 420)
    a = c + R @ (-.004, .09, 0); b = a + (0.004, .175, .004); K = Kisi(np.minimum(a, b) - .012, np.maximum(a, b) + .012, .0012); jadi('antena', K, smin(btg(K.di((0, 0, 0)), a, b, .0036, .0021), btg(K.di((0, 0, 0)), a, a + (0, .03, 0), .0062, .0054), .004), 5, 'chest', 150)
    L = [c + R @ (.016, .078, .004)] + [kena(tor, (xx, 1.66, zz), (0, -1, -.0), .3, .024) for xx, zz in ((.094, -.075), (.092, -.03), (.088, .02))] + [np.array((.083, 1.565, .03))]; L = np.array(L); u = np.linspace(0, len(L) - 1, 40); Lc = np.array([sum(L[k] * np.maximum(0, 1 - abs(q - k)) for k in range(len(L))) for q in u]); Lc[1:-1] = (Lc[:-2] + Lc[1:-1] * 2 + Lc[2:]) / 4; K = Kisi(Lc.min(0) - .01, Lc.max(0) + .01, .0015); d = None
    for a, b in zip(Lc[:-1:2], Lc[2::2]): q = btg(K.di((0, 0, 0)), a, b, .0026); d = q if d is None else np.minimum(d, q)
    jadi('kabel', K, d, 5, 'chest', 260)
    # kerah berdiri: pelana di bahu yang naik menjadi kerah, terbuka sedikit di depan
    K = Kisi((-.14, 1.44, -.13), (.14, 1.585, .14), .0017); x, y, z = K.x, K.y, K.z; j = M('jaket', (-.2, 1.38, -.18), (.2, 1.62, .18), .008, .012)(x, y, z); cz = .02 - .14 * (y - 1.5); r = np.sqrt((x * .97) ** 2 + (z - cz) ** 2); ata = 1.54 + .4 * np.minimum(z - .01, 0) + .1 * np.maximum(z - .01, 0); Rk = .0745 + .02 * step(1.53 - y, 0, .05); tabung = np.maximum(abs(r - Rk) - .0032, np.maximum(y - ata, 1.49 - y)); pel = np.maximum(np.maximum(abs(j - .005) - .0035, r - .122), Rk - r)
    d = smin(tabung, pel, .014); d = smin(d, np.sqrt((r - Rk) ** 2 + (y - ata) ** 2) - .0042, .003); d += lipit(x, y, z, .0016, 28); d = np.maximum(d, -np.maximum(abs(x) - .0012 - .25 * np.maximum(0, y - 1.496), np.maximum(z, 1.5 - y))); jadi('kerah', K, d, 1, 'badan', 1500)
if GRUP == 'ransel':
    pg = tor; o = kena(muka, (0, 1.3, .24), (0, 0, -1), .24); zb = o[2]; print('punggung z', zb.round(3))
    c = np.array((0, 1.292, zb + .046)); K = Kisi((-.15, 1.1, .07), (.15, 1.5, .33), .0021); x, y, z = K.di(c); e = 1 - .1 * step(y, .03, .16); d = rk((x / e, y, z - .012 * (1 - (y / .16) ** 2)), (.114, .152, .052), .034) + lipit(x, y, z, .0034, 15) ; g = abs(z - .01); d += .0014 * np.exp(-(g / .0018) ** 2); d = smin(d, np.sqrt(rk2(x / e, y, .112, .15, .034) ** 2 + (z - .034) ** 2) - .0034, .004); jadi('ransel', K, d, 3, 'chest', 1700)
    t = rk((x, y - .128, z - .008), (.112, .034, .058), .026) + lipit(x, y, z, .0026, 19, 3); t = smin(t, np.sqrt((y - .098) ** 2 + np.maximum(0, rk2(x, z - .008, .11, .056, .026) + .0) ** 2) - .003, .003); jadi('ransel_tutup', K, t, 2, 'chest', 900)
    q = kantong((x, y + .062, z - .072), (.084, .062, .02), .015, .0026, .0022, 4); zr = np.exp(-((y + .02) / .003) ** 2) * (z > .06); q -= .0016 * zr * (.5 + .5 * np.sign(np.sin(x * 2 * np.pi / .0046))); jadi('ransel_saku', K, q, 3, 'chest', 800)
    fd = np.minimum(np.minimum(d, t), q); lar = None  # dua tali tegak menempel di permukaan ransel
    for s in (-1, 1): r = np.maximum(np.maximum(abs(x - s * .062) - .0125, abs(fd - .0006) - .0014), .0 - z); lar = r if lar is None else np.minimum(lar, r)
    jadi('ransel_tali', K, lar, 6, 'chest', 620); gs = None
    A = lambda X, Y: kena(lambda a, b, cc: sampel(fd, (a - K.lo[0]) / K.vox, (b - K.lo[1]) / K.vox, (cc - K.lo[2]) / K.vox), (X, Y, .328), (0, 0, -1), .2)
    for s in (-1, 1): a = A(s * .062, 1.372); r = gesper(K.di(a + (0, 0, .004)), .0165); gs = r if gs is None else np.minimum(gs, r)
    jadi('ransel_gesper', K, gs, 5, 'chest', 420); w = None
    for yy in (.044, .072): k = np.exp(-((x / .038 - np.round(x / .038)) * .038 / .003) ** 2); r = np.maximum(np.maximum(abs(y - yy) - .0125, abs(x) - .048), np.maximum(abs(fd - .001) - .0024 * (1 - .75 * k), -z)); w = r if w is None else np.minimum(w, r)
    jadi('ransel_web', K, w, 3, 'chest', 320); a = A(0, 1.414); jadi('ransel_tim', K, np.maximum(np.maximum(abs(x) - .043, abs(K.y - 1.414) - .0135), np.maximum(abs(fd - .0008) - .0016, -z)), 4, 'chest', 220)
    ring = np.sqrt((np.sqrt((x / 1.5) ** 2 + (y - .158) ** 2) - .018) ** 2 + (z * .55) ** 2) - .0045; jadi('ransel_gagang', K, np.maximum(ring, .15 - y), 6, 'chest', 240)
    # kantong samping rompi
    for s, n in ((-1, 'L'), (1, 'R')):
        o = kena(tor, (s * .25, 1.165, .02), (-s, 0, 0), .25, .016); nn = np.array((s, 0, .0)); R = arah(nn); H = (.044, .055, .0205); c2 = o + nn * (H[2] - .002); K2 = Kisi(c2 - (.05, .085, .075), c2 + (.05, .085, .075), .0015); P = K2.di(c2, R); xx, yy, zz = P; jadi('samping' + n, K2, kantong(P, H, .012, .0022, .002, 20 + s), 3, 'spine', 480); t = kantong((xx, yy - .041, zz - .002), (H[0] + .002, .019, H[2] + .003), .009, .002, .0012, 23 + s); jadi('samping_tutup' + n, K2, t, 3, 'spine', 360); jadi('samping_kancing' + n, K2, gesper((xx, yy - .021, zz - H[2] - .007), .011), 5, 'spine', 200)
if GRUP == 'kaki':
    a = buka('celana'); b = buka('jaket'); p = np.concatenate([a['p'], b['p']]); f = np.concatenate([a['f'], b['f'] + len(a['p'])]); pg = Medan(p, f, (-.24, .93, -.2), (.24, 1.1, .2), .007, .012)
    # sabuk, gesper, kantong obat, dua magasin pistol
    K = Kisi((-.21, .995, -.17), (.21, 1.062, .17), .0017); x, y, z = K.x, K.y, K.z; t = pg(x, y, z); d = np.maximum(abs(y - 1.028) - .0215, abs(t - .009) - .0032 + .0004 * np.sin(y * 1800)) - .0008; d += .0008 * np.exp(-((abs(y - 1.028) - .016) / .0012) ** 2); jadi('sabuk', K, d, 6, 'badan', 760); cincin('sabuk', [[pg, .0118, (0, 1.028, 0), (0, 1, 0), .0225, .2, 44]], 6)
    fs = lambda x, y, z: pg(x, y, z) - .012; o = kena(fs, (0, 1.028, -.2), (0, 0, 1), .2); K = Kisi(o - (.045, .035, .02), o + (.045, .035, .02), .001); x, y, z = K.di(o); q = rk((x, y, z), (.0285, .0215, .0055), .003); q = np.maximum(q, -rk((abs(x) - .0225, y, z + .004), (.0035, .013, .004), .001)); q = smin(q, rk((x, y, z + .003), (.0135, .0165, .005), .003), .001); jadi('sabuk_gesper', K, q, 5, 'hips', 320)
    o = kena(fs, (-.24, 1.0, .03), (1, 0, 0), .24); R = arah((-1, 0, .12)); H = (.045, .052, .026); c = o + R[:, 2] * (H[2] - .003); K = Kisi(c - (.055, .085, .075), c + (.055, .085, .075), .0015); P = K.di(c, R); x, y, z = P; jadi('obat', K, kantong(P, H, .015, .0026, .0022, 31), 3, 'hips', 560); jadi('obat_tanda', K, rk((x, y + .004, z - H[2] - .0012), (.0165, .0165, .0014), .001), 4, 'hips', 90); jadi('obat_tutup', K, kantong((x, y - .037, z - .002), (H[0] + .002, .02, H[2] + .0025), .011, .0022, .0014, 33), 3, 'hips', 380)
    for i, xx in enumerate((-.082, -.118)):
        o = kena(fs, (xx, 1.02, -.2), (0, 0, 1), .2); nn = normal(pg, o); nn[1] = 0; R = arah(nn); H = (.0165, .044, .0125); c = o + R[:, 2] * (H[2] - .001) - (0, .012, 0); K = Kisi(c - (.04, .07, .04), c + (.04, .07, .04), .0012); P = K.di(c, R); x, y, z = P; jadi(f'pistol_mag{i}', K, kantong(P, H, .006, .0016, .0008, 36 + i), 3, 'hips', 300); jadi(f'pistol_isi{i}', K, rk((x, y - .046, z), (.0125, .012, .0092), .003), 5, 'hips', 130)
    for s, n in ((-1, 'L'), (1, 'R')):
        kk = M('celana', (min(s * .01, s * .26), .22, -.16), (max(s * .01, s * .26), .9, .16), .0065); hl = Medan.__new__(Medan); hl.lo, hl.vox, hl.A = kk.lo, kk.vox, blur(kk.A, 1.6); lu = lambda y0, y1, k=.135: ((min(s * .02, s * .25), y0, -k), (max(s * .02, s * .25), y1, k))
        # saku kargo dengan lipatan tengah dan tutup berkancing
        K = Kisi(*lu(.6, .81, .1), .0017); x, y, z = K.x, K.y, K.z; t = kk(x, y, z); th = hl(x, y, z); bt = rk2(z - .012, y - .69, .066, .078, .012); d = smax(bt, th - .013 - .0035 * np.cos((y - .69) * 18), .008) + lipit(x, y, z, .003, 21, s); d = np.maximum(d, .06 - s * x) + .0016 * np.exp(-(abs(abs(z - .012) - .02) / .002) ** 2); 
        if s < 0: jadi('kargo' + n, K, d, 0, 'badan', 1300, kk)  # paha kanan tempat sarung pistol
        d = smax(rk2(z - .012, y - .757, .07, .0255, .007), th - .0185, .005) + lipit(x, y, z, .0014, 24, s + 2); d = np.maximum(d, .06 - s * x) + .0009 * np.exp(-((rk2(z - .012, y - .757, .07, .0255, .007) + .006) / .0012) ** 2); 
        if s < 0: jadi('kargo_tutup' + n, K, d, 1, 'badan', 700, lambda x, y, z: kk(x, y, z) - .003)
        # pelindung lutut: alas empuk, tempurung bertulang, dua tali
        cx = s * .115; K = Kisi((cx - .085, .42, -.15), (cx + .085, .61, .0), .0014); x, y, z = K.x, K.y, K.z; t = hl(x, y, z); u = x - cx; b2 = rk2(u, y - .508, .056 - .1 * abs(y - .508), .073, .026)
        d = smax(b2, t - .013, .008) + .001 * np.exp(-((b2 + .008) / .0014) ** 2); jadi('lutut_alas' + n, K, np.maximum(d, z + .012), 6, 'shin' + n, 560, kk)
        tb = hl(x, y, z) - .013; r = np.sqrt((u / 1.0) ** 2 + ((y - .508) / 1.25) ** 2); b3 = rk2(u, y - .508, .0445 - .12 * abs(y - .512), .059, .022); d = smax(b3, tb - .0145 + 1.4 * r * r * 2, .006); d = smin(d, smax(rk2(u, y - .508, .025, .034, .013), tb - .0185 + 2.2 * r * r, .003), .002); d += .0022 * np.exp(-((abs(y - .508) - .0425) / .0024) ** 2); jadi('lutut' + n, K, np.maximum(d, z + .014), 7, 'shin' + n, 620)
        cu = M('celana', (min(s * .02, s * .22), .43, -.13), (max(s * .02, s * .22), .84, .13), .0055, .003); K = Kisi(*lu(.445, .57), .0017); x, y, z = K.x, K.y, K.z; t = np.maximum(cu(x, y, z), np.sqrt((x - cx) ** 2 + z ** 2) - .093); d = None
        for yy in (.545, .468): q = np.maximum(abs(y - yy) - .0105, abs(t - .0055) - .003) - .0006; d = q if d is None else np.minimum(d, q)
        jadi('lutut_tali' + n, K, d, 6, 'badan', 620); cincin('lutut_tali' + n, [[cu, .0084, (cx, yy, 0), (0, 1, 0), .011, .092, 26] for yy in (.545, .468)], 6)
        if s > 0:  # sarung pistol di paha kanan
            K = Kisi(*lu(.665, .825), .0017); x, y, z = K.x, K.y, K.z; t = np.maximum(cu(x, y, z), np.sqrt((x - .105) ** 2 + z ** 2) - .125); d = None
            for yy in (.79, .695): q = np.maximum(abs(y - yy) - .0135, abs(t - .006) - .0034) - .0006; d = q if d is None else np.minimum(d, q)
            jadi('paha_tali', K, d, 6, 'badan', 620); cincin('paha_tali', [[cu, .0092, (.105, yy, 0), (0, 1, 0), .014, .122, 28] for yy in (.79, .695)], 6); o = kena(hl, (.26, .765, -.012), (-1, 0, 0), .2, .003); print('paha x', o[0].round(3)); R = arah((1, 0, 0)); c = np.array((o[0] + .006, .765, -.012)); K = Kisi(c - (.05, .12, .09), c + (.05, .15, .09), .0014); x, y, z = K.di(c, R)
            pan = rk((x, y - .002, z + .009), (.046, .068, .003), .0028); pan = np.maximum(pan, -rk2(abs(x) - .036, abs(y) - .035, .003, .012, .003)); jadi('sarung_alas', K, pan, 5, 'thighR', 220)
            w = .0285 - .1 * np.maximum(0, -y - .02) * .7; d = rk2(x + .002, y + .004, .0285, .079, .009); d = smax(np.maximum(d, abs(x + .002) - w), abs(z - .006) - .0135, .006); d = smin(d, rk((x + .002, y + .012, z - .006), (.0115, .062, .0165), .004), .004); d += .0013 * np.exp(-((abs(x + .002) - .02) / .0018) ** 2) * (z > .006); jadi('sarung', K, d, 5, 'thighR', 460)
            Rg = np.array(((np.cos(.3), -np.sin(.3), 0), (np.sin(.3), np.cos(.3), 0), (0, 0, 1))); gx, gy = (x + .0145) * np.cos(.28) + (y - .105) * np.sin(.28), -(x + .0145) * np.sin(.28) + (y - .105) * np.cos(.28); g = rk((gx, gy, z - .006), (.0165, .043, .0115), .006) + .0006 * np.sign(np.sin(gx * 1900) * np.sin(gy * 1900)) * (abs(gy) < .03); g = smin(g, rk((x - .004, y - .079, z - .006), (.0265, .0135, .0098), .003), .003); jadi('pistol', K, g, 5, 'thighR', 420)
if GRUP == 'lengan':  # pita tim, saku berpenutup, manset
    for s, n in ((-1, 'L'), (1, 'R')):
        A = np.array((s * .195, 1.445, .015)); u = np.array((s * AD[0], AD[1], 0)); lo = np.minimum(A, A + u * .56) - .1; hi = np.maximum(A, A + u * .56) + .1; lg = M('jaket', lo, hi, .0065); hl = Medan.__new__(Medan); hl.lo, hl.vox, hl.A = lg.lo, lg.vox, blur(lg.A, 1.3); R = np.stack([np.cross(u, (0, 0, 1.)) * s, u, (0, 0, 1.)], 1)  # x lokal: ke luar lengan; y: sepanjang lengan
        if R[:, 0] @ np.array((s, .8, 0)) < 0: R[:, 0] *= -1
        def kis(t, k, vox): c = A + u * t; e = abs(u) * k + .09; return Kisi(c - e, c + e, vox)
        K = kis(.105, .03, .0017); x, y, z = K.di(A, R); t = np.maximum(hl(K.x, K.y, K.z), np.sqrt(x * x + z * z) - .078); jadi('pita_tim' + n, K, np.maximum(abs(y - .105) - .0245, abs(t - .0062) - .0028 + .0005 * np.sin(y * 1500)) - .0006, 4, 'badan', 460); cincin('pita_tim' + n, [[hl, .0088, A + u * .105, u, .025, .078, 26]], 4)
        K = kis(.19, .06, .0016); x, y, z = K.di(A, R); t = hl(K.x, K.y, K.z); d = smax(rk2(z, y - .196, .043, .054, .01), t - .0085, .006) + lipit(x, y, z, .0018, 26, s); jadi('saku' + n, K, np.maximum(d, -x + .02), 0, 'badan', 640, lg); d = smax(rk2(z, y - .154, .046, .018, .006), t - .013, .004) + lipit(x, y, z, .001, 26, s + 4); jadi('saku_tutup' + n, K, np.maximum(d, -x + .02), 1, 'badan', 460, lambda x, y, z: lg(x, y, z) - .002)
        K = kis(.52, .035, .0014); x, y, z = K.di(A, R); t = hl(K.x, K.y, K.z); r = np.sqrt(x * x + z * z); t = np.maximum(t, r - .07); d = np.maximum(abs(y - .523) - .0205, abs(t - .0028) - .0028) - .0008 + lipit(x, y, z, .0008, 40, s); d += .0007 * np.exp(-((abs(y - .523) - .0155) / .0011) ** 2); d = smin(d, np.maximum(rk2(z + .012, y - .523, .02, .0125, .003), np.maximum(abs(t - .0068) - .0016, -x)), .001); jadi('manset' + n, K, d, 1, 'badan', 460); cincin('manset' + n, [[hl, .0058, A + u * .523, u, .021, .068, 26]], 1)
if GRUP == 'helm':  # helm potongan tinggi: sarung kain, tepi karet, rel samping, dudukan teropong malam, kacamata pelindung (naik dan turun), pelindung telinga, lampu penanda
    HC, HS = (0, 1.708, .014), (.119, .114, .138)
    def E(x, y, z): X, Y, Z = x - HC[0], y - HC[1], z - HC[2]; return bola((X, Y, Z), HS) + .0022 * np.exp(-((X * X) / .0009)) * step(Y, .02, .1) - .003 * step(-Z, .06, .13) * step(.05 - Y, 0, .04)  # punggung tengah sedikit rata, dahi sedikit maju
    tepi = lambda z: np.interp(z, [-.15, -.105, -.066, -.038, -.01, .035, .058, .082, .11, .16], [1.7115, 1.709, 1.705, 1.6955, 1.6905, 1.689, 1.679, 1.656, 1.647, 1.646]).astype(F4); hB = lambda x, y, z: E(x, y, z)
    def di_helm(c, d, h=0): q = kena(E, c, d, .3, h); return q, normal(E, q)
    lo, hi = (-.135, 1.62, -.142), (.135, 1.838, .168); K = Kisi(lo, hi, .0013); x, y, z = K.x, K.y, K.z; e = E(x, y, z); yt = y - tepi(z)
    d = e - lipit(x, y, z, .0009, 26) - .0016 * (np.clip(np.abs(derau(x * 1.0, y * .35, z, 48, 4)), .25, 1) - .25) * step(.034 - yt, 0, .02)  # kain mengerut di dekat tepi
    j1 = np.abs(np.abs(x) - .034 - .12 * (y - 1.8)); j2 = np.where(np.abs(x) > .034 + .12 * (y - 1.8), np.abs(z - .02 - .15 * (1.8 - y)), 1); jj = np.minimum(j1, j2); d = d - .0011 * np.exp(-(jj / .0021) ** 2) + .0011 * np.exp(-(jj / .0008) ** 2); jd = np.abs(jj - .0045); rn = np.where(j1 < j2, z, x); d += .0005 * np.exp(-(jd / .0007) ** 2) * step(np.cos(rn / .0046 * 2 * np.pi), -.35, .35)
    d = np.maximum(smax(d, .0015 - yt, .003), -(e + .0068)); jadi('helm_kain', K, d, 13 + 3, 'head', 3400)
    jadi('helm_tepi', K, smin(np.sqrt((e + .0032) ** 2 + (yt - .0006) ** 2) - .0046, np.maximum(np.abs(e + .003) - .0052, np.abs(yt - .003) - .0042), .002), 5, 'head', 1300)
    K = Kisi(lo, hi, .0022); x, y, z = K.x, K.y, K.z; e = E(x, y, z); yt = y - tepi(z); al = np.cos(np.arctan2(x, z) * 9) * .5 + .5; d = smax(np.abs(e + .0115) - .0055 - .0012 * al, .004 - yt, .003); jadi('helm_busa', K, d, 5, 'head', 620)
    # tambalan perekat: atas, samping, belakang; bendera di samping kanan
    def tambalan(nama, asal, arah_, hx, hy, kelas, n, putar=(0, 1, 0), t=.0021, tisik=1, tebal=0):
        q, m = di_helm(asal, arah_); R = arah(m, putar); K = Kisi(q - max(hx, hy) - .012, q + max(hx, hy) + .012, .001); x, y, z = K.di(q, R); e = E(K.x, K.y, K.z); b = rk2(x, y, hx, hy, .003); d = smax(np.abs(e - t * .5 - tebal) - t, b, .0009)
        if tisik: d += .0006 * np.exp(-((b + .003) / .0007) ** 2)
        jadi(nama, K, np.maximum(d, np.abs(z) - .03), kelas, 'head', n); return q, R
    tambalan('helm_velkro_atas', (0, 1.9, -.012), (0, -1, 0), .024, .03, 11, 150, (0, 0, 1)); tambalan('helm_velkro_blk', (0, 1.735, .25), (0, 0, -1), .034, .016, 11, 170)
    for s_, n in ((-1, 'L'), (1, 'R')): tambalan('helm_velkro' + n, (s_ * .25, 1.774, .03), (-s_, -.12, 0), .031, .0165, 11, 180)
    q, m = di_helm((.25, 1.774, .03), (-1, -.12, 0)); R = arah(m); K = Kisi(q - .04, q + .04, .001); x, y, z = K.di(q, R); e = E(K.x, K.y, K.z); b = rk2(x, y, .0235, .0145, .0015); d = smax(np.abs(e - .0044) - .0012, b, .0007) - .0004 * np.exp(-((b + .0012) / .0008) ** 2) + .00025 * np.cos(x / .0016 * 2 * np.pi)
    jadi('bendera_merah', K, np.maximum(d, .0001 - y), 17, 'head', 90); jadi('bendera_putih', K, np.maximum(d, y - .0001), 18, 'head', 90)
    # karet pengikat keliling
    pit = lambda y, z: y - tepi(z) - .0225; K = Kisi(lo, hi, .0014); x, y, z = K.x, K.y, K.z; e = E(x, y, z); th = np.arctan2(x, z) * .125; b = np.abs(pit(y, z)) - .0095; tk = np.exp(-(((th / .031) - np.round(th / .031)) * .031 / .0016) ** 2); d = smax(np.abs(e - .0022 + .0009 * tk) - .0011, b, .0008); d += .0004 * np.exp(-((b + .0022) / .0006) ** 2); jadi('helm_karet', K, d, 3, 'head', 760)
    # rel samping dengan alur dan lubang
    for s_, n in ((-1, 'L'), (1, 'R')):
        q, m = di_helm((s_ * .25, 1.7115, .016), (-s_, 0, 0)); R = np.stack([(0, 0, 1.), (0, 1., 0), (s_, 0, 0)], 1); K = Kisi((s_ * .108 - .03, 1.678, -.062), (s_ * .108 + .03, 1.745, .096), .0009); x, y, z = K.di((0, 1.7115, .016), R); e = E(K.x, K.y, K.z); yy = y - .00012 / .004 * x * x * 6 + .001
        b = rk2(x, yy, .066, .0125 - .0035 * step(np.abs(x), .035, .06), .005); d = smax(np.abs(e - .0042) - .0052, b, .0016); al = np.maximum(np.abs(yy) - .0036, np.abs(x) - .052); d = np.maximum(d, -np.maximum(al, .0055 - e)); gig = np.abs(((x / .0104) - np.round(x / .0104)) * .0104) - .0027; d = np.maximum(d, -np.maximum(np.maximum(gig, .0078 - e), np.abs(x) - .047)) + 0
        for xs in (-.0575, .0575): r = np.sqrt((x - xs) ** 2 + (yy) ** 2); d = np.minimum(d, np.maximum(r - .0042, np.abs(e - .0098) - .0014)); d = np.maximum(d, -np.maximum(np.maximum(np.abs(x - xs) - .0028, np.abs(yy) - .0006), .0099 - e))
        jadi('rel' + n, K, d, 5, 'head', 620)
    # dudukan teropong malam
    q, m = di_helm((0, 1.752, -.3), (0, -.0, 1)); R = arah(m); K = Kisi(q - .036, q + .036, .0008); x, y, z = K.di(q, R); e = E(K.x, K.y, K.z); b = np.minimum(rk2(x, y - .003, .0195, .0185, .005), rk2(x, y + .012, .0125, .0135, .004)); d = smax(np.abs(e - .0035) - .0045, b, .0014); d = np.maximum(d, -np.maximum(rk2(x, y + .001, .0095, .0115, .002), .0035 - e)); d = np.minimum(d, np.maximum(rk2(x, y - .0045, .0062, .0035, .001), np.abs(e - .0062) - .003)); d = np.maximum(d, -np.maximum(rk2(np.abs(x) - .0148, y - .0035, .0018, .0085, .0015), .005 - e))
    for xs, ys in ((0, .0175), (-.0145, -.0125), (.0145, -.0125), (0, -.0205)): r = np.sqrt((x - xs) ** 2 + (y - ys) ** 2); d = np.minimum(d, np.maximum(r - .0034, np.abs(e - .0078) - .0016)); d = np.maximum(d, -np.maximum(r - .0015, .0084 - e))
    jadi('nvg', K, d, 5, 'head', 620)
    # lampu penanda di puncak belakang
    q, m = di_helm((0, 1.9, .055), (0, -1, -.12)); R = arah(m, (0, 0, 1)); K = Kisi(q - .034, q + .034, .0009); P = K.di(q, R); x, y, z = P; d = smin(rk((x, y, z - .006), (.0125, .0215, .0065), .004), rk((x, y + .0, z - .001), (.0145, .0245, .003), .002), .001); d = np.maximum(d, -np.maximum(np.abs(np.abs(y) - .013) - .0006, .0095 - z)); jadi('lampu', K, d, 5, 'head', 260); jadi('lampu_tim', K, rk((x, y, z - .0122), (.0078, .0088, .0026), .0022), 4, 'head', 80)
    # pelindung telinga dan mikrofon
    for s_, n in ((-1, 'L'), (1, 'R')):
        K = Kisi((min(s_ * .066, s_ * .148), 1.592, -.05), (max(s_ * .066, s_ * .148), 1.722, .07), .001); x, y, z = (K.x - s_ * .1) * s_, K.y - 1.651, K.z - .012; y = y - .12 * z; ov = rk2(y, z, .0355, .0285, .0225)
        d = smax(np.abs(x - .0055) - .0115, ov + .0045 * step(x, .006, .017), .007); d = smin(d, smax(np.abs(x - .0185) - .0022, ov + .0105, .002), .0015); d += .0011 * np.exp(-((ov + .0068) / .0009) ** 2) * (x > .006); d = np.maximum(d, -np.maximum(np.abs(np.abs(y) - .0085) - .0005, np.maximum(.0194 - x, np.abs(z) - .0105)))
        d = np.minimum(d, np.maximum(rk2(y - .0, z, .0058, .0082, .002), np.abs(x - .0215) - .0012)); d = np.minimum(d, np.maximum(np.sqrt((y + .021) ** 2 + (z - .0) ** 2) - .0042, np.abs(x - .0185) - .0035))
        a = btg((x, y, z), (.014, .024, .0), (.0205, .06, .004), .0036); d = smin(d, np.maximum(a, np.abs(x - .017) - .0065), .003); d = np.minimum(d, np.maximum(np.sqrt((y - .026) ** 2 + z ** 2) - .0072, np.abs(x - .0165) - .0045)); jadi('telinga' + n, K, d, 19, 'head', 900)
        d = smax(np.abs(x + .0125) - .0072, np.abs(ov + .0065) - .0085, .005) + .0005 * derau(K.x, K.y, K.z, 90, 3); jadi('telinga_bantal' + n, K, d, 20, 'head', 340)
    L = [(-.106, 1.633, -.012), (-.1, 1.614, -.045), (-.077, 1.5985, -.083), (-.045, 1.5955, -.1035)]; K = Kisi((-.125, 1.58, -.122), (-.015, 1.65, .01), .0009); P = (K.x, K.y, K.z); d = np.minimum.reduce([btg(P, L[i], L[i + 1], .0023) for i in range(3)]); d = np.minimum(d, btg(P, (-.112, 1.634, -.008), (-.102, 1.634, -.008), .006)); jadi('mik', K, d, 19, 'head', 260); d = btg(P, (-.044, 1.5955, -.104), (-.03, 1.5955, -.1075), .0078, .0072) + .0006 * derau(*P, 260, 2); jadi('mik_busa', K, d, 20, 'head', 170)
    # kacamata pelindung: turun menutup mata, atau naik di atas pinggir helm
    for nm, c, rx, sx, lb in (('gt', np.array((0, 1.6625, -.114)), 0, 1, 5.4), ('gn', np.array((0, 1.7615, -.1372)), -.47, .97, 5.2)):
        R = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]]); K = Kisi(c + (-.108, -.062, -.03), c + (.108, .068, .078), .0011); x, y, z = K.di(c, R); x = x / sx; lk = lambda x: lb * x * x * (1 - 9 * x * x); zz = z - lk(x); gar = lambda x, y: np.maximum(rk2(x, y - .0042 * np.exp(-(x / .017) ** 2) * step(-y, .0, .02), .0835, .0345 - .006 * step(np.abs(x), .055, .085), .021), -(np.sqrt(x * x * .55 + (y + .045) ** 2) - .0205)); b = gar(x, y)
        d = smax(np.abs(zz - .004) - .0105, np.abs(b + .0055) - .0055, .003); d = smin(d, smax(np.abs(zz + .0052) - .0022, np.abs(b + .0065) - .0085, .0012), .001); ven = np.abs(((x / .0125) - np.round(x / .0125)) * .0125) - .0038; d = np.maximum(d, -np.maximum(np.maximum(ven, np.abs(zz - .005) - .0026), np.maximum(.0015 - b - .0032, np.maximum(.012 - np.abs(y), np.abs(x) - .058)))); kl = rk((np.abs(x) - .0885, y, zz - .002), (.0065, .0135, .0055), .002); d = smin(d, kl, .0015); d = np.maximum(d, -rk((np.abs(x) - .0895, y, zz - .002), (.0016, .0105, .02), .0008)); jadi(nm + '_bingkai', K, d, 5, 'head', 1500)
        d = smax(np.abs(zz - .0195) - .0065, np.abs(b + .0062) - .0062, .003) + .0006 * derau(K.x, K.y, K.z, 80, 4); jadi(nm + '_busa', K, d, 20, 'head', 620)
        d = np.maximum(np.abs(zz + .0035 - .0) - .0011, b + .0045); jadi(nm + '_kaca', K, d, 21, 'head', 420)
        def lensa(nx, ny):  # lembar lensa yang rata mulus supaya pantulannya tidak pecah
            Y = np.linspace(-.05, .05, 2001); ada = lambda x: gar(np.full(2001, x), Y) < -.0042; xm = max(x for x in np.linspace(.05, .0835, 300) if ada(x).any()) * .995; P = []
            for x in np.sin(np.linspace(-1, 1, nx) * np.pi / 2) * xm: q = Y[ada(x)]; P += [c + R @ np.array((x * sx, y, lk(x) - .0046)) for y in np.linspace(q[0], q[-1], ny)]
            i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); a = (i * ny + j).ravel(); return np.array(P), np.stack([a, a + 1, a + ny + 1, a + ny], 1)
        if nm + '_kaca_l' in OUT: p, q = lensa(97, 25); OUT[nm + '_kaca_h'], OUT[nm + '_kaca_hf'] = p.astype(F4), q.astype(np.int32); p, q = lensa(25, 7); OUT[nm + '_kaca_l'], OUT[nm + '_kaca_lf'] = p.astype(F4), np.concatenate([q[:, :3], q[:, [0, 2, 3]]]).astype(np.int32)
        kj = c + R @ np.array((.0885 * sx, 0, .002 + lb * .0885 ** 2 * (1 - 9 * .0885 ** 2))); z1, yb = (.004, 1.712) if nm == 'gt' else (-.03, 1.697); mr = (yb - kj[1]) / (.15 - kj[2]); nn = np.array((0, 1, -mr)) / np.hypot(1, mr); ce = kj * (0, 1, 1)  # bidang tali: dari kait bingkai ke belakang helm
        K = Kisi((-.14, 1.65, -.125), (.14, 1.83, .17), .0014); x, y, z = K.x, K.y, K.z; tg = (y - ce[1]) * nn[1] + (z - ce[2]) * nn[2]; e = E(x, y, z); th = np.arctan2(x, z) * .12; b = np.abs(tg) - .0105; d = smax(smax(np.abs(e - .0052) - .0012, b, .0008) - .0003 * np.cos(tg / .0038 * 2 * np.pi), z1 - z, .001)
        p1 = kena(lambda a, b_, c_: E(a, b_, c_), (.25, kj[1] + mr * (z1 - kj[2]), z1), (-1, 0, 0), .25, .0052); u1 = p1 - kj; lu = np.linalg.norm(u1); u1 /= lu; nl = np.cross(nn, u1); nl /= np.linalg.norm(nl); q = (np.abs(x) - F4(kj[0]), y - F4(kj[1]), z - F4(kj[2])); tt = sum(q[i] * F4(u1[i]) for i in range(3)); nq = sum(q[i] * F4(nl[i]) for i in range(3)); d = np.minimum(d, smax(smax(np.abs(nq) - .0012, b, .0008) - .0003 * np.cos(tg / .0038 * 2 * np.pi), np.abs(tt - lu / 2) - lu / 2 - .0015, .0008))  # bagian yang terentang lurus ke bingkai
        for t0 in (-.052, .052): d = np.minimum(d, np.maximum(np.maximum(np.abs(th - t0) - .0042, np.abs(tg) - .0145), np.maximum(np.abs(e - .007) - .0026, -z)))
        jadi(nm + '_tali', K, d, 6, 'head', 560)
    # kabel dari pelindung telinga ke belakang helm
    K = Kisi((-.13, 1.62, -.0), (.13, 1.72, .17), .0013); x, y, z = K.x, K.y, K.z; e = E(x, y, z); d = np.sqrt((e - .0035) ** 2 + (y - tepi(z) - .0075) ** 2) - .0024; d = np.maximum(d, .064 - z); th = np.arctan2(x, z) * .13
    for t0 in (-.075, -.03, .03, .075): d = np.minimum(d, np.maximum(np.abs(th - t0) - .003, np.sqrt((e - .003) ** 2 + (y - tepi(z) - .0075) ** 2) - .0046))
    jadi('helm_kabel', K, d, 6, 'head', 360)
if GRUP == 'lars':  # kaki kanan; yang kiri cerminannya
    RIM = np.array([[0, .102], [.024, .095], [.037, .068], [.036, .03], [.035, -.01], [.043, -.06], [.0465, -.1], [.038, -.143], [.016, -.171], [-.012, -.176], [-.033, -.155], [-.0425, -.115], [-.041, -.07], [-.032, -.02], [-.031, .03], [-.034, .068], [-.023, .095]]); m = len(RIM); V = []
    for i in range(m):
        a, b, c, d = (RIM[(i + k) % m] for k in (-1, 0, 1, 2))
        for t in np.arange(5) / 5: V.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    V = np.array(V); X0 = .121
    _q = np.linspace(0, 1, 160).astype(F4); _x, _z = np.meshgrid(-.12 + .24 * _q, -.26 + .44 * _q, indexing='ij'); _T = np.repeat(poli2(_x, _z, V)[:, None], 2, 1)
    def tapak(x, z): return sampel(_T, (x - X0 + .12) / .24 * 159, x * 0, (z + .26) / .44 * 159)
    def atas(x, y, z):  # kulit atas: garis luar telapak yang menyempit ke atas, menyatu dengan batang lars
        y = y - np.maximum(0, -z - .095) ** 2 * 2; H = np.interp(z, [-.19, -.165, -.14, -.11, -.07, -.03, 0, .1], [.034, .056, .07, .079, .096, .12, .135, .14]).astype(F4); q = np.clip(y / H, 0, 1.2); d2 = tapak(x, z); return d2, H, q, y
    def lars(x, y, z):
        d2, H, q, y1 = atas(x, y, z); ku = smax(smax(d2 + .0005 + .0145 * q ** 3 + .002 * q, y1 - H, .024), .02 - y1, .004); P = (x, y, z); ba = btg(P, (.12, .3, .022), (.12, .13, .03), .0575, .0475); tu = bola((x - .12, y - .075, z - .056), (.0355, .062, .0425)); d = smin(smin(ku, tu, .028), ba, .038)
        ml = np.sqrt((x - .12) ** 2 * 1 + (z - .04) ** 2 * .8 + (y - .118) ** 2 * 1.2); d = d - .0035 * np.exp(-((ml - .046) / .016) ** 2) * step(y, .09, .11) * (1 - step(y, .14, .17))  # bantalan mata kaki
        return np.maximum(d, y - .287)
    K = Kisi((.055, .008, -.195), (.19, .295, .12), .00165); x, y, z = K.x, K.y, K.z; d = lars(x, y, z); d0 = d.copy(); d2 = tapak(x, z); y1 = atas(x, y, z)[3]
    # garis tengah punggung kaki: tempat lidah dan tali
    sc = lambda P: float(lars(*[np.array([q], F4) for q in P])[0]); JL = []
    for t in np.linspace(0, 1, 60):
        k = min(1, t * 1.55); a = 1.0 - .92 * k; o = np.array((.1205, .082 + .165 * t, -.062 + .082 * k)); D = np.array((0, -np.sin(a), np.cos(a))); q = kena(lars, o - D * .16, D, .25); JL.append((q, -D))
    JP = np.array([q for q, _ in JL]); JN = np.array([n for _, n in JL]); JX = JP + 0
    # u: jarak sepanjang jalur tali untuk tiap titik
    e = (y[0][..., None] - JP[:, 1].astype(F4)) ** 2 + (z[0][..., None] - JP[:, 2].astype(F4)) ** 2; tt = np.broadcast_to(e.argmin(-1).astype(F4) / 59, d.shape); dp = np.sqrt(np.broadcast_to(e.min(-1), d.shape)); ux = abs(x - .1205); jal = (dp < .03)
    d += lipit(x, y, z, .0011, 30) + .0016 * np.exp(-((z + .112 + 9 * (x - .118) ** 2) / .0022) ** 2) * (y1 < .09) - .0012 * step(-z, .112, .118) * (y1 < .085)  # kapkaki depan
    d += .0013 * np.exp(-((z - .052 - .25 * (y - .06)) / .002) ** 2) * (y < .15) + .0018 * jal * step(.0165 - ux, 0, .003) - .0014 * jal * np.exp(-((ux - .0215) / .004) ** 2)  # tumit, lidah, pinggiran lubang tali
    lb = 7; ph = tt * lb; dist = np.sqrt(((ph - np.round(ph)) / lb * .19) ** 2 + (ux - .0215) ** 2); d = d - .0011 * jal * np.exp(-((dist - .0034) / .0011) ** 2) + .0015 * jal * np.exp(-(dist / .002) ** 2) * (tt > .02)
    d += lipit(x, y, z, .0016, 60, 5) * np.exp(-((tt - .22) / .14) ** 2) * (dp < .05); jadi('lars', K, d, 8, 'lars', 2300)
    f0 = lambda P: P
    pr = []
    for i in range(lb):
        for g in (-1, 1):
            L = []
            for w in np.linspace(-1, 1, 9): t = (i + .15 + (w + 1) / 2 * .85) / lb; j = min(59, int(t * 59)); q, nn = JP[j], JN[j]; o = np.array((.1205 + g * w * .0215, q[1], q[2])) + nn * .05; h = kena(lars, o, -nn, .12, -.0008); L.append(h + nn * (.0008 + (1 - w * w) * (.0022 if g > 0 else .0006)))
            pr.append(np.array(L))
    q = np.concatenate(pr); KT = Kisi(q.min(0) - .008, q.max(0) + .008, .00135); d = np.full(KT.x.shape, 1., F4)
    for L in pr:
        for a, b in zip(L[:-1], L[1:]):
            ia = np.maximum(0, ((np.minimum(a, b) - .007 - KT.lo) / KT.vox).astype(int)); ib = ((np.maximum(a, b) + .007 - KT.lo) / KT.vox).astype(int) + 1; sl = tuple(slice(i, j) for i, j in zip(ia, ib)); d[sl] = np.minimum(d[sl], btg((KT.x[sl], KT.y[sl], KT.z[sl]), a, b, .0024))
    jadi('lars_tali', KT, d, 10, 'lars', 1500)
    KS = Kisi((.065, -.004, -.19), (.178, .05, .115), .0014); x, y, z = KS.x, KS.y, KS.z; d2 = tapak(x, z); y = y - np.maximum(0, -z - .095) ** 2 * 2; w = np.maximum(d2 - .0022, abs(y - .0325) - .0034) - .0006; st = np.arctan2(x - X0, z + .03) * .1; w += .0007 * np.exp(-(abs(d2 + .0001) / .0008) ** 2) * (np.sin(st * 2 * np.pi / .0055) > 0); jadi('lars_pelipit', KS, w, 12, 'foot', 420)
    al = np.maximum(d2 - .0002, abs(y - .021) - .0105); tk = .5 + .5 * np.cos(z * 2 * np.pi / .0165); hk = np.maximum(d2 + .0012 + .0035 * step(tk, .72, .9), np.maximum(abs(y - .0065) - .0065, np.minimum(.024 - z, z + .026) * -1 * 0 + np.where(z > 0, .026 - z, z + .026))); al = np.minimum(al - .0008, hk - .0008); al += .0009 * np.exp(-((y - .0225) / .0012) ** 2); jadi('lars_sol', KS, al, 9, 'foot', 900)
if HANYA:
    L = buka('g-' + GRUP); B = [m for m in json.loads(str(L['meta'])) if m[0] not in [q[0] for q in META]]
    for m in B:
        for k in ('_h', '_hf', '_l', '_lf'): OUT[m[0] + k] = L[m[0] + k]
    META += B
print('jumlah ringan', sum(len(OUT[m[0] + '_lf']) for m in META)); np.savez(KERJA + 'g-' + GRUP + '.npz', meta=json.dumps(META), **OUT)
