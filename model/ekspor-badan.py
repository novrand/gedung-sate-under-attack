# Simpan badan.blend menjadi public/assets/badan.glb. Jalankan dari folder proyek:
#   blender -b model/badan.blend --python model/ekspor-badan.py
import bpy, os
bpy.ops.object.select_all(action='DESELECT')
for n in ('kerangka', 'dekat', 'sedang'): o = bpy.data.objects[n]; o.location = (0, 0, 0); o.select_set(True)
out = os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath), '..', 'public', 'assets', 'badan.glb'))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=88, export_animations=False, export_skins=True, export_attributes=True, export_extras=True, export_vertex_color='NONE', export_def_bones=False)
print('Tersimpan', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
