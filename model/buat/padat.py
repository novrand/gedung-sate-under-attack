# Benda padat dari medan jarak: dihitung di kisi rapat, lalu dijadikan jala dengan OpenVDB bawaan Blender. Ruang game.
import numpy as np, openvdb
from mathutils.bvhtree import BVHTree
F4 = np.float32
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def step(x, a, b): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
def sampel(A, u, v, w):  # baca kisi A pada letak pecahan (trilinier)
    n = A.shape; u, v, w = (np.clip(q, 0, m - 1.001) for q, m in zip((u, v, w), n)); i, j, k = u.astype(np.int32), v.astype(np.int32), w.astype(np.int32); a, b, c = u - i, v - j, w - k; B = A.ravel(); s1 = n[2]; s0 = n[1] * n[2]; q = i * s0 + j * s1 + k
    f = lambda o: B[q + o]; x0 = f(0) * (1 - c) + f(1) * c; x1 = f(s1) * (1 - c) + f(s1 + 1) * c; y0 = f(s0) * (1 - c) + f(s0 + 1) * c; y1 = f(s0 + s1) * (1 - c) + f(s0 + s1 + 1) * c
    return (x0 * (1 - b) + x1 * b) * (1 - a) + (y0 * (1 - b) + y1 * b) * a
_L = np.random.default_rng(7).random((24, 24, 24), F4)
def derau(x, y, z, f, s=0):  # derau halus -1..1, f = kerapatan per meter
    u, v, w = ((q * f + s * o) % 23 for q, o in ((x, 3.7), (y, 5.1), (z, 9.3))); g = lambda q: np.floor(q) + (lambda t: t * t * (3 - 2 * t))(q - np.floor(q)); return sampel(_L, g(u), g(v), g(w)) * 2 - 1
def blur(A, s):
    if s <= 0: return A
    r = int(np.ceil(s * 2.5)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in range(3): p = np.pad(A, [(r, r) if i == ax else (0, 0) for i in range(3)], 'edge'); A = sum(k[i] * np.take(p, range(i, i + A.shape[ax]), ax) for i in range(2 * r + 1))
    return A.astype(F4)
class Medan:  # jarak bertanda ke jala terbuka (luar = positif), di kisi kasar yang boleh dihaluskan
    def __init__(s, p, f, lo, hi, vox=.006, halus=0):
        s.lo, s.vox = np.array(lo, float), vox; n = np.ceil((np.array(hi) - lo) / vox).astype(int) + 1; T = BVHTree.FromPolygons([tuple(q) for q in p.tolist()], [list(dict.fromkeys(q)) for q in f.tolist()]); A = np.empty(n, F4); near = T.find_nearest
        for i in range(n[0]):
            for j in range(n[1]):
                for k in range(n[2]):
                    q = (lo[0] + i * vox, lo[1] + j * vox, lo[2] + k * vox); c, m, _, d = near(q); A[i, j, k] = d if (q[0] - c[0]) * m[0] + (q[1] - c[1]) * m[1] + (q[2] - c[2]) * m[2] > 0 else -d
        s.A = blur(A, halus / vox)
    def __call__(s, x, y, z): return sampel(s.A, (x - s.lo[0]) / s.vox, (y - s.lo[1]) / s.vox, (z - s.lo[2]) / s.vox)
def kena(fn, o, d, L=.3, h=0):  # titik pertama fn = h sepanjang sinar dari o ke arah d
    o, d = np.array(o, float), np.array(d, float); d /= np.linalg.norm(d); t = np.linspace(0, L, 1200); P = o + t[:, None] * d; v = fn(*P.T.astype(F4)) - h; i = int(np.argmax(v < 0)); assert v[i] < 0, ('sinar meleset', o, d); return P[i]
def normal(fn, p, e=.004): g = np.array([fn(*[np.array([p[j] + (e if i == j else 0)], F4) for j in range(3)])[0] - fn(*[np.array([p[j] - (e if i == j else 0)], F4) for j in range(3)])[0] for i in range(3)]); return g / np.linalg.norm(g)
def arah(z, y=(0, 1, 0)): z = np.array(z, float); z /= np.linalg.norm(z); x = np.cross(y, z); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z], 1)  # kolom: sumbu lokal
class Kisi:
    def __init__(s, lo, hi, vox): s.lo, s.vox = np.array(lo, float), vox; n = np.ceil((np.array(hi) - lo) / vox).astype(int) + 1; s.x, s.y, s.z = np.meshgrid(*[(lo[i] + np.arange(n[i]) * vox).astype(F4) for i in range(3)], indexing='ij')
    def di(s, c, R=None): x, y, z = s.x - F4(c[0]), s.y - F4(c[1]), s.z - F4(c[2]); return (x, y, z) if R is None else tuple(x * F4(R[0, i]) + y * F4(R[1, i]) + z * F4(R[2, i]) for i in range(3))
    def jala(s, d):
        d = d.astype(F4).copy(); w = 1.0
        for sl in ((0,), (-1,), (slice(None), 0), (slice(None), -1), (slice(None), slice(None), 0), (slice(None), slice(None), -1)): d[sl] = np.maximum(d[sl], s.vox * .5)
        g = openvdb.FloatGrid(w); g.copyFromArray(np.clip(d / s.vox, -1, w)); p, q = g.convertToQuads(0); return p * s.vox + s.lo, q
def rk(P, h, r): x, y, z = (abs(q) - (a - r) for q, a in zip(P, h)); return np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2 + np.maximum(z, 0) ** 2) + np.minimum(np.maximum(np.maximum(x, y), z), 0) - r  # kotak membulat
def rk2(x, y, hx, hy, r): x, y = abs(x) - (hx - r), abs(y) - (hy - r); return np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2) + np.minimum(np.maximum(x, y), 0) - r
def btg(P, a, b, r, r2=None): r2 = r if r2 is None else r2; a, b = np.array(a, float), np.array(b, float); u = b - a; q = [P[i] - F4(a[i]) for i in range(3)]; t = np.clip(sum(q[i] * F4(u[i]) for i in range(3)) / F4(u @ u), 0, 1); return np.sqrt(sum((q[i] - t * F4(u[i])) ** 2 for i in range(3))) - (r + (r2 - r) * t)  # batang berujung bulat
def bola(P, s): k0 = np.sqrt(sum((P[i] / s[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((P[i] / s[i] ** 2) ** 2 for i in range(3))); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def poli2(x, z, V):  # jarak bertanda ke segi banyak tertutup di bidang xz
    d = np.full(x.shape, 1e9, F4); s = np.ones(x.shape, bool); n = len(V)
    for i in range(n):
        a, b = V[i], V[i - 1]; ex, ez = b - a; wx, wz = x - a[0], z - a[1]; t = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1); d = np.minimum(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2); c = (z >= a[1], z < b[1], ex * wz > ez * wx); s ^= (c[0] & c[1] & c[2]) | (~c[0] & ~c[1] & ~c[2])
    return np.where(s, np.sqrt(d), -np.sqrt(d))
