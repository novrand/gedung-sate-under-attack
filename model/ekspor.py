# Simpan kepala.blend menjadi public/assets/kepala.glb. Jalankan dari folder proyek:
#   blender -b model/kepala.blend --python model/ekspor.py
import bpy, os
ob = bpy.data.objects['kepala']; bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.name == 'kepala' or o.name.startswith(('kain_', 'warna_')): o.select_set(True); o.location = (0, 0, 0)
bpy.context.view_layer.objects.active = ob
for k in ob.data.shape_keys.key_blocks[1:]: k.value = 0
ob.vertex_groups.clear()  # hanya penanda bagian, tidak dipakai game
out = os.path.join(os.path.dirname(bpy.data.filepath), '..', 'public', 'assets', 'kepala.glb')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_yup=True, export_morph=True, export_morph_normal=True, export_try_sparse_sk=True, export_image_format='WEBP', export_image_quality=88, export_vertex_color='ACTIVE', export_animations=False, export_skins=False)
print('Tersimpan', os.path.abspath(out), round(os.path.getsize(out) / 1e6, 2), 'MB')
