# Simpan tangan.blend menjadi public/assets/tangan.glb. Jalankan dari folder proyek:
#   blender -b model/tangan.blend --python model/ekspor-tangan.py
import bpy, os
bpy.ops.object.select_all(action='DESELECT')
for n in ('tanganR', 'tanganL'): bpy.data.objects[n].select_set(True)
out = os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath), '..', 'public', 'assets', 'tangan.glb'))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=88, export_animations=False, export_attributes=True, export_extras=True, export_vertex_color='NONE')
print('Tersimpan', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
