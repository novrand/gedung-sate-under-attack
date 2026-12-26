# Gambar cepat bentuk senjata sebelum dipanggang.
from logam import *
WARNA = dict(blk=(.035, .036, .038), stl=(.11, .112, .118), srb=(.45, .46, .48), pol=(.022, .022, .023), kar=(.012, .012, .012), brs=(.55, .36, .1), tmb=(.5, .22, .1), gls=(.01, .02, .05), put=(.75, .75, .7), kun=(.62, .38, .03), mrh=(.45, .02, .015), olv=(.16, .17, .06), grn=(.045, .075, .03), hit=(.012, .012, .014), tan=(.42, .33, .19), pita=(.03, .035, .03), nyl=(.9, .05, .02))
def lihat(B, out, kecil):
    M = {}
    for k, c in WARNA.items(): m = bpy.data.materials.new(k); m.diffuse_color = (*[v ** (1 / 2.2) if 0 else v for v in c], 1); m.roughness = .4; M[k] = m
    for q in B:
        q['ringan'].hide_render = True
        for b, o in [(q['bahan'], q['rapat'])] + list(q['detail']): o.data.materials.clear(); o.data.materials.append(M[b]); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=.6)
    r = sc.render; r.engine = 'BLENDER_WORKBENCH'; s = sc.display.shading; s.light = 'STUDIO'; s.color_type = 'MATERIAL'; s.show_cavity = True; s.cavity_type = 'BOTH'; s.show_shadows = False; s.show_specular_highlight = True; sc.display.render_aa = '8'; r.film_transparent = False; sc.view_settings.view_transform = 'Standard'; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.45, .47, .5)
    P = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in [q['rapat'] for q in B]]); lo, hi = P.min(0), P.max(0); c = Vector((lo + hi) / 2); L = float((hi - lo)[1]); H = float((hi - lo)[2]); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; r.resolution_x = 1500 if not kecil else 1000; r.resolution_y = 560 if not kecil else 800
    for i, d in enumerate([(1, 0, 0), (-1, -.55, .45)]): d = Vector(d).normalized(); cam.location = c + d * 3; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.data.ortho_scale = max(L * 1.06, H * 1.1 * r.resolution_x / r.resolution_y); r.filepath = out.replace('.png', f'-{i}.png'); bpy.ops.render.render(write_still=True)
