import sys; sys.path.insert(0,'.'); from lib import *; import models2; import struct, json, gzip, time
bpy.ops.wm.open_mainfile(filepath='/root/b3d/objs.blend'); S=bpy.context.scene
names=sys.argv[1].split(',') if len(sys.argv)>1 else ['lamp','stall','ember','cake','journal','party','plant','books','phone','shelf','steps','radio','chair','letter']
parts={'stall_awning','stall_bulbs','ember_coals','cake_dome','cake_slice','journal_leaf','journal_gear','gift_lid','plant_leaves','book_top','lamp_cord','phone_handset','phone_dial','shelf_sign','shelf_basket','shelf_beads','shelf_phone','steps_note','steps_plan','steps_fold','steps_plane','radio_needle','radio_knob','cab_drawer','cab_f1','cab_f2','cab_f3','letter_sheet','letter_half','letter_env','letter_flap','letter_pen'}
MATN=[k for k in PAL if k not in('wood',)]
S.render.engine='CYCLES'; S.cycles.samples=48; S.cycles.device='CPU'
w=bpy.data.worlds.new('w'); S.world=w; w.light_settings.distance=.7
def merge(objs,name,inv):
    V=[];N=[];A=[];U=[];M=[];T=[];off=0
    mv=[];mf=[];mm=[];uvs=[]
    for o in objs:
        me=o.data; mx=np.array(inv@o.matrix_world); n=len(me.vertices); co=np.empty(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@mx[:3,:3].T+mx[:3,3]
        ul=me.uv_layers.active
        for p in me.polygons:
            mf.append([v+off for v in p.vertices]); mm.append(me.materials[p.material_index].name); uvs.append([tuple(ul.data[l].uv) if ul else (0,0) for l in p.loop_indices])
        mv.append(co); off+=n
    me=bpy.data.meshes.new(name); me.from_pydata(np.concatenate(mv).tolist(),[],mf); me.shade_smooth(); 
    return me,mm,uvs
def wnorm(me):
    # Area-weighted corner normals inside each smooth group, so flat panels stay flat right up to their rounded edges.
    nl=len(me.loops); cn=np.empty((nl,3),'f4'); adj=[[] for _ in me.vertices]; fn=[]; fa=[]
    for p in me.polygons:
        fn.append(tuple(p.normal)); fa.append(p.area)
        for v in p.vertices: adj[v].append(p.index)
    fn=np.array(fn); fa=np.array(fa); c=math.cos(math.radians(50))
    for p in me.polygons:
        n=fn[p.index]
        for l,v in zip(p.loop_indices,p.vertices):
            a=adj[v]; k=fn[a]; w=np.where(k@n>c,fa[a],0); s=(k*w[:,None]).sum(0); q=np.linalg.norm(s); cn[l]=s/q if q>1e-12 else n
    return cn
blob=bytearray(); tot=0; Image=None
def objs_of(root,stop):
    r=[]
    for c in root.children:
        if c.name in stop: continue
        if c.type=='MESH': r.append(c)
        r+=objs_of(c,stop)
    return r
bpy.context.view_layer.update()
for n in names:
    root=bpy.data.objects[n]; P=[(n,root)]+[(o.name,o) for o in root.children_recursive if o.name in parts]
    built=[]
    for pn,po in P:
        src=objs_of(po,parts-{pn}); 
        if not src: continue
        # keep per-source sharpness by marking via angle again
        me,mm,uvs=merge(src,'M_'+pn,po.matrix_world.inverted()); me.set_sharp_from_angle(angle=math.radians(42))
        o=bpy.data.objects.new('M_'+pn,me); S.collection.objects.link(o); o.matrix_world=po.matrix_world
        a=me.color_attributes.new('ao','FLOAT_COLOR','POINT'); me.color_attributes.active_color=a; me.materials.append(mat('ivory'))
        built.append((pn,po,o,mm,uvs))
    # ground for contact AO
    gm=bpy.data.meshes.new('gd'); gs=1.8; gm.from_pydata([(-gs,-gs,-.001),(gs,-gs,-.001),(gs,gs,-.001),(-gs,gs,-.001)],[],[(0,1,2,3)]); u=gm.uv_layers.new(); 
    for i,q in enumerate(((0,0),(1,0),(1,1),(0,1))): u.data[i].uv=q
    go=bpy.data.objects.new('gd',gm); S.collection.objects.link(go); m2=bpy.data.materials.new('gm'); m2.use_nodes=True; img=bpy.data.images.new('ao_'+n,192,192,float_buffer=True); tn=m2.node_tree.nodes.new('ShaderNodeTexImage'); tn.image=img; m2.node_tree.nodes.active=tn; gm.materials.append(m2)
    keep={b[2].name for b in built}|{'gd'}
    for o in [x for x in S.collection.all_objects if x]: o.hide_render=o.name not in keep
    for b in built:
        if 'glass' in b[3]: b[2].hide_render=True
    for b in built:
        if 'glass' in b[3]: continue
        for q in built:
            if q[0] in ('gift_lid','book_top'): q[2].hide_render=(b[0]==n and q[0]=='gift_lid')
        bpy.ops.object.select_all(action='DESELECT'); b[2].select_set(True); bpy.context.view_layer.objects.active=b[2]; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    bpy.ops.object.select_all(action='DESELECT'); go.select_set(True); bpy.context.view_layer.objects.active=go; S.cycles.samples=160; bpy.ops.object.bake(type='AO',target='IMAGE_TEXTURES',margin=0); S.cycles.samples=48
    np.save(f'/root/b3d/out/ao_{n}.npy',np.array(img.pixels[:],dtype='f4').reshape(192,192,4)[...,0])
    blob=bytearray(); J={'name':n,'mats':MATN,'parts':[]}
    for pn,po,o,mm,uvs in built:
        me=o.data; nl=len(me.loops); cn=wnorm(me); vi=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',vi)
        co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
        if 'glass' in mm: ao=np.ones(len(co))
        else: c=np.empty(len(co)*4,'f4'); me.color_attributes['ao'].data.foreach_get('color',c); ao=c.reshape(-1,4)[:,0]
        lm=np.empty(nl,'i4'); lu=np.zeros((nl,2)); 
        for p,m_,uu in zip(me.polygons,mm,uvs):
            for k,l in enumerate(p.loop_indices): lm[l]=MATN.index(m_); lu[l]=uu[k]
        tex=np.isin(lm,[MATN.index('page')]); lu[~tex]=0
        qn=np.round(cn*127).astype('i4'); key={}; idx=np.empty(nl,'i4'); order=[]
        # triangles grouped so opaque first, then page / glass / coal / bulb
        tris=[]
        for p,m_ in zip(me.polygons,mm):
            L=list(p.loop_indices); g={'page':1,'glass':2,'coal':3,'bulb':4}.get(m_,0)
            for k in range(1,len(L)-1): tris.append((g,L[0],L[k],L[k+1]))
        tris.sort(key=lambda t:t[0]); I=[];groups={}
        for g,*t in tris:
            groups[g]=groups.get(g,0)+3
            for l in t:
                k=(vi[l],*qn[l],lm[l],round(lu[l][0],4),round(lu[l][1],4)); 
                if k not in key: key[k]=len(order); order.append(l)
                I.append(key[k])
        order=np.array(order); v=vi[order]; pos=co[v]; lo=pos.min(0); hi=pos.max(0); sc=np.maximum(hi-lo,1e-6)
        # to y-up: (x,z,-y)
        q=np.round((pos-lo)/sc*4095*4).astype('u2'); 
        nn=qn[order].astype('i1'); a8=np.clip(np.round(ao[v]*255),0,255).astype('u1'); mi=lm[order].astype('u1'); I=np.array(I,'i4'); assert len(order)<65536
        dq=np.diff(q.astype('i4'),axis=0,prepend=0).astype('i2').view('u2'); zz=((dq.astype('i2')<<1)^(dq.astype('i2')>>15)).astype('u2')
        di=np.diff(I,prepend=0); zi=((di<<1)^(di>>31)).astype('u4'); assert zi.max()<131072
        dn=np.diff(nn.astype('i2'),axis=0,prepend=0).astype('u1'); da=np.diff(a8.astype('i2'),prepend=0).astype('u1')
        def put(b): 
            blob.extend(b)
        st=len(blob)
        for ax in range(3): put((zz[:,ax]&255).astype('u1').tobytes()); put((zz[:,ax]>>8).astype('u1').tobytes())
        for ax in range(3): put(dn[:,ax].tobytes())
        put(da.tobytes()); put(mi.tobytes())
        put((zi&255).astype('u1').tobytes()); put(((zi>>8)&255).astype('u1').tobytes()); put((zi>>16).astype('u1').tobytes())
        if tex.any(): put(np.round(lu[order]*65535).astype('u2').tobytes())
        tot+=len(I)//3; mw=root.matrix_world.inverted()@po.matrix_world; loc,rot,_=mw.decompose()
        J['parts'].append({'n':pn,'v':len(order),'i':len(I),'g':[[k,groups[k]] for k in sorted(groups)],'uv':int(tex.any()),'lo':[round(float(x),5) for x in lo],'sc':[round(float(x),5) for x in sc],'t':[round(x,4) for x in loc],'q':[round(x,4) for x in (rot.x,rot.y,rot.z,rot.w)],'off':st})
        me['x']=0
    for b in built: bpy.data.objects.remove(b[2])
    bpy.data.objects.remove(go)
    hdr=json.dumps(J,separators=(',',':')).encode(); raw=struct.pack('<I',len(hdr))+hdr+bytes(blob); gz=gzip.compress(raw,9)
    open(f'out/{n}.bin','wb').write(gz); print(n,'raw',len(raw),'gz',len(gz),flush=True)
