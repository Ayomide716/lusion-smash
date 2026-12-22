from lib import *
PAL.update(enamel=('#b5341f',.3,0),shadein=('#fff0d8',.5,0),lead=('#2a2a2e',.5,0),bake=('#1a1414',.35,0),rubber=('#e8d9c6',.8,0))
R=random.Random(9)
def fine(P,d=.03):
    o=[]
    for a,b in zip(P[:-1],P[1:]):
        n=max(1,int(math.dist(a,b)/d)); o+=[tuple(a[i]+(b[i]-a[i])*k/n for i in range(len(a))) for k in range(n)]
    return o+[P[-1]]
def lamp():
    g=grp('lamp'); bx,by=-.86,.34
    lathe('lbase',fine([(0,0),(.3,0),(.312,.006),(.315,.02),(.312,.05),(.3,.062),(.27,.068),(.05,.074),(.045,.09),(.03,.11),(.024,.125)],.02),'enamel',g,(bx,by,0),seg=72,sharp=45)
    lathe('lring',[(.024,.12),(.032,.122),(.034,.14),(.032,.158),(.024,.16)],'brass',g,(bx,by,0),seg=28)
    r=.52; top=1.62; pts=[(bx,by,.1+(top-r-.1)*i/6) for i in range(7)]+[(bx+r-r*math.cos(a),by-.34*(1-math.cos(a))*.62,top-r+r*math.sin(a)) for a in [pi*.86*i/28 for i in range(1,29)]]
    tube('larm',pts,.019,'brass',g,seg=14)
    end=Vector(pts[-1]); d=(Vector(pts[-1])-Vector(pts[-2])).normalized()
    h=grp('lamp_head',g,tuple(end)); h.rotation_euler=(math.radians(-24),math.radians(-9),0)
    lathe('lcap',[(0,.03),(.03,.03),(.04,.02),(.05,-.05),(.075,-.075),(.075,-.09)],'brass',h,seg=36)
    n=22; Ro=.45; H=.36
    out=[(.07+(Ro-.07)*math.sin(t*pi/2)**1.0,-.085-H*(1-math.cos(t*pi/2))) for t in [i/n for i in range(n+1)]]
    lathe('lshade',out+[(Ro+.004,-.085-H-.006),(Ro+.002,-.085-H-.012),(Ro-.006,-.085-H-.012)],'enamel',h,seg=88,sharp=60)
    lathe('linner',[(Ro-.006,-.085-H-.012)]+[(a-.012,b-.012) for a,b in out[::-1]]+[(0,-.099)],'shadein',h,seg=88,sharp=60)
    ball('lbulb',.085,'bulb',h,(0,0,-.3),sub=3)
    c=grp('lamp_cord',h,(.2,-.06,-.3)); tube('lc',[(0,0,0),(0,0,-.2),(0,0,-.44)],.0045,'brass',c,seg=6); ball('lb',.027,'pink',c,(0,0,-.465),sub=3,scale=(1,1,1.25))
    # the sketch under the light
    s=grp('sheet',g,(.02,-.16,0)); s.rotation_euler=(0,0,.16); w,d=.82,1.1
    def f(u,v): x,y=(u-.5)*w,(v-.5)*d; return (x,y,.007+.05*max(0,(u-.72)/.28)**2*max(0,(v-.6)/.4)**2+.004*math.sin(u*3+v*4))
    grid('sk',f,20,24,'page',s)
    s2=grp('sheet2',g,(-.1,-.1,0)); s2.rotation_euler=(0,0,-.12); grid('sk2',lambda u,v:((u-.5)*w,(v-.5)*d,.002),2,2,'paper',s2,uv=False)
    s3=grp('sheet3',g,(.1,-.05,0)); s3.rotation_euler=(0,0,.42); grid('sk3',lambda u,v:((u-.5)*w,(v-.5)*d,.0035),2,2,'paper',s3,uv=False)
    p=grp('pencil',g,(.42,-.36,.032)); p.rotation_euler=(0,math.radians(-.6),2.2)
    def cyl(nm,pr,m,seg,rot=0): return lathe(nm,pr,m,p,rot=(0,pi/2,0),seg=seg,sharp=35)
    cyl('pc1',fine([(.026,-.26),(.026,.34)],.1),'pink',6); cyl('pc2',[(0,-.4),(.007,-.375)],'lead',10); cyl('pc3',[(.007,-.375),(.0255,-.262),(.0255,-.26)],'oak',16)
    cyl('pc4',[(.0245,.34),(.027,.342),(.027,.36),(.0245,.364),(.027,.368),(.027,.4),(.0245,.402)],'brass',20); cyl('pc5',[(.024,.4),(.024,.45),(.018,.462),(0,.464)],'rubber',20)
    e=rbox('eras',.17,.1,.065,.018,'rubber',g,(-.5,-.62,.034),rot=(0,0,.5),seg=4)
    return g
def flat(name,outer,holes,m,parent,ext,bev,loc=(0,0,0)):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=ext; c.bevel_depth=bev; c.bevel_resolution=2
    for ring in [outer]+holes:
        s=c.splines.new('POLY'); s.points.add(len(ring)-1)
        for p,q in zip(s.points,ring): p.co=(*q,0,1)
        s.use_cyclic_u=True
    o=bpy.data.objects.new(name,c); bpy.context.scene.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    return fin(name,me,m,parent,loc,(0,0,0),40)
circ=lambda cx,cy,r,n:[(cx+r*math.cos(2*pi*i/n),cy+r*math.sin(2*pi*i/n)) for i in range(n)]
def phone():
    g=grp('phone')
    # body: rounded sections, leaning back towards the cradle
    S=[(0,.5,.44,0,3.4),(.012,.525,.462,0,3.4),(.05,.53,.466,0,3.4),(.1,.515,.45,.004,3.3),(.22,.46,.38,.045,3.1),(.34,.405,.3,.095,2.9),(.44,.375,.235,.135,2.8),(.5,.365,.205,.15,2.8),(.525,.35,.19,.152,2.8),(.535,.3,.15,.152,2.8)]
    T=[]; n=28
    for i in range(n+1):
        t=i/n*(len(S)-1); k=min(int(t),len(S)-2); f=t-k; a,b=S[max(k-1,0)],S[min(k+2,len(S)-1)]; p,q=S[k],S[k+1]
        T.append(tuple(.5*((2*p[j])+(-a[j]+q[j])*f+(2*a[j]-5*p[j]+4*q[j]-b[j])*f*f+(-a[j]+3*p[j]-3*q[j]+b[j])*f**3) for j in range(5)))
    def f(u,v):
        z,a,b,cy,e=T[min(n,round(v*n))]; t=u*2*pi; c,s=math.cos(t),math.sin(t); return (a*abs(c)**(2/e)*(1 if c>=0 else -1),cy+b*abs(s)**(2/e)*(1 if s>=0 else -1),z)
    grid('pbody',f,88,n,'enamel',g,uv=False,sharp=60)
    grid('ptop',lambda u,v:((1-v)*f(u,1)[0],.152+(1-v)*(f(u,1)[1]-.152),.535+.004*v),88,2,'enamel',g,uv=False,sharp=60)
    # dial on the sloping face
    d=grp('phone_dialbase',g,(0,-.322,.287)); d.rotation_euler=(math.radians(46),0,0)
    lathe('pdp',[(0,.012),(.225,.012),(.24,.01),(.25,0),(.255,-.03)],'brass',d,seg=72,sharp=40); lathe('pdq',[(0,.0145),(.215,.0145)],'ivory',d,seg=48)
    w=grp('phone_dial',d,(0,0,.026)); hs=[circ(.158*math.cos(a),.158*math.sin(a),.033,22) for a in [math.radians(60+i*30) for i in range(10)]]
    flat('pwheel',circ(0,0,.212,72),hs,'bake',w,.004,.0035)
    lathe('pcen',[(.075,.007),(.078,.012),(.07,.018),(0,.02)],'brass',w,seg=40)
    for i in range(10): a=math.radians(60+i*30); lathe('pdot',[(0,.002),(.008,.002)],'bake',d,(.158*math.cos(a),.158*math.sin(a),.0145),seg=8)
    # cradle
    for s in (-1,1):
        tube('pcr',[(s*.2,.15,.52),(s*.2,.15,.575),(s*.21,.07,.6),(s*.22,.045,.65)],.02,'brass',g,seg=10); tube('pcr',[(s*.2,.15,.52),(s*.2,.15,.575),(s*.21,.23,.6),(s*.22,.255,.65)],.02,'brass',g,seg=10)
    h=grp('phone_handset',g,(0,.15,.655)); N=30
    P=[(x,0,.115*math.cos(x/.62*pi/2)**.8 if abs(x)<.62 else 0) for x in [-.47+.94*i/N for i in range(N+1)]]
    tube('hs',P,lambda t:.052+.018*abs(2*t-1)**2,'bake',h,seg=18,flat=.86)
    for s in (-1,1):
        c=grp('cup',h,(s*.47,0,.045)); c.rotation_euler=(0,s*math.radians(-16),0)
        lathe('hc',fine([(0,.06),(.05,.058),(.085,.045),(.1,.02),(.128,-.05),(.134,-.066),(.134,-.09),(.126,-.098),(.1,-.098),(.09,-.09),(0,-.088)],.02),'bake',c,seg=48,sharp=50)
        lathe('hr',[(.1345,-.07),(.139,-.072),(.139,-.08),(.1345,-.082)],'brass',c,seg=48)
    # coiled cord on the table
    M=760; K=[(-.40,.16,.10),(-.56,.2,.045),(-.78,.12,.034),(-.92,-.12,.034),(-.86,-.4,.034),(-.6,-.62,.034),(-.24,-.7,.034),(.1,-.66,.034),(.34,-.72,.034)]
    def ctr(t):
        t=max(0,min(.9999,t))*(len(K)-1); k=int(t); f=t-k; a,p,q,b=[Vector(K[max(0,min(len(K)-1,k+e))]) for e in (-1,0,1,2)]
        return .5*(2*p+(q-a)*f+(2*a-5*p+4*q-b)*f*f+(3*p-a-3*q+b)*f**3)
    Q=[]
    for i in range(M):
        t=i/(M-1); c0=ctr(t); tg=(ctr(t+.004)-ctr(t-.004)).normalized(); x=tg.cross(Vector((0,0,1))); y=Vector((0,0,1)); a=i*2*pi/9.0; Q.append(c0+x*.024*math.cos(a)+y*.024*math.sin(a))
    tube('cord',Q,.0068,'bake',g,seg=5)
    # a card with a pen's worth of space, for the message
    k=grp('card',g,(.72,-.42,0)); k.rotation_euler=(0,0,-.3); rbox('cd',.46,.3,.006,.002,'paper',k,(0,0,.004),seg=1); rbox('cd2',.46,.3,.006,.002,'paper',k,(.03,.03,.0),rot=(0,0,.12),seg=1)
    return g
