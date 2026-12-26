# Simpan senjata.blend menjadi public/assets/senjata.glb. Jalankan dari folder proyek:
#   blender -b model/senjata.blend --python model/ekspor-senjata.py
import bpy, os
for o in bpy.data.objects: o.location = (0, 0, 0); o.select_set(True)
out = os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath), '..', 'public', 'assets', 'senjata.glb'))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=82, export_animations=False, export_extras=True, export_vertex_color='NONE', export_tangents=False, export_meshopt_compression_enable=True)
print('Tersimpan', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
