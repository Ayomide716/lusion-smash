from lib import *
R=random.Random(4)
def stall():
    g=grp('stall'); W,D=1.5,.92
    rbox('st_base',W+.06,D+.06,.05,.018,'oakdark',g,(0,0,.025))
    for i in range(11):
        w=W/11; rbox('st_plank',w-.006,.035,.5,.007,'cream',g,(-W/2+w*(i+.5),-D/2+.02,.3),seg=2)
    for s in (-1,1):
        for i in range(6): w=(D-.06)/6; rbox('st_side',.035,w-.006,.5,.007,'cream',g,(s*(W/2-.02),-D/2+.06+w*(i+.5),.3),seg=2)
    rbox('st_top',W+.16,D+.14,.05,.02,'oak',g,(0,-.02,.575))
    rbox('st_kick',W-.06,.03,.05,.01,'green',g,(0,-D/2-.004,.085))
    for x in (-1,1):
        for y,h in ((-1,1.36),(1,1.62)): tube('st_post',[(x*(W/2-.03),y*(D/2-.03),.6),(x*(W/2-.03),y*(D/2-.03),h)],.022,'oak',g,seg=14)
    rbox('st_shelf',W-.1,.2,.03,.01,'oak',g,(0,D/2-.13,1.05))
    # awning
    aw=grp('stall_awning',g); N=9; sub=6; X=W/2+.13; y0,z0,y1,z1=D/2+.06,1.68,-D/2-.27,1.34
    def f(u,v):
        s=math.sin(u*N*pi)**2
        return (-X+2*X*u, y0+(y1-y0)*v, z0+(z1-z0)*v+.045*math.sin(v*pi)*-1+.012*s*v)
    st=lambda i,j:(i//sub)%2
    grid('aw_top',f,N*sub,12,['green','cream'],aw,thick=.012,uv=False,mi=st,sharp=60)
    def val(u,v):
        t=(u*N)%1; 
        if u>=1: t=0
        drop=.075+.075*math.sqrt(max(0,1-(2*t-1)**2)); return (-X+2*X*u, y1-.004-.012*v, z1+.004-drop*v)
    grid('aw_val',val,N*sub*2,3,['green','cream'],aw,thick=.01,uv=False,mi=lambda i,j:(i//(sub*2))%2,sharp=60)
    for s in (-1,1):
        def side(u,v,s=s): p=f(0 if s<0 else 1,u); return (p[0],p[1],p[2]-.12*v*(1-.3*math.sin(u*pi*6)**2))
        grid('aw_side',side,24,2,'green',aw,thick=.01,uv=False)
    tube('aw_bar',[(-X,y1+.01,z1-.015),(X,y1+.01,z1-.015)],.013,'brass',aw)
    # crates
    def crate(x,y,rz,col,rr,n,w=.4,d=.32,h=.13,z=.6):
        c=grp('crate',g,(x,y,z)); c.rotation_euler=(math.radians(8),0,rz)
        rbox('cr_b',w,d,.015,.004,'oakdark',c,(0,0,.01),seg=2)
        for s in (-1,1):
            for k in range(2):
                rbox('cr_l',w,.014,.05,.005,'oak',c,(0,s*d/2,.04+k*.062),seg=2); rbox('cr_s',.014,d,.05,.005,'oak',c,(s*w/2,0,.04+k*.062),seg=2)
        k=0; nx=int(w/(rr*1.95)); ny=int(d/(rr*1.95))
        for L in range(2):
            for i in range(nx-L):
                for j in range(ny-L):
                    px=(i-(nx-L-1)/2)*rr*1.98+R.uniform(-1,1)*rr*.12; py=(j-(ny-L-1)/2)*rr*1.98+R.uniform(-1,1)*rr*.12
                    ball('fruit',rr*R.uniform(.92,1.05),col,c,(px,py,.055+rr*.8+L*rr*1.35),sub=2,scale=(1,1,.92))
    crate(-.48,-.16,.06,'orange',.056,0); crate(0,-.14,-.03,'tomato',.05,0); crate(.48,-.17,.05,'lime',.047,0)
    # jars on shelf
    for i,(x,c) in enumerate(((-.5,'pink'),(-.33,'amber'),(-.16,'cream'),(.12,'pink'),(.28,'cream'))):
        lathe('jar',[(0,0),(.05,0),(.058,.012),(.058,.11),(.045,.13),(.045,.14)],c,g,(x,D/2-.13,1.065),seg=24); lathe('lid',[(0,.028),(.044,.028),(.05,.022),(.05,0),(0,0)],'brass',g,(x,D/2-.13,1.2),seg=24)
    # bulbs
    b=grp('stall_bulbs',g); pts=[]
    for i in range(41): u=i/40; x=-X+.06+(2*X-.12)*u; pts.append((x,y1+.05,z1-.07-.05*abs(math.sin(u*4*pi))))
    tube('wire',pts,.004,'ink',b,seg=5)
    for i in range(8): p=pts[int((i+.5)*5)]; lathe('cap',[(0,.02),(.011,.02),(.011,0),(0,0)],'brass',b,(p[0],p[1],p[2]-.022),seg=10); ball('bulb',.021,'bulb',b,(p[0],p[1],p[2]-.038),sub=2,scale=(1,1,1.2))
    # hanging tag with pink
    s=grp('stall_sign',g,(W/2+.02,-D/2-.12,1.18))
    return g
def ember():
    g=grp('ember')
    out=[(0,0),(.26,0),(.285,.012),(.3,.05),(.42,.13),(.53,.25),(.585,.38),(.585,.47),(.56,.54),(.545,.553),(.525,.548),(.515,.53),(.53,.46),(.525,.38),(.47,.27),(.36,.2),(0,.17)]
    # refine profile
    P=[]; 
    for (a,b) in zip(out[:-1],out[1:]):
        n=max(1,int(math.dist(a,b)/.03)); P+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n)]
    P.append(out[-1]); P=[(r*(1+.006*math.sin(z*95)) if r>.3 else r,z) for r,z in P]
    lathe('bowl',P,'clay',g,seg=80,wob=.035,sharp=60)
    grid('ashbed',lambda u,v:((.5*v)*math.cos(u*2*pi),(.5*v)*math.sin(u*2*pi),.33+.05*noise.noise(Vector((v*3*math.cos(u*2*pi),v*3*math.sin(u*2*pi),2)))+.03*(1-v)),48,10,'ash',g,uv=False,flip=True,sharp=60)
    c=grp('ember_coals',g)
    for i,(x,y,z,r) in enumerate(((-.2,-.12,.41,.16),(.12,-.2,.4,.15),(.25,.08,.41,.15),(-.06,.2,.41,.165),(-.29,.13,.39,.12),(.02,-.01,.52,.15),(.17,.25,.4,.11),(-.04,-.34,.39,.09),(-.13,.05,.6,.09))):
        ball('coal',r,'coal',c,(x,y,z),sub=3,scale=(1,.86+.2*R.random(),.72),rough=.34,seed=i+1,sharp=40)
    # clay lid leaning + matches
    l=grp('ember_side',g,(.78,-.32,0))
    lathe('cup',[(0,0),(.1,0),(.115,.01),(.125,.2),(.118,.21),(.108,.2),(.1,.03),(0,.03)],'ivory',l,seg=36,wob=.02,sharp=50)
    for i in range(7):
        a=R.random()*6.28; t=.05*R.random()+.02; x,y=t*math.cos(a),t*math.sin(a); h=.3+.05*R.random(); q=1.9
        tube('match',[(x,y,.03),(x*q,y*q,h)],.007,'oak',l,seg=6); ball('mh',.012,'pink',l,(x*q,y*q,h),sub=2,scale=(1,1,1.5))
    return g
def cakestand(g,z=.3,r=.72):
    lathe('stand',[(0,0),(.3,0),(.315,.008),(.31,.025),(.2,.05),(.09,.09),(.065,.14),(.075,.18),(.12,.23),(.3,z-.045),(r-.03,z-.035),(r,z-.02),(r+.005,z),(r-.005,z+.018),(r-.03,z+.018),(r-.05,z),(0,z)],'porcelain',g,seg=80,sharp=50)
    n=64
    for i in range(n): a=2*pi*i/n; 
def wedge(g,a0,a1,r,h,z,name,nr=1,loc=(0,0,0),rot=(0,0,0)):
    c=grp(name,g,(loc[0],loc[1],loc[2]+z)); c.rotation_euler=rot
    # icing shell: side with fine comb ridges
    prof=[(r+.0035*math.sin(k*pi*.5)*1.0,k*h*.94/44) for k in range(45)]; prof=[(q,zz) for q,zz in prof]+arc(.045,h-.045,0,pi/2,6,r-.045)+[(r*.6,h),(r*.3,h+.002),(0,h+.002)]
    seg=max(10,int((a1-a0)/(2*pi)*96)); lathe('icing',prof,'cream',c,seg=seg,a0=a0,a1=a1,sharp=70)
    if a1-a0<6.2:
        # cut faces: layers
        L=[('sponge',.0,.27),('jam',.27,.30),('cream',.30,.345),('sponge',.345,.61),('jam',.61,.64),('cream',.64,.685),('sponge',.685,.94),('cream',.94,1.0)]
        for a,s in ((a0,1),(a1,-1)):
            for mname,z0,z1 in L:
                nn=18 if mname=='sponge' else 18; mm=5 if mname=='sponge' else 2
                def f(u,v,a=a,z0=z0,z1=z1,mname=mname,s=s):
                    x=u*(r-.028); zz=(z0+(z1-z0)*v)*h; e=0
                    if 0<v<1 and mname=='sponge': e=.009*noise.noise(Vector((x*26,zz*26,a)))-.004
                    if mname!='sponge': e=.007*math.sin(v*pi)
                    e*=-s; return (x*math.cos(a)-e*math.sin(a),x*math.sin(a)+e*math.cos(a),zz)
                grid('cut',f,nn,mm,mname,c,uv=False,sharp=80,flip=s<0)
            def e2(u,v,a=a): x=r-.03+.032*u; return (x*math.cos(a),x*math.sin(a),v*h*.96)
            grid('cut2',e2,1,6,'cream',c,uv=False,flip=s<0)
    return c
def rosette(p,loc,s=1,cherry=True):
    prof=[(.001,0),(.06,0),(.07,.012),(.066,.03),(.05,.045),(.052,.055),(.04,.075),(.026,.088),(.022,.095),(.008,.115),(0,.12)]
    prof=[(a*s,b*s) for a,b in prof]; lathe('ros',prof,'cream',p,loc,seg=30,star=.13,starn=6,twist=.42,sharp=70)
    if cherry:
        ball('cherry',.05*s,'cherry',p,(loc[0],loc[1],loc[2]+.115*s),sub=2,scale=(1,1,.94)); a=R.random()*6.28
        tube('cst',[(loc[0]+.02*math.cos(a)*t**2*2,loc[1]+.02*math.sin(a)*t**2*2,loc[2]+(.155+.1*t)*s) for t in (0,.25,.5,.75,1)],.0045,'stem',p,seg=6)
def cake():
    g=grp('cake'); z=.3; cakestand(g,z); r,h=.5,.46; gap=math.radians(46); a0=-pi/2+gap/2+.35; a1=a0+2*pi-gap
    c=wedge(g,a0,a1,r,h,z,'cake_body')
    n=9; ga=(2*pi-gap)/n
    for i in range(n): a=a0+ga*(i+.5); rosette(c,((r-.1)*math.cos(a),(r-.1)*math.sin(a),h),1)
    m=46
    for i in range(m):
        a=a0+(2*pi-gap)*(i+.5)/m; ball('pearl',.024,'cream',c,((r+.012)*math.cos(a),(r+.012)*math.sin(a),.018),sub=1)
    # slice on a plate
    p=grp('cake_slice',g,(.98,-.5,0)); lathe('plate',[(0,.012),(.16,.012),(.26,.03),(.27,.034),(.262,.022),(.17,0),(0,0)],'porcelain',p,seg=56,sharp=60)
    s=wedge(p,-gap/2,gap/2,r,h,.014,'slice',loc=(-.27,0,0)); rosette(s,(r-.1,0,h),1)
    p.rotation_euler=(0,0,-.75)
    fk=grp('fork',p,(.0,.2,.03)); fk.rotation_euler=(0,0,.2)
    tube('fk',[(-.2,0,.012),(.05,0,.012),(.12,0,.012)],lambda t:.009-.003*t,'brass',fk,seg=8,flat=.5)
    for k in (-1,0,1): tube('fkt',[(.11,0,.012),(.14,k*.012,.012),(.21,k*.013,.016)],.0035,'brass',fk,seg=6)
    # dome
    d=grp('cake_dome',g,(0,0,z+.018)); R0=.625
    prof=[(R0+.012,0),(R0+.012,.012),(R0,.018),(R0,.45)]+[(R0*math.cos(t*pi/2)**.75 if t<1 else 0,.45+.36*math.sin(t*pi/2)) for t in [i/16 for i in range(1,17)]]
    lathe('dome',prof,'glass',d,seg=72,sharp=70)
    lathe('knob',[(0,0),(.05,0),(.052,.008),(.022,.02),(.02,.04),(.045,.065),(.052,.09),(.042,.115),(0,.128)],'brass',d,(0,0,.806),seg=32,sharp=60)
    return g
def journal():
    # an open book on a lectern, so it faces whoever walks in
    g=grp('journal'); w,d=.78,1.06; T=math.radians(40); fz=.42; g2=grp('jr_in',g,(0,0,fz+d*math.sin(T)/2+.03)); g2.rotation_euler=(T,0,0)
    lw,ld=2*w+.02,d+.02; dy,dz=ld*math.cos(T)/2,ld*math.sin(T); cz=fz
    rbox('lt_top',lw+.1,ld+.06,.045,.012,'oak',g2,(0,0,-.024)); rbox('lt_lip',lw+.1,.045,.07,.012,'oak',g2,(0,-ld/2-.03,.012))
    for s in (-1,1): obj('lt_side',[(s*.56-.03*k,y,z) for k in (-1,1) for y,z in ((-dy*.7,0),(dy*.8,0),(dy*.8,cz+dz*.9-.02),(-dy*.7,cz+dz*.15-.02))],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],'oakdark',g,sharp=30)
    rbox('lt_back',1.1,.03,.5,.008,'oakdark',g,(0,dy*.6,.4))
    rbox('jr_cov',2*w+.1,d+.07,.022,.009,'navy',g2,(0,0,.012),seg=3)
    H=.085
    def top(u): return .024+H*(1-(1-min(1,u*4.2))**3)*(1-.42*u)*(1-.0*u)
    for s in (-1,1):
        def f(u,v,s=s): return (s*(u*w+.004), (v-.5)*d, top(u))
        if s==1: grid('jr_pageR',f,28,6,'page',g2)
        else: grid('jr_pageL',lambda u,v,f=f: f(1-u,v),28,6,'page',g2)
        for y in (-1,1): grid('jr_edge',lambda u,v,y=y,s=s:(s*(u*w+.004),y*d/2,.022+(top(u)-.022)*v),28,3,'pageside',g2,uv=False,flip=(-s!=y))
        grid('jr_fore',lambda u,v,s=s:(s*(w+.004),(u-.5)*d,.022+(top(1)-.022)*v),6,3,'pageside',g2,uv=False,flip=s<0)
    # turning leaf (pivot at the spine)
    t=grp('journal_leaf',g2,(0,0,.03))
    grid('leaf',lambda u,v:(u*w*.985,(v-.5)*d*.99,.075*(1-(1-min(1,u*4))**3)*(1-.35*u)+.012),24,6,'page',t)
    # ribbon
    grid('jr_rib',lambda u,v:(.03+.03*u+.05*math.sin(v*5)*v, d/2-.1-v*(d+.16), .118*(1 if v<.86 else max(0,1-(v-.86)*6.5))+.004),2,40,'satin',g2,thick=.003,uv=False)
    # pen
    p=grp('pen',g2,(.42,-.2,.108)); p.rotation_euler=(0,math.radians(1.2),1.02)
    prof=[(0,-.34),(.004,-.34),(.012,-.27),(.02,-.24),(.026,-.235),(.028,-.12),(.0285,.02)]; 
    lathe('pen1',prof,['ink'],p,(0,0,0),rot=(0,pi/2,0),seg=20); lathe('nib',[(0,-.36),(.003,-.355),(.012,-.27),(.0205,-.238),(0,-.236)],'brass',p,rot=(0,pi/2,0),seg=16)
    lathe('pen2',[(0.0285,.02),(.031,.02),(.031,.035),(.0285,.035)],'brass',p,rot=(0,pi/2,0),seg=20); lathe('pen3',[(.0285,.035),(.03,.2),(.024,.36),(.012,.385),(0,.388)],'ink',p,rot=(0,pi/2,0),seg=20)
    # brass gear, for an engineering journal
    q=grp('journal_gear',g,(-.86,-.62,0)); T=16; V=[];F=[]
    ring=[]
    for i in range(T*4): a=2*pi*(i-.5)/(T*4); rr=.2 if (i%4) in (0,1) else .165; ring.append((rr*math.cos(a),rr*math.sin(a)))
    bm=bmesh.new(); inner=[(.05*math.cos(2*pi*(i-.5)/(T*4)),.05*math.sin(2*pi*(i-.5)/(T*4))) for i in range(T*4)]; n=T*4
    top=[bm.verts.new((*p,.055)) for p in ring]; it=[bm.verts.new((*p,.055)) for p in inner]; bo=[bm.verts.new((*p,0)) for p in ring]; ib=[bm.verts.new((*p,0)) for p in inner]
    for i in range(n):
        j=(i+1)%n; bm.faces.new((top[i],top[j],it[j],it[i])); bm.faces.new((bo[i],bo[j],top[j],top[i])); bm.faces.new((it[i],it[j],ib[j],ib[i])); bm.faces.new((bo[j],bo[i],ib[i],ib[j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.bevel(bm,geom=[e for e in bm.edges if e.calc_face_angle(0)>.6],offset=.005,segments=2,affect='EDGES'); me=bpy.data.meshes.new('gear'); bm.to_mesh(me); bm.free(); fin('gear',me,'brass',q,(0,0,0),(0,0,.2),35)
    return g
def bow(p,loc,s=1):
    b=grp('bow',p,loc)
    for sx in (-1,1):
        def f(u,v,sx=sx):
            t=u*2*pi; x=.15*(1-math.cos(t))*1.05; zz=.085*math.sin(t)*(1-.25*math.cos(t)); wv=(.035+.045*math.sin(t/2)**2)
            y=(v-.5)*2*wv; return (sx*x*s,(y+.01*math.sin(t*2))*s,(.03+zz*.9+.06*(1-math.cos(t))/2+.012*math.cos(y*60)*math.sin(t/2))*s)
        grid('loop',f,40,8,'satin',b,thick=.006,uv=False,sharp=80)
        def tl(u,v,sx=sx): a=.45+.0*u; L=.36*u; y=(v-.5)*.075; return (sx*(L*math.cos(a)+y*-math.sin(a)*1)*s,(-(L*math.sin(a)) + y*math.cos(a) -.0)*s,(.012+.02*math.sin(u*7)**2*(1-u)+.004 )*s)
        grid('tail',tl,24,4,'satin',b,thick=.005,uv=False,sharp=80)
    rbox('knot',.07*s,.075*s,.06*s,.022*s,'satin',b,(0,0,.04*s),seg=4)
    return b
def party():
    g=grp('party'); w,h=.74,.56
    b=grp('gift',g,(-.16,.06,0)); b.rotation_euler=(0,0,.32)
    rbox('gbox',w,w,h,.016,'blush',b,(0,0,h/2),sub=4); 
    for a in (0,pi/2):
        for s in (-1,1):
            o=rbox('rv',.1,.008,h,.003,'satin',b,((s*(w/2+.002)*math.sin(a)),(s*(w/2+.002)*math.cos(a)),h/2),rot=(0,0,a),seg=1)
    def ts(u,v):
        x,y=(u-.5)*(w-.05),(v-.5)*(w-.05); e=min(1,8*min(u,1-u,v,1-v)); q=abs(noise.noise(Vector((x*5,y*5,1))))+.6*abs(noise.noise(Vector((x*11,y*11,4))))
        return (x,y,h+.004+e*(.012+.105*q))
    grid('tissue',ts,34,34,'cream',b,uv=False,sharp=24)
    l=grp('gift_lid',b,(0,0,h)); W=w+.05
    rbox('glid',W,W,.13,.016,'cream',l,(0,0,.035),sub=3)
    for a in (0,pi/2): rbox('rl',.1,W+.012,.14,.006,'satin',l,(0,0,.036),rot=(0,0,a),seg=2)
    bow(l,(0,0,.1),1.05)
    # hat
    hh=grp('hat',g,(.62,-.2,0)); hh.rotation_euler=(0,0,0); n=60
    def hf(u,v):
        a=u*2*pi+v*1.3; r=.215*(1-v)+.004; return (r*math.cos(a),r*math.sin(a),.52*v+.012)
    grid('hat',hf,60,16,['cream','pink'],hh,uv=False,sharp=80,mi=lambda i,j:(i//5)%2)
    for i in range(22): a=2*pi*i/22; ball('frill',.026,'blush',hh,(.218*math.cos(a),.218*math.sin(a),.02),sub=2,scale=(1,1,.9))
    for i in range(26): v=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()*.035; ball('pom',.026,'amber',hh,(v.x,v.y,.55+v.z),sub=1)
    # curls and confetti
    def curl(x,y,a,m,n=2.6,L=.55):
        def f(u,v): t=u*n*2*pi; r=.045; c,s=math.cos(a),math.sin(a); px=u*L; py=r*math.cos(t); pz=.05+r*math.sin(t); py+=0; px+=(v-.5)*.035; return (x+px*c-py*s,y+px*s+py*c,pz)
        grid('curl',f,90,2,m,g,thick=.003,uv=False,sharp=80)
    curl(.12,-.62,.15,'amber'); curl(-.86,-.45,-.5,'pink',2.2,.45)
    cf=grp('party_confetti',g)
    for i in range(34):
        a=R.random()*6.28; r=.55+R.random()*.62; x,y=r*math.cos(a)*1.15,r*math.sin(a)*.8-.05
        if (x+.16)**2+(y-.06)**2<.3 or (x-.62)**2+(y+.2)**2<.08: continue
        o=lathe('cf',[(0,.003),(.02,.003),(.02,0),(0,0)],R.choice(['pink','amber','green','cream','blush','navy']),cf,(x,y,.004),(R.uniform(-.25,.25),R.uniform(-.2,.2),0),seg=10)
    return g
def leafmesh(p,name,L,W,loc,az,el,droop=.5):
    def f(u,v):
        w=W*math.sin(pi*u**.75)**.9*(1-.15*u); y=(v-.5)*2*w; x=L*u; z=-droop*L*u*u+ .22*abs(y)+ .012*math.sin(u*22)*abs(v-.5)*2*W*4
        q=Vector((x,y,z)); q.rotate(Matrix.Rotation(-el,3,'Y')); q.rotate(Matrix.Rotation(az,3,'Z')); return q
    e=grp(name,p,loc); grid('lf',f,18,8,'leaf',e,thick=.004,uv=False,sharp=80); return e
def plant():
    g=grp('plant'); P=[(0,0),(.27,0),(.285,.012),(.36,.44),(.365,.45),(.415,.455),(.425,.468),(.435,.6),(.425,.615),(.4,.615),(.39,.6),(.375,.5),(0,.5)]
    lathe('pot',P,'navy',g,seg=72,sharp=40); lathe('saucer',[(0,0),(.4,0),(.44,.03),(.445,.05),(.43,.052),(.4,.02),(0,.02)],'navy',g,(0,0,-.0),seg=64); 
    lathe('band',[(.436,0),(.439,.004),(.441,.03),(.438,.034),(.436,.034)],'brass',g,(0,0,.52),seg=72)
    grid('soil',lambda u,v:(.385*v*math.cos(u*2*pi),.385*v*math.sin(u*2*pi),.555+.035*noise.noise(Vector((9*v*math.cos(u*2*pi),9*v*math.sin(u*2*pi),0)))+.03*(1-v)),56,14,'soil',g,uv=False,flip=True,sharp=30)
    s=grp('plant_leaves',g,(0,0,.56)); pts=[(.02*math.sin(t*3),.015*math.sin(t*4),.62*t) for t in [i/16 for i in range(17)]]
    tube('stem',pts,lambda t:.019-.009*t,'stem',s,seg=10)
    for i,(t,az,el,L,W) in enumerate(((.3,.3,.35,.3,.1),(.42,2.5,.4,.33,.11),(.58,4.3,.5,.33,.115),(.72,1.1,.6,.3,.105),(.84,3.3,.75,.27,.09),(.97,5.2,1.0,.23,.075),(1.0,2.0,1.15,.18,.055))):
        k=int(t*16); leafmesh(s,'pl%d'%i,L*1.38,W*1.35,pts[k],az,el)
    c=grp('plant_coins',g)
    for x,y,n in ((.62,-.34,3),(.86,-.24,6),(1.1,-.12,10)):
        for k in range(n):
            r=.095; h=.021; lathe('coin',[(0,h*.82),(r*.78,h*.82),(r*.82,h),(r*.96,h),(r,h*.85),(r,h*.15),(r*.96,0),(0,0)],'brass',c,(x+R.uniform(-.006,.006),y+R.uniform(-.006,.006),k*h*1.02),seg=36,sharp=30)
    return g
def books():
    g=grp('books'); z=0
    def book(w,d,h,m,z,rot,x=0,y=0,rib=None,name='book',bands=True,parent=None):
        b=grp(name,parent or g,(x,y,z)); b.rotation_euler=(0,0,rot); t=.02
        rbox('bk_b',w,d,t,.007,m,b,(0,0,t/2),seg=3); rbox('bk_t',w,d,t,.007,m,b,(0,0,h-t/2),seg=3)
        def sp(u,v): a=-pi/2+pi*u; return ((v-.5)*w,-d/2-.028*math.cos(a)+.004,h/2+(h/2)*math.sin(a))
        grid('bk_s',sp,14,8,m,b,uv=False,thick=.01)
        rbox('bk_p',w-.05,d-.05,h-2*t,.004,'pageside',b,(0,.005,h/2),seg=1)
        if bands:
            for q in (-.36,-.3,.3,.36): 
                def bn(u,v,q=q): a=-pi/2+pi*u; e=1.03; return (q*w+(v-.5)*.014,-d/2-.0365*math.cos(a)*e+.003,h/2+(h/2+.001)*math.sin(a))
                grid('bk_r',bn,14,1,'brass',b,uv=False,flip=True)
        if rib: grid('bk_rib',lambda u,v:(.2+.03*u,d/2-.04+.12*v,h/2-.0+.0-v*v*(h/2-.004)),2,10,rib,b,uv=False,thick=.003)
        return b
    book(1.12,.8,.17,'ink',0,.05); book(1.02,.74,.14,'amber',.17,-.12,.02,0); book(.96,.7,.12,'ivory',.31,.16,-.02,.02,'satin')
    top=book(.8,.58,.1,'pink',.43,-.2,.03,0,name='book_top')
    # megaphone: this client sells books
    m=grp('mega',g,(.92,-.3,.17)); m.rotation_euler=(0,math.radians(-5.2),-.75)
    lathe('horn',[(.045,0),(.05,.04),(.075,.16),(.125,.29),(.185,.385),(.2,.4),(.204,.408),(.196,.408),(.118,.29),(.066,.16),(.036,.02),(0,.02)],'cream',m,rot=(0,pi/2,0),seg=48,sharp=60)
    lathe('hr',[(.2,.395),(.208,.4),(.208,.412),(.198,.413)],'pink',m,rot=(0,pi/2,0),seg=48); lathe('back',[(0,-.1),(.05,-.1),(.056,-.09),(.056,0),(.045,.01)],'pink',m,rot=(0,pi/2,0),seg=32)
    tube('hd',[(-.02,0,-.05),(-.03,0,-.12),(-.035,0,-.17)],.022,'brass',m,seg=12)
    return g
