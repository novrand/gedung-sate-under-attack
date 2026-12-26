# Gabungkan semua senjata hasil panggangan (KERJA/<id>.blend) menjadi model/senjata.blend, dijajar supaya enak dilihat. Jalankan: KERJA=folder blender -b --python model/buat/rakit_senjata.py
import bpy, os
import numpy as np
KERJA = os.environ['KERJA'].replace('\\', '/').rstrip('/') + '/'; KEL = os.path.dirname(os.path.abspath(__file__)); L = ['ss2', 'ss1', 'spr3', 'sg1', 'pm3', 'g2', 'g2e', 'knife', 'he', 'flash', 'smoke', 'c4']
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.name = 'senjata'
for i, n in enumerate(L):
    with bpy.data.libraries.load(KERJA + n + '.blend') as (a, b): b.objects = [q for q in a.objects if q.split('_')[0] == n]
    for o in b.objects: sc.collection.objects.link(o); o.location = (1.2 * (i % 3), 0, -.45 * (i // 3) - (3 if o.name.endswith('_jauh') else 0))
for im in bpy.data.images:  # simpan sebagai WebP supaya berkasnya kecil; tulisan pada warna butuh mutu lebih tinggi
    if not im.name.count('_'): continue
    f = KERJA + im.name + '.webp'; cs = im.colorspace_settings.name; b = np.empty(im.size[0] * im.size[1] * 4, 'f'); im.pixels.foreach_get(b); q = bpy.data.images.new('q', *im.size); q.colorspace_settings.name = cs; q.pixels.foreach_set(b); q.file_format = 'WEBP'; q.save(filepath=f, quality=dict(warna=86, normal=84).get(im.name.split('_')[1], 80)); bpy.data.images.remove(q); im2 = bpy.data.images.load(f); im2.colorspace_settings.name = cs; im2.pack(); im2.filepath = im2.filepath_raw = '//' + im.name + '.webp'; [setattr(p, 'filepath', '//' + im.name + '.webp') for p in im2.packed_files]; nm = im.name; im.user_remap(im2); bpy.data.images.remove(im); im2.name = nm
for m in bpy.data.materials: m.use_backface_culling = True
for im in bpy.data.images:  # timpa sisa alamat folder di penyimpanan nama berkas
    for q in [im, *im.packed_files]: n = q.filepath; q.filepath = '_' * 1000; q.filepath = n
sc.render.filepath = '//'; out = os.path.join(KEL, '..', 'senjata.blend'); out = os.path.abspath(out); bpy.data.libraries.write(out, {sc}, compress=True); print('BLEND', len(sc.objects), 'benda', round(os.path.getsize(out) / 1e6, 2), 'MB')
