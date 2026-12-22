import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise
pi=math.pi
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)
# name: (hex, rough, metal)
PAL=dict(
 ivory=('#f3ece1',.55,0), cream=('#fbf5ea',.62,0), porcelain=('#f6f2ec',.22,0), blush=('#f3c9d6',.6,0), pink=('#db2777',.38,0), satin=('#d62a74',.3,0),
 ink=('#1b2440',.7,0), navy=('#14274d',.62,0), green=('#1f7a4a',.72,0), leaf=('#4f8a4c',.5,0), stem=('#6f9a55',.6,0),
 clay=('#b9603f',.82,0), claydark=('#8f452c',.9,0), oak=('#c99e6b',.6,0), oakdark=('#9a6d43',.62,0), brass=('#c8963e',.28,1), soil=('#3a2a22',.95,0), ash=('#8d857d',.98,0),
 coal=('#1d1715',.9,0), sponge=('#f0cf93',.9,0), jam=('#c2255c',.35,0), orange=('#ec8a2c',.5,0), lime=('#8fb13c',.5,0), tomato=('#d9413a',.35,0),
 paper=('#fbf8f1',.85,0), pageside=('#ece3d2',.9,0), amber=('#d9992f',.62,0), glass=('#ffffff',.03,0), bulb=('#ffdf9e',.4,0), kraft=('#d8b68a',.85,0), page=('#ffffff',.85,0), wood=('#ffffff',.55,0), cherry=('#b3124a',.12,0))
def mat(n):
    m=bpy.data.materials.get(n)
    if m: return m
    h,r,me=PAL[n]; m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*srgb(h),1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=me
    if n=='glass': b.inputs['Alpha'].default_value=.12
    return m
ROOT={}
def grp(name,parent=None,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None); bpy.context.scene.collection.objects.link(o); o.location=loc
    if parent: o.parent=parent
    return o
def obj(name,verts,faces,m,parent=None,loc=(0,0,0),rot=(0,0,0),sharp=35,uv=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.validate(); bmx=bmesh.new(); bmx.from_mesh(me)
    if sharp is not False: bmesh.ops.recalc_face_normals(bmx,faces=bmx.faces)
    bmx.to_mesh(me); bmx.free()
    return fin(name,me,m,parent,loc,rot,sharp,uv)
def fin(name,me,m,parent,loc,rot,sharp=35,uv=None):
    ms=m if isinstance(m,(list,tuple)) else [m]
    for x in ms: me.materials.append(mat(x))
    me.shade_smooth()
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot
    if parent: o.parent=parent
    return o
def lathe(name,prof,m,parent=None,loc=(0,0,0),rot=(0,0,0),seg=56,a0=0,a1=2*pi,sharp=35,wob=0,star=0,starn=6,twist=0):
    full=abs(a1-a0-2*pi)<1e-6; n=seg if full else seg+1; V=[];F=[]
    for k,(r,z) in enumerate(prof):
        for i in range(n):
            a=a0+(a1-a0)*i/seg; rr=r*(1+star*math.cos(starn*a+twist*k))
            if wob: rr*=1+wob*noise.noise(Vector((math.cos(a)*1.3,math.sin(a)*1.3,z*2.2)))
            V.append((rr*math.cos(a),rr*math.sin(a),z))
    for k in range(len(prof)-1):
        for i in range(seg):
            j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    if full: bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(me); bm.free()
    return fin(name,me,m,parent,loc,rot,sharp)
def rbox(name,w,d,h,r,m,parent=None,loc=(0,0,0),rot=(0,0,0),seg=3,sub=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts)
    if sub:
        bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges],cuts=sub,use_grid_fill=True)
        sh=[e for e in bm.edges if e.calc_face_angle(0)>1]
    else: sh=list(bm.edges)
    bmesh.ops.bevel(bm,geom=sh,offset=r,segments=seg,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return fin(name,me,m,parent,loc,rot,40)
def tube(name,pts,r,m,parent=None,loc=(0,0,0),rot=(0,0,0),seg=10,flat=1.0,cap=True):
    P=[Vector(p) for p in pts]; V=[];F=[]; N=len(P); up=Vector((0,0,1)); prev=None
    for i,p in enumerate(P):
        t=(P[min(i+1,N-1)]-P[max(i-1,0)]).normalized()
        if prev is None: x=t.cross(up) if abs(t.dot(up))<.95 else t.cross(Vector((1,0,0)))
        else: x=prev-t*prev.dot(t)
        x.normalize(); y=t.cross(x); prev=x; rr=r(i/(N-1)) if callable(r) else r
        for k in range(seg): a=2*pi*k/seg; V.append(p+x*math.cos(a)*rr+y*math.sin(a)*rr*flat)
    for i in range(N-1):
        for k in range(seg): F.append((i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k))
    if cap: F+= [tuple(range(seg))[::-1],tuple((N-1)*seg+k for k in range(seg))]
    return obj(name,V,F,m,parent,loc,rot,50)
def ball(name,r,m,parent=None,loc=(0,0,0),sub=3,scale=(1,1,1),rough=0,seed=0,sharp=180):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r)
    for v in bm.verts:
        if rough: v.co*=1+rough*noise.noise(v.co*(2.2/r)+Vector((seed*7.3,0,seed)))+rough*.5*noise.noise(v.co*(5/r)+Vector((0,seed,0)))
        v.co=Vector((v.co.x*scale[0],v.co.y*scale[1],v.co.z*scale[2]))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return fin(name,me,m,parent,loc,(0,0,0),sharp)
def grid(name,fn,nu,nv,m,parent=None,loc=(0,0,0),rot=(0,0,0),thick=0,uv=True,sharp=35,mi=None,flip=False):
    V=[];F=[];M=[]
    for j in range(nv+1):
        for i in range(nu+1): V.append(fn(i/nu,j/nv))
    for j in range(nv):
        for i in range(nu): a=j*(nu+1)+i; F.append((a,a+1,a+nu+2,a+nu+1)); M.append(mi(i,j) if mi else 0)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F)
    for p,k in zip(me.polygons,M): p.material_index=k
    if flip: me.flip_normals()
    if uv:
        l=me.uv_layers.new(name='UVMap')
        for lp in me.loops: vi=lp.vertex_index; l.data[lp.index].uv=((vi%(nu+1))/nu,(vi//(nu+1))/nv)
    o=fin(name,me,m,parent,loc,rot,sharp)
    if thick: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=0
    return o
def arc(r,z,a0,a1,n,cx=0): return [(cx+r*math.cos(a0+(a1-a0)*i/n),z+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
