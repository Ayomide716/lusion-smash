import sys; sys.path.insert(0,'.'); from lib import *; import time
bpy.ops.wm.open_mainfile(filepath='/root/b3d/objs.blend'); S=bpy.context.scene
names=(sys.argv[1].split(',') if len(sys.argv)>1 else ['stall','ember','cake','journal','party','plant','books'])
W=int(sys.argv[2]) if len(sys.argv)>2 else 640
all_=['stall','ember','cake','journal','party','plant','books','lamp','phone','shelf','steps','radio','chair','letter']
S.render.engine='CYCLES'; S.cycles.samples=40; S.cycles.use_denoising=True; S.cycles.device='CPU'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.9,.93,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
l=bpy.data.lights.new('k','AREA'); l.energy=420; l.size=2.2; l.color=(1,.94,.86); lo=bpy.data.objects.new('k',l); lo.location=(-3.2,-1.6,4.2); lo.rotation_euler=(Vector((0,0,.4))-lo.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(lo)
me=bpy.data.meshes.new('t'); me.from_pydata([(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[],[(0,1,2,3)]); t=bpy.data.objects.new('t',me); S.collection.objects.link(t); m=bpy.data.materials.new('tt'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.62,.5,.4,1); me.materials.append(m)
c=bpy.data.cameras.new('c'); c.lens=62; co=bpy.data.objects.new('c',c); S.collection.objects.link(co); S.camera=co
co.location=(-1.0,-6.0,2.3); co.rotation_euler=(Vector((0,0,.72))-co.location).to_track_quat('-Z','Y').to_euler()
# glass in cycles
g=bpy.data.materials['glass'].node_tree.nodes['Principled BSDF']; g.inputs['Alpha'].default_value=1; g.inputs['Transmission Weight'].default_value=1; g.inputs['IOR'].default_value=1.05
S.render.resolution_x=W; S.render.resolution_y=int(W*.8); S.view_settings.view_transform='AgX'
for n in names:
    for k in all_:
        for o in [bpy.data.objects[k]]+list(bpy.data.objects[k].children_recursive): o.hide_render=(k!=n)
    S.render.filepath=f'/root/b3d/out/p_{n}.png'; bpy.ops.render.render(write_still=True)
