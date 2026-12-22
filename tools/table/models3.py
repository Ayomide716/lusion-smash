"""The second half of the walk: shelf, steps, radio, chair and cabinet, letter. And the journal's lectern."""
from lib import *
from models2 import flat, circ, fine
import models2
R=random.Random(21)
def word(name,txt,size,m,parent,loc,rot=(0,0,0),ext=.004):
    c=bpy.data.curves.new(name,'FONT'); c.body=txt; c.size=size; c.extrude=ext; c.bevel_depth=.0012; c.align_x='CENTER'; c.align_y='CENTER'; c.resolution_u=3; c.space_character=1.08
    o=bpy.data.objects.new(name,c); bpy.context.scene.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    return fin(name,me,m,parent,loc,rot,30)
def rrect(w,h,r,n=6): 
    P=[]
    for cx,cy,a in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),(-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,1.5*pi)): P+=[(cx+r*math.cos(a+pi/2*k/n),cy+r*math.sin(a+pi/2*k/n)) for k in range(n+1)]
    return P

def shelf():
    """Four things I make, one in each opening: a shop sign, a market basket, an abacus and a phone."""
    g=grp('shelf'); W,D,H,t=1.72,.5,1.62,.045; z0=.1
    for x in (-W/2+t/2,W/2-t/2): rbox('sf',t,D-.006,H-2*t+.002,.004,'oak',g,(x,0,z0+H/2),seg=2)
    rbox('sf',t,D-.02,H-2*t,.006,'oak',g,(0,0,z0+H/2),seg=2)
    for z in (z0+t/2,z0+H/2,z0+H-t/2): rbox('sf',W-(2*t+.001 if z==z0+H/2 else 0),D-(.02 if z==z0+H/2 else 0),t,.008,'oak',g,(0,0,z))
    rbox('sb',W-.03,.016,H-.03,.003,'oakdark',g,(0,D/2-.012,z0+H/2),seg=1)
    for x in (-1,1):
        for y in (-1,1): lathe('ft',[(0,0),(.024,0),(.03,z0+.004)],'brass',g,(x*(W/2-.1),y*(D/2-.08),0),seg=20)
    cx=(W-t)/4+t/4-.0; lo=z0+t; up=z0+H/2+t/2; ih=(H-3*t)/2
    # shop sign, hanging from two short chains
    s=grp('shelf_sign',g,(-cx,-.03,up+ih-.012))
    for x in (-.17,.17):
        for k in range(4):
            a=grp('lk',s,(x,0,-.02-.036*k)); a.rotation_euler=(pi/2,0,(k%2)*pi/2)
            tube('lk',[(.012*math.cos(q)*.8,.022*math.sin(q),0) for q in [2*pi*i/14 for i in range(15)]],.0042,'brass',a,seg=6,cap=False)
    b=grp('board',s,(0,0,-.33)); b.rotation_euler=(pi/2,0,0)
    flat('bd',rrect(.6,.34,.1),[],'cream',b,.014,.006); flat('bd2',rrect(.545,.285,.078),[rrect(.52,.26,.066)],'pink',b,.003,.001,(0,0,.021)); word('open','OPEN',.155,'pink',b,(0,-.004,.021))
    # market basket
    k=grp('shelf_basket',g,(cx,-.02,up)); n=72
    def bk(u,v):
        a=u*2*pi; z=.27*v; r=.185+.055*v; w=.011*math.sin(a*18+pi*math.floor(v*8.99)); return ((r+w)*math.cos(a)*1.18,(r+w)*math.sin(a)*.86,z)
    grid('bw',bk,144,18,'amber',k,uv=False,sharp=70); lathe('bi',[(0,.02),(.18,.02),(.205,.2)],'oakdark',k,seg=36)
    ring=lambda r,z:[(r*1.18*math.cos(q),r*.86*math.sin(q),z) for q in [2*pi*i/60 for i in range(61)]]
    tube('br',ring(.243,.275),.017,'oak',k,seg=8,cap=False); tube('br',ring(.19,.012),.014,'oak',k,seg=8,cap=False)
    tube('bh',[(.283*math.cos(q),0,.27+.27*math.sin(q)) for q in [pi*i/24 for i in range(25)]],.014,'oak',k,seg=8)
    for x,y,z,r,c in ((-.13,-.03,.27,.075,'orange'),(.02,-.09,.275,.07,'tomato'),(.15,-.02,.27,.075,'orange'),(-.03,.07,.29,.078,'lime'),(.1,.09,.28,.07,'tomato'),(-.14,.1,.27,.06,'lime')): ball('bf',r,c,k,(x,y,z),sub=3,scale=(1,1,.92))
    # abacus
    a=grp('shelf_abacus',g,(-cx,-.04,lo)); w,h=.6,.52
    for x in (-1,1): rbox('af',.04,.07,h,.01,'pink',a,(x*w/2,0,h/2+.03))
    for z in (.05,h+.01): rbox('af',w+.04,.07,.04,.01,'pink',a,(0,0,z))
    for x in (-1,1): rbox('af',.07,.2,.026,.01,'pink',a,(x*w/2,0,.016))
    cols=['ivory','navy','amber','green']; mv=grp('shelf_beads',a)
    for r_,(c,left) in enumerate(zip(cols,(4,2,5,3))):
        z=.13+r_*.108; tube('rod',[(-w/2,0,z),(w/2,0,z)],.006,'brass',a,seg=8)
        prof=[(.007,-.021),(.03,-.017),(.047,-.004),(.047,.004),(.03,.017),(.007,.021)]
        for i in range(left): lathe('bead',prof,c,a,(-w/2+.045+i*.044,0,z),rot=(0,pi/2,0),seg=22,sharp=60)
        for i in range(7-left): lathe('bead',prof,c,mv,(w/2-.045-i*.044,0,z),rot=(0,pi/2,0),seg=22,sharp=60)
    # phone with a small app on it
    p=grp('shelf_phone',g,(cx,-.03,lo)); q=grp('ph',p,(0,.05,.028)); q.rotation_euler=(math.radians(76),0,0); w,h=.31,.6
    flat('pb',rrect(w,h,.05),[],'bake',q,.012,.007,(0,h/2,0)); flat('ps',rrect(w-.022,h-.022,.04),[],'shadein',q,.001,.0004,(0,h/2,.0185))
    def tile(x,y,tw,th,c): flat('tl',rrect(tw,th,min(tw,th)*.24),[],c,q,.0012,.0004,(x,y,.0203))
    tile(0,h-.12,w-.07,.13,'pink'); tile(-.06,h-.225,.12,.022,'navy'); tile(-.03,h-.262,.18,.016,'ash')
    for i,c in enumerate(('amber','green','navy','jam')): tile(-.063+(i%2)*.126,.235-(i//2)*.112,.112,.098,c)
    tile(0,.052,.15,.036,'navy')
    rbox('pst',.2,.17,.03,.012,'brass',p,(0,.03,.015)); rbox('psl',.2,.02,.06,.007,'brass',p,(0,-.042,.03))
    return g

def sheet(name,w,h,parent,loc,rot,marks):
    s=grp(name,parent,loc); s.rotation_euler=rot
    grid('sh',lambda u,v:((u-.5)*w,v*h,.012*math.sin(v*pi)*.8+.004*math.sin(u*pi)),12,16,'paper',s,uv=False,thick=.005)
    for pts,r in marks: tube('mk',[(x*w,y*h,.0085+.012*math.sin(y*pi)*.8+.004*math.cos(x*pi)) for x,y in pts],r,'ink',s,seg=5,flat=.35)
    return s
def squig(x0,x1,y,a=.012,n=22,f=2.1): return [(x0+(x1-x0)*i/n,y+a*math.sin(i*f)+a*.4*math.sin(i*.9)) for i in range(n+1)]
def plane(name,parent,loc,rot,op=1.0,s=1.0):
    """A paper plane, nose towards +x. op: how far the wings are folded out."""
    p=grp(name,parent,loc); p.rotation_euler=rot; L,B,K=.62*s,.27*s,.13*s
    for sy in (-1,1):
        a=math.radians(8+70*(1-op)); wy=lambda d:sy*(d*math.cos(a)); wz=lambda d:d*math.sin(a)
        V=[(L/2,0,0),(-L/2,sy*.012,0),(-L/2,wy(B),wz(B)),(L/2-.04*s,sy*.004,.002)]; obj('w',V,[(0,1,2) if sy<0 else (0,2,1)],'paper',p,sharp=False)
        obj('fold',[(L/2-.01*s,sy*.002,.004),(-L/2+.06*s,sy*.014,.0045),(-L/2+.02*s,wy(B*.52),wz(B*.52)+.0045)],[(0,1,2) if sy<0 else (0,2,1)],'ivory',p,sharp=False)
        obj('keel',[(L/2,0,0),(-L/2,sy*.012,0),(-L/2+.03*s,sy*.002,-K)],[(0,2,1) if sy<0 else (0,1,2)],'paper',p,sharp=False)
    for o in p.children: m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; m.offset=0
    return p
def steps():
    """One sheet of paper on four steps: a note, a drawing, a half-folded sheet, a paper plane."""
    g=grp('steps'); w,d=.47,.74; H=(.2,.5,.8,1.1); X=[.72-.48*i for i in range(4)]
    for x,h in zip(X,H): rbox('stp',w,d,h,.014,'enamel',g,(x,0,h/2),seg=3)
    tilt=math.radians(66)
    a=sheet('steps_note',.34,.44,g,(X[0],-.06,H[0]+.006),(tilt,0,0),[(squig(-.36,.3,.84),.005),(squig(-.36,.36,.7),.005),(squig(-.36,.22,.56),.005),(squig(-.36,.34,.42),.005),(squig(-.36,-.02,.28),.005)])
    rc=lambda x0,y0,x1,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1),(x0,y0-.004)]
    b=sheet('steps_plan',.34,.44,g,(X[1],-.06,H[1]+.006),(tilt,0,0),[(rc(-.27,.1,.13,.9),.006),(rc(-.21,.58,.07,.82),.0045),([(-.21,.58),(-.07,.72),(0,.64),(.07,.74)],.0045),([(-.21,.48),(.07,.48)],.0045),([(-.21,.4),(-.02,.4)],.0045),(rc(-.21,.2,.07,.31),.0045),([(.2,.1),(.2,.9)],.0035),([(.17,.9),(.23,.9)],.0035),([(.17,.1),(.23,.1)],.0035),(squig(.27,.42,.52,.01,8),.004)])
    for s in (a,b): rbox('clip',.26,.05,.018,.006,'brass',s,(0,.012,.014),seg=2)
    f=grp('steps_fold',g,(X[2],-.06,H[2]+.002)); f.rotation_euler=(0,0,math.radians(-24)); s=1
    # a sheet with its nose already folded and its two halves standing up like a book
    for sy in (-1,1):
        c,q=math.cos(math.radians(52)),math.sin(math.radians(52)); P=lambda x,k:(x,sy*k*c,k*q+.004)
        o=obj('fs',[P(-.24,0),P(.24,0),P(.02,.2),P(-.24,.2)],[(0,1,2,3) if sy<0 else (0,3,2,1)],'paper',f,sharp=False); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; m.offset=0
        e=lambda x,k:(x,sy*(k*c-.006*q),k*q+.004+.006*c)
        o=obj('ff',[e(.235,.004),e(.03,.192),e(-.0,.02)],[(0,1,2) if sy<0 else (0,2,1)],'ivory',f,sharp=False); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; m.offset=0
    plane('steps_plane',g,(X[3],-.02,H[3]+.14),(math.radians(-14),math.radians(-9),math.radians(158)),1.0,.92)
    return g

def radio():
    g=grp('radio'); h0=.56
    lathe('rt',[(0,h0),(.6,h0),(.61,h0-.01),(.61,h0-.035),(.59,h0-.045),(0,h0-.045)],'oak',g,seg=80)
    for i in range(3): a=pi/2+i*2*pi/3; tube('rl',[(.3*math.cos(a),.3*math.sin(a),h0-.04),(.46*math.cos(a),.46*math.sin(a),0)],lambda t:.026-.009*t,'oak',g,seg=14)
    b=grp('rb',g,(0,0,h0)); W,D,H=1.02,.36,.62; b.rotation_euler=(0,0,.0)
    rbox('body',W,D,H,.085,'enamel',b,(0,0,H/2+.03),seg=7)
    for x in (-1,1): lathe('rf',[(0,0),(.03,0),(.035,.035)],'bake',b,(x*.36,-.02,0),seg=20)
    f=grp('face',b,(0,-D/2-.001,H/2+.03)); f.rotation_euler=(pi/2,0,0)
    flat('fr',rrect(.9,.5,.045),[rrect(.876,.476,.036)],'brass',f,.004,.002); flat('fb',rrect(.876,.476,.036),[],'cream',f,.001,.0004)
    # cloth grille
    def cl(u,v): return (-.41+.4*u,-.2+.4*v,.006+.0032*math.sin(u*pi*44)*math.sin(v*pi*44))
    grid('gr',cl,132,132//1,'amber',f,uv=False,sharp=180) if False else grid('gr',lambda u,v:(-.41+.4*u,-.2+.4*v,.006+.004*abs(math.sin(u*pi*20))),120,2,'amber',f,uv=False,sharp=180)
    flat('gb',rrect(.424,.424,.03),[rrect(.396,.396,.02)],'brass',f,.004,.0015,(-.21,0,.006))
    # the lit dial
    flat('dl',rrect(.36,.15,.02),[],'shadein',f,.001,.0004,(.21,.1,.004)); flat('dr',rrect(.384,.174,.03),[rrect(.36,.15,.02)],'brass',f,.004,.0015,(.21,.1,.004))
    for i in range(17): L=.05 if i%4==0 else .026; rbox('tk',.0035,L,.001,.0003,'bake',f,(.05+.32*i/16,.135-L/2+.02,.0062),seg=1)
    tube('tl',[(.05,.075,.0062),(.37,.075,.0062)],.0018,'bake',f,seg=5)
    n=grp('radio_needle',f,(.21,.1,.0085)); rbox('nd',.007,.142,.003,.001,'pink',n,(0,0,0),seg=1)
    def knob(nm,x,r):
        k=grp(nm,f,(x,-.11,.004)); lathe('kb',[(r+.008,0),(r+.006,.008),(r,.012),(r*.96,.05),(r*.88,.058),(0,.058)],'bake',k,seg=48,sharp=40); rbox('ki',.005,r*.6,.003,.001,'brass',k,(0,r*.5,.0585),seg=1)
        for i in range(30): a=2*pi*i/30; rbox('kr',.004,.004,.036,.001,'bake',k,(r*math.cos(a),r*math.sin(a),.03),seg=1)
    knob('radio_knob',.3,.066); knob('radio_vol',.12,.05)
    tube('hd',[(-.34,0,H+.03),(-.33,0,H+.09),(-.27,0,H+.125),(.27,0,H+.125),(.33,0,H+.09),(.34,0,H+.03)],.014,'brass',b,seg=12)
    tube('an',[(.4,.08,H),(.62,.12,H+.62)],lambda t:.008-.004*t,'brass',b,seg=8); ball('ab',.014,'brass',b,(.62,.12,H+.625),sub=2)
    return g

def chair():
    """One chair, and a small cabinet whose top drawer holds the résumé."""
    g=grp('chair'); c=grp('ch',g,(-.5,.1,0)); c.rotation_euler=(0,0,.5); sh=.58
    def seat(u,v):
        x,y=(u-.5)*.62,(v-.5)*.58; k=(2*(u-.5))**2; q=(2*(v-.5))**2; e=(1-.12*k*q); return (x*e*(1+.1*(.5-v)),y*e,sh+.02*k-.012*(1-k)*(1-q))
    grid('st',seat,24,20,'oak',c,uv=False,thick=.034,sharp=50)
    for x in (-1,1):
        tube('lg',[(x*.24,-.22,sh-.01),(x*.285,-.275,0)],lambda t:.024-.007*t,'oak',c,seg=14)
        tube('lg',[(x*.3,.4,1.28),(x*.265,.3,.95),(x*.24,.235,sh),(x*.27,.3,0)],lambda t:.017+.008*math.sin(pi*min(1,t*1.1)),'oak',c,seg=14)
    for z,b in ((1.2,.1),(1.0,.085)):
        def bk(u,v,z=z,b=b): a=(u-.5)*1.5; return (.44*math.sin(a),.335+.13*math.cos(a)-.07+(z-1.1)*.25,z+(v-.5)*b*(1-.25*(2*(u-.5))**4))
        grid('bk',bk,28,4,'oak',c,uv=False,thick=.024,sharp=60)
    for y in (-.25,.27): tube('rl',[(-.265,y,.24),(.265,y,.24)],.011,'oak',c,seg=10)
    tube('rl',[(0,-.25,.24),(0,.27,.24)],.011,'oak',c,seg=10)
    q=rbox('cu',.5,.46,.075,.034,'pink',c,(0,-.01,sh+.05),seg=5,sub=2)
    k=grp('cab',g,(.47,.02,0)); W,D,H=.7,.66,1.08; t=.03
    for x in (-1,1): rbox('cs',t,D,H-.07,.008,'enamel',k,(x*(W/2-t/2),0,H/2+.035))
    rbox('cb',W-.02,t,H-.08,.004,'enamel',k,(0,D/2-t/2,H/2+.035),seg=1)
    for z in (.085,.555): rbox('cz',W-2*t+.004,D-.03,t,.003,'enamel',k,(0,0,z),seg=1)
    rbox('ctop',W+.012,D+.02,.032,.01,'enamel',k,(0,-.004,H+.0))
    rbox('ck',W-.08,D-.08,.07,.006,'bake',k,(0,.01,.036),seg=1)
    def front(p,z,h):
        rbox('df',W-2*t-.012,.034,h,.01,'enamel',p,(0,-D/2+.012,z)); 
        e=grp('dh',p,(0,-D/2-.006,z)); e.rotation_euler=(pi/2,0,0)
        tube('hn',[(-.1,-.05,0),(-.1,-.05,.03),(-.085,-.05,.042),(.085,-.05,.042),(.1,-.05,.03),(.1,-.05,0)],.0095,'brass',e,seg=10)
        flat('lb',rrect(.21,.085,.012),[rrect(.18,.055,.004)],'brass',e,.004,.0015,(0,.065,.002)); flat('lp',rrect(.18,.055,.004),[],'paper',e,.0008,.0002,(0,.065,.001)); tube('lm',[(-.06,.065,.003),(.05,.065,.003)],.0035,'ink',e,seg=5,flat=.4)
    front(k,.32,.42)
    d=grp('cab_drawer',k,(0,0,0)); zf,h=.81,.44; front(d,zf,h); zb=.6
    for x in (-1,1): rbox('ds',.014,D-.09,.3,.003,'oak',d,(x*(W/2-t-.024),0,zb+.15),seg=1)
    rbox('db',W-2*t-.05,D-.09,.012,.003,'oak',d,(0,0,zb),seg=1); rbox('dk',W-2*t-.05,.014,.3,.003,'oak',d,(0,D/2-.052,zb+.15),seg=1)
    cols=('amber','cream','pink'); fw=W-2*t-.09
    for i,cn in enumerate(cols):
        f=grp('cab_f%d'%(i+1),d,(0,-.2+.13*i,zb+.012)); tw,tx=.17,(-1+i)*.17
        O=[(-fw/2,0),(fw/2,0),(fw/2,.33),(tx+tw/2+.02,.33),(tx+tw/2,.375),(tx-tw/2,.375),(tx-tw/2-.02,.33),(-fw/2,.33)]
        e=grp('fe',f); e.rotation_euler=(pi/2,0,0); flat('fl',O,[],cn,e,.0022,.0006); flat('fl2',[(-fw/2,0),(fw/2,0),(fw/2,.315),(-fw/2,.315)],[],cn,e,.0022,.0006,(0,0,.026))
        flat('pp',[(-fw/2+.02,.01),(fw/2-.02,.01),(fw/2-.02,.335),(-fw/2+.02,.335)],[],'paper',e,.006,.001,(0,0,.013)); flat('tb',rrect(.12,.026,.004),[],'paper',e,.0008,.0002,(tx,.354,.0032)); tube('tm',[(tx-.045,.354,.0045),(tx+.03,.354,.0045)],.003,'ink',e,seg=5,flat=.4)
    for i in range(5): rbox('fx',fw,.006,.3,.002,('ivory','kraft')[i%2],d,(0,.17+.02*i,zb+.16),seg=1)
    # a plant pot's worth of company on the closed end: a mug
    lathe('mg',[(0,.0),(.058,0),(.062,.006),(.064,.12),(.06,.124),(.056,.12),(.054,.012),(0,.01)],'porcelain',k,(.2,.2,H+.015),seg=40); tube('mh',[(.262,.2,H+.035+.0),(.3,.2,H+.04),(.312,.2,H+.075),(.3,.2,H+.11),(.262,.2,H+.115)],.009,'porcelain',k,seg=8)
    return g

def uvmap(o,f):
    l=o.data.uv_layers.active
    for d in l.data: d.uv=f(*d.uv)
def letter():
    """A sheet that fills with writing, and the envelope it goes into."""
    g=grp('letter'); W,D=1.5,1.0; T=math.radians(34); f0=.34; c,s=math.cos(T),math.sin(T); h1=f0+D*s; y0=-D*c/2; y1=D*c/2
    # the slope, on two trestle legs
    b=grp('slope',g,(0,0,f0+D*s/2)); b.rotation_euler=(T,0,0)
    rbox('bd',W,D,.05,.012,'oak',b,(0,0,-.026)); rbox('lip',W,.035,.05,.01,'oakdark',b,(0,-D/2+.018,.022))
    for x in (-1,1):
        rbox('lg',.05,.06,f0+.02,.01,'oakdark',g,(x*(W/2-.12),y0+.1,f0/2),seg=2); rbox('lg',.05,.06,h1-.06,.01,'oakdark',g,(x*(W/2-.12),y1-.08,h1/2-.03),seg=2)
        rbox('lr',.04,D*c-.2,.05,.008,'oakdark',g,(x*(W/2-.12),0,.14),seg=2)
    rbox('lx',W-.24,.04,.05,.008,'oakdark',g,(0,y1-.08,.14),seg=2)
    w,h=.62,.8; sx=-.33
    a=grp('letter_sheet',b,(sx,-.02,.004)); o=grid('ls',lambda u,v:((u-.5)*w,(v-1)*h/2,.001),2,8,'page',a); uvmap(o,lambda u,v:(u,v*.5))
    k=grp('letter_half',b,(sx,-.02,.006)); o=grid('lh',lambda u,v:((u-.5)*w,v*h/2,0),2,8,'page',k); uvmap(o,lambda u,v:(u,.5+v*.5))
    o=grid('lhb',lambda u,v:((u-.5)*w,v*h/2,-.0015),2,2,'paper',k,uv=False,flip=True)
    ew,eh=.68,.46; e=grp('letter_env',b,(.37,-.1,.006)); 
    obj('eb',[(-ew/2,-eh/2,0),(ew/2,-eh/2,0),(ew/2,eh/2,0),(-ew/2,eh/2,0)],[(0,1,2,3)],'cream',e,sharp=False); obj('eb2',[(-ew/2,-eh/2,-.002),(ew/2,-eh/2,-.002),(ew/2,eh/2,-.002),(-ew/2,eh/2,-.002)],[(3,2,1,0)],'cream',e,sharp=False)
    for sg in (-1,1): o=obj('es',[(sg*ew/2,-eh/2,.010),(sg*ew/2,eh/2,.010),(sg*.02,-.0,.0125)],[(0,1,2) if sg>0 else (0,2,1)],'ivory',e,sharp=False)
    obj('ef',[(-ew/2,-eh/2,.014),(ew/2,-eh/2,.014),(.03,.045,.017),(-.03,.045,.017)],[(0,1,2,3)],'cream',e,sharp=False)
    fl=grp('letter_flap',e,(0,eh/2,.012)); fh=.27
    obj('fp',[(-ew/2,0,0),(ew/2,0,0),(.05,fh,0),(-.05,fh,0)],[(0,1,2,3)],'ivory',fl,sharp=False); obj('fq',[(-ew/2,0,-.003),(ew/2,0,-.003),(.05,fh,-.003),(-.05,fh,-.003)],[(3,2,1,0)],'cream',fl,sharp=False)
    lathe('seal',[(0,-.012),(.042,-.012),(.052,-.008),(.052,-.004),(0,-.0035)],'pink',fl,(0,fh-.03,0),seg=28,wob=.12,sharp=50)
    p=grp('letter_pen',b,(.0,-.0,.026)); q=grp('pn',p); q.rotation_euler=(0,math.radians(-38),math.radians(52)); 
    rt=(0,pi/2,0); L=lambda n,pr,m,sg=20:lathe(n,pr,m,q,rot=rt,seg=sg,sharp=40)
    L('nib',[(0,0),(.003,.006),(.012,.08),(.0205,.115),(0,.118)],'brass',16); L('p1',[(.0205,.115),(.026,.12),(.028,.24),(.0285,.37)],'bake'); L('p2',[(.0285,.37),(.031,.37),(.031,.385),(.0285,.385)],'brass'); L('p3',[(.0285,.385),(.03,.55),(.024,.7),(.012,.726),(0,.729)],'bake')
    return g
