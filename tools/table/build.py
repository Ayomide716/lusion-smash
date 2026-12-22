import sys; sys.path.insert(0,'.'); from lib import *; import models, models2, models3, time
bpy.ops.wm.read_factory_settings(use_empty=True)
names=['stall','ember','cake','journal','party','plant','books','lamp','phone','shelf','steps','radio','chair','letter']
G={n:(getattr(models,n,None) or getattr(models2,n,None) or getattr(models3,n))() for n in names}
bpy.context.view_layer.update()
# apply modifiers, then join meshes by (animated group, material) handled in export
dg=bpy.context.evaluated_depsgraph_get()
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.modifiers:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; me.shade_smooth(); me.set_sharp_from_angle(angle=1.05)
tot=0
for n,g in G.items():
    t=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in g.children_recursive if o.type=='MESH'); tot+=t; print(n,t)
print('tris',tot); bpy.ops.wm.save_as_mainfile(filepath='/root/b3d/objs.blend')
