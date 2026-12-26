# Kerangka game (sama dengan J di public/js/body.js) dan alat bersama. Ruang game: y atas, muka ke -z. Ruang Blender: z atas, muka ke +y.
import numpy as np, os
KERJA = os.environ['KERJA'].replace('\\', '/').rstrip('/') + '/'  # folder sementara untuk hasil antar tahap
BN = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
AD = np.array([.6, -.8]); UA, FA = .285, .265
J = {'hips': (0, .97, 0), 'spine': (0, 1.1, .01), 'chest': (0, 1.27, .015), 'head': (0, 1.55, .01)}
for s, n in ((-1, 'L'), (1, 'R')):
    J |= {'thigh' + n: (s * .105, .93, 0), 'shin' + n: (s * .115, .5, 0), 'foot' + n: (s * .12, .09, .03)}
    for k, t in (('arm', 0), ('fore', UA), ('hand', UA + FA)): J[k + n] = (s * (.195 + AD[0] * t), 1.445 + AD[1] * t, .015)
J = {k: np.array(v, float) for k, v in J.items()}
G2B = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # baris (x,y,z) game @ G2B = (x,-z,y) Blender
B2G = G2B.T
def simpan(n, **k): np.savez_compressed(KERJA + n + '.npz', **k); print('simpan', n, {a: b.shape for a, b in k.items()})
def buka(n): return np.load(KERJA + n + '.npz')
