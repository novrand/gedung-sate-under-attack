# Alat bentuk untuk senjata: profil samping, bubutan, pipa, rel, tulisan, dan potongan. Ruang senjata: laras ke -z, kanan +x, atas +y, titik nol = genggaman tangan kanan.
import bpy, bmesh, math
import numpy as np
from mathutils import Matrix, Vector
PI = math.pi
G2B = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
_n = [0]
def objek(bm, nama='b'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(nama); bm.to_mesh(me); bm.free(); _n[0] += 1; o = bpy.data.objects.new(f'{nama}{_n[0]}', me); sc.collection.objects.link(o); return o
def dari(p, f, nama='b'):  # titik dalam ruang senjata
    bm = bmesh.new(); v = [bm.verts.new(q) for q in np.asarray(p, float) @ G2B]
    for q in f: bm.faces.new([v[i] for i in q])
    return objek(bm, nama)
def bulat(pts, n=4):  # sudut membulat: titik (z, y, r)
    out = []; N = len(pts)
    for i, q in enumerate(pts):
        r = q[2] if len(q) > 2 else 0; p = np.array(q[:2], float)
        if not r: out.append(p); continue
        a, b = np.array(pts[i - 1][:2], float) - p, np.array(pts[(i + 1) % N][:2], float) - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb; t = math.acos(max(-1, min(1, a @ b))); d = min(r / math.tan(t / 2), la * .48, lb * .48); r = d * math.tan(t / 2); c = p + (a + b) / np.linalg.norm(a + b) * r / math.sin(t / 2); s, e = p + a * d - c, p + b * d - c; w = math.acos(max(-1, min(1, s @ e / r / r))); k = max(1, round(n * w / (PI / 2)))
        for j in range(k + 1): u = j / k; out.append(c + (s * math.sin((1 - u) * w) + e * math.sin(u * w)) / math.sin(w))
    return out
def miring(o, b, s=2, sudut=50):  # tumpulkan rusuk
    bm = bmesh.new(); bm.from_mesh(o.data); E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(sudut)]; bmesh.ops.bevel(bm, geom=E, offset=b, segments=s, profile=.5, affect='EDGES', clamp_overlap=True); bm.to_mesh(o.data); bm.free(); return o
def prf(pts, w, x=0, b=0, s=2, n=4):  # profil samping (z, y[, r]) setebal w; b = tumpul di kedua sisi
    P = bulat(pts, n); N = len(P); p = [(x + k * w / 2, q[1], q[0]) for k in (-1, 1) for q in P]; o = dari(p, [list(range(N)), list(range(2 * N - 1, N - 1, -1))] + [[i, (i + 1) % N, N + (i + 1) % N, N + i] for i in range(N)], 'prf')
    if b:
        bm = bmesh.new(); bm.from_mesh(o.data); E = [e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-7]; bmesh.ops.bevel(bm, geom=E, offset=b, segments=s, profile=.5, affect='EDGES', clamp_overlap=True); bm.to_mesh(o.data); bm.free()
    return o
def prz(pts, z0, z1, b=0, s=2, n=4):  # profil penampang (x, y[, r]) memanjang searah laras
    P = bulat(pts, n); N = len(P); o = dari([(q[0], q[1], z) for z in (z0, z1) for q in P], [list(range(N)), list(range(2 * N - 1, N - 1, -1))] + [[i, (i + 1) % N, N + (i + 1) % N, N + i] for i in range(N)], 'prz')
    if b:
        bm = bmesh.new(); bm.from_mesh(o.data); E = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-7]; bmesh.ops.bevel(bm, geom=E, offset=b, segments=s, profile=.5, affect='EDGES', clamp_overlap=True); bm.to_mesh(o.data); bm.free()
    return o
def pindah(o, d=(0, 0, 0), rx=0, ry=0, rz=0, k=1):  # putar lalu geser, dalam ruang senjata
    M = Matrix(G2B.T.tolist()).to_4x4(); R = Matrix.Translation(Vector(d)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(k, 4); o.data.transform(M @ R @ M.inverted()); return o
def kotak(w, h, d, p=(0, 0, 0), b=0, s=1, **r):
    o = dari([(x * w / 2, y * h / 2, z * d / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], 'kotak'); return pindah(miring(o, b, s) if b else o, p, **r)
def bubut(L, p=(0, 0), seg=24, sb='z', at=0):  # L: (jari-jari, letak sepanjang sumbu); p: pusat di dua sumbu lain (x,y) | (y,z) | (x,z)
    P = []; F = []; R = [(max(r, 0), t) for r, t in L]; idx = []
    for r, t in R:
        if r < 1e-6: idx.append([len(P)]); P.append((0, 0, t))
        else: idx.append(list(range(len(P), len(P) + seg))); P += [(r * math.cos(a), r * math.sin(a), t) for a in (np.arange(seg) + .5) / seg * 2 * PI]
    for a, b in zip(idx, idx[1:]):
        for i in range(seg):
            j = (i + 1) % seg; q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q)); (F.append(q) if len(q) > 2 else None)
    if len(idx[0]) > 1: F.append(idx[0])
    if len(idx[-1]) > 1: F.append(idx[-1][::-1])
    P = np.array(P, float); P = P if sb == 'z' else P[:, [2, 0, 1]] if sb == 'x' else P[:, [1, 2, 0]]; c = (p[0], p[1], at) if sb == 'z' else (at, p[0], p[1]) if sb == 'x' else (p[0], at, p[1]); return dari(P + np.array(c), F, 'bubut')
def tab(r, a, b, p=(0, 0), seg=24, sb='z', t=.0006): a, b = min(a, b), max(a, b); t = min(t, r * .4, (b - a) * .4); return bubut([(r - t, a), (r, a + t), (r, b - t), (r - t, b)] if t else [(r, a), (r, b)], p, seg, sb)
def pipa(pts, r, seg=10, n=1, tutup=False):  # pipa mengikuti titik (x,y,z); n = penghalusan lengkung
    P = np.array(pts, float)
    if n > 1:
        Q = np.vstack([P[-1], P, P[:2]]) if tutup else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); O = []
        for i in range(1, len(Q) - 2):
            for u in np.arange(n) / n: a, b, c, d = Q[i - 1:i + 3]; O.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
        P = np.array(O if tutup else O + [P[-1]])
    N = len(P); T = np.array([(P[(i + 1) % N] - P[i - 1]) if tutup or 0 < i < N - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]) for i in range(N)]); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], (1, 0, 0) if abs(T[0][0]) < .8 else (0, 1, 0)); V = []
    for i in range(N): u = u - (u @ T[i]) * T[i]; u /= np.linalg.norm(u); w = np.cross(T[i], u); V += [P[i] + r * (math.cos(a) * u + math.sin(a) * w) for a in np.arange(seg) / seg * 2 * PI]
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) % N * seg + (j + 1) % seg, (i + 1) % N * seg + j] for i in range(N if tutup else N - 1) for j in range(seg)]; return dari(V, F + ([] if tutup else [list(range(seg)), list(range((N - 1) * seg, N * seg))]), 'pipa')
def cincin(R, r, p=(0, 0, 0), sb='z', n=24, seg=8): A = np.arange(n) / n * 2 * PI; c, s = R * np.cos(A), R * np.sin(A); o = 0 * A; q = np.stack({'z': (c, s, o), 'x': (o, c, s), 'y': (s, o, c)}[sb], 1) + np.array(p, float); return pipa(q, r, seg, 1, True)
def bola(r, p=(0, 0, 0), k=(1, 1, 1), n=14, seg=20): o = bubut([(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(0, PI, n)], seg=seg, sb='y'); o.data.transform(Matrix.Diagonal((k[0], k[2], k[1], 1))); return pindah(o, p)
def salin(o): q = o.copy(); q.data = o.data.copy(); sc.collection.objects.link(q); return q
def cermin(o):
    q = salin(o); bm = bmesh.new(); bm.from_mesh(q.data)
    for v in bm.verts: v.co.x *= -1
    bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(q.data); bm.free(); return q
def buang(*L):
    for o in L: bpy.data.objects.remove(o)
def _bool(a, L, op):
    for o in L:
        m = a.modifiers.new('b', 'BOOLEAN'); m.object = o; m.operation = op; m.solver = 'MANIFOLD'; bpy.context.view_layer.objects.active = a; n0 = len(a.data.polygons); bpy.ops.object.modifier_apply(modifier='b')
        if not len(a.data.polygons): raise SystemExit(f'potongan gagal: {a.name} {op} {o.name}, muka semula {n0}')
    buang(*L); return a
def pot(a, *L): return _bool(a, L, 'DIFFERENCE')
def gab(a, *L): return _bool(a, L, 'UNION')
def iris(a, *L): return _bool(a, L, 'INTERSECT')
def satu(*L):  # kumpulkan tanpa melebur
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); return L[0]
def teks(t, h, p, sisi=1, tebal=.0003, miring=0, rx=0, ry=0, jarak=1, rata='CENTER'):  # tulisan di sisi kanan (1), kiri (-1), atau atas (0); p = tengah tulisan
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = h * 1.42; c.extrude = tebal; c.align_x = rata; c.align_y = 'CENTER'; c.shear = miring; c.space_character = jarak; c.resolution_u = 2; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d)); bpy.data.objects.remove(o); q = bpy.data.objects.new('teks', me); sc.collection.objects.link(q)
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); u, w, e = v.T; g = np.stack([e, w, -u] if sisi > 0 else [-e, w, u] if sisi < 0 else [u, e, -w], 1); me.vertices.foreach_set('co', (g @ G2B).ravel()); me.update()
    return pindah(q, p, rx=rx, ry=ry)
def lengkung(o, R, y0=0):  # tempel tulisan datar ke dinding tabung tegak berjari-jari R
    v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ G2B.T; a = v[:, 2] / R; r = np.abs(v[:, 0]); s = np.sign(v[:, 0]); v2 = np.stack([s * r * np.cos(a), v[:, 1], r * np.sin(a)], 1); o.data.vertices.foreach_set('co', (v2 @ G2B).ravel()); o.data.update(); return o
def rel(z0, z1, y, w=.0212, x=0, t=.0062, rz=0, p=None):  # rel Picatinny: alas trapesium dengan lekuk melintang
    a, b = min(z0, z1), max(z0, z1); o = prz([(-w * .37, -.003), (w * .37, -.003), (w * .37, t * .35), (w / 2, t * .55), (w / 2, t * .8), (w * .4, t), (-w * .4, t), (-w / 2, t * .8), (-w / 2, t * .55), (-w * .37, t * .35)], a, b); L = []; z = a + .006
    while z + .0053 < b - .002: L.append(kotak(w * 1.2, .01, .0053, (0, t * .42 + .005, z + .00265))); z += .01001
    o = pot(o, *L) if L else o; return pindah(o, p or (x, y, 0), rz=rz)
def sekrup(r, p, sb='x', arah=1, t=.0012, jenis='heks'):  # kepala sekrup atau pasak; jenis: heks | belah | polos
    a = {'x': 0, 'y': 1, 'z': 2}[sb]; c = [p[i] for i in range(3) if i != a] if sb != 'y' else [p[0], p[2]]; o = bubut([(r, -t), (r, t * .6), (r * .82, t), (0, t)], c, 18, sb, p[a]) if arah > 0 else bubut([(0, -t), (r * .82, -t), (r, -t * .6), (r, t)], c, 18, sb, p[a])
    if jenis == 'polos': return o
    d = [p[0], p[1], p[2]]; d[a] += arah * t; k = bubut([(r * .55, -t * .8), (r * .55, t * .8)], [d[i] for i in range(3) if i != a] if sb != 'y' else [d[0], d[2]], 6, sb, d[a]) if jenis == 'heks' else kotak(*[t * 1.2 if i == a else (r * .28 if i == (2 if sb != 'z' else 0) else r * 2.4) for i in range(3)], p=tuple(d)); return pot(o, k)
# --- kumpulan bagian satu senjata ---
BAGIAN = []
def pasang(bahan, o, detail=(), alur=(), grup='', cat=()):
    """o: bentuk ringan (masuk game). alur: potongan halus dan detail: tempelan halus, keduanya hanya untuk panggangan. cat: (bahan, tulisan) berwarna lain. grup: '' badan, 'm' magasin, 's' kokang."""
    h = salin(o); h = pot(h, *alur) if len(alur) else h; BAGIAN.append(dict(bahan=bahan, ringan=o, rapat=h, detail=[(bahan, d) for d in detail] + list(cat), grup=grup)); return o
