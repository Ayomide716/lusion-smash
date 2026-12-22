import numpy as np, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
# contact shadows, one tile per object, in table order
names=['lamp','stall','plant','journal','party','books','ember','cake','shelf','steps','radio','chair','phone','letter']; T=128
o=Image.new('L',(T*len(names),T),255)
for i,n in enumerate(names):
    a=np.load(f'out/ao_{n}.npy')[::-1]; im=Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((T,T),Image.LANCZOS)
    m=np.asarray(im).astype('f4'); y,x=np.mgrid[0:T,0:T]; e=np.minimum.reduce([x,y,T-1-x,T-1-y])/12.; e=np.clip(e,0,1); m=255-(255-m)*e; o.paste(Image.fromarray(m.astype('uint8')),(i*T,0))
o.save('out/contact2.webp',quality=70,method=6); o.save('out/contact2.png')
# the sketch under the lamp: a phone screen, drawn by hand
W,H=1200,1610; S=1; im=Image.new('L',(W,H),255); d=ImageDraw.Draw(im); r=np.random.default_rng(5)
def stroke(pts,w=5,v=70):
    P=[]; 
    for (x0,y0),(x1,y1) in zip(pts[:-1],pts[1:]):
        n=max(2,int(math.hypot(x1-x0,y1-y0)/9)); P+=[(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n) for k in range(n)]
    P.append(pts[-1]); ph=r.random(4)*6; q=[]
    for k,(x,y) in enumerate(P): q.append((x+1.8*math.sin(k*.09+ph[0])+r.normal()*.5,y+1.8*math.sin(k*.07+ph[1])+r.normal()*.5))
    for a,b in zip(q[:-1],q[1:]): d.line([a,b],fill=int(np.clip(v+r.normal()*16,20,190)),width=max(1,int(round(w+r.normal()*.7))))
def line(a,b,w=5,v=70,over=8):
    L=math.hypot(b[0]-a[0],b[1]-a[1]); u=((b[0]-a[0])/L*over,(b[1]-a[1])/L*over); stroke([(a[0]-u[0],a[1]-u[1]),(b[0]+u[0],b[1]+u[1])],w,v)
def rrect(x0,y0,x1,y1,R,w=6,v=60):
    p=[]
    for cx,cy,a0 in ((x1-R,y0+R,-90),(x1-R,y1-R,0),(x0+R,y1-R,90),(x0+R,y0+R,180)): p+=[(cx+R*math.cos(math.radians(a0+t)),cy+R*math.sin(math.radians(a0+t))) for t in range(0,91,10)]
    stroke(p+[p[0]],w,v)
def squig(x0,x1,y,w=5,v=95,a=5):
    n=int((x1-x0)/11); stroke([(x0+(x1-x0)*k/n,y+a*math.sin(k*1.9)+r.normal()*1.5) for k in range(n+1)],w,v)
def shade(x0,y0,x1,y1,step=17):
    for k in range(int((x0-(y1-y0))/step),int(x1/step)+1):
        x=k*step; a=max(x,x0); b=min(x+(y1-y0),x1)
        if b-a>6: line((a,y1-(a-x)),(b,y1-(b-x)),3,150,0)
# phone frame
rrect(330,150,900,1330,74,9,45); rrect(346,166,884,1314,62,4,120); line((560,196),(668,196),9,70,0)
rrect(392,262,838,610,16,6,60); line((392,262),(838,610),3,120,0); line((838,262),(392,610),3,120,0)
stroke([(392,560),(500,440),(580,520),(690,390),(838,540)],6,60); stroke([(735+34*math.cos(t/10),330+34*math.sin(t/10)) for t in range(0,64,3)],5,60)
for y,w in ((670,390),(722,300)): line((392,y),(392+w,y),17,60,0)
for y,w in ((792,440),(828,420),(864,330)): squig(392,392+w,y)
rrect(392,922,640,1002,40,7,45); shade(400,930,632,994); 
for i in range(3): x=392+i*154; rrect(x,1062,x+136,1220,12,5,70); squig(x+14,x+118,1250,4,110,3)
line((690,1275),(820,1275),4,120,0)
# notes in the margin
ln=lambda a,b:line(a,b,4,85,0)
ln((250,150),(250,1330)); ln((236,150),(264,150)); ln((236,1330),(264,1330)); squig(196,224,740,4,85,6)
stroke([(1010,960),(930,940),(700,958)],4,70); ln((700,958),(728,940)); ln((700,958),(730,975)); 
for y,w in ((930,130),(965,110),(1000,140)): squig(1024,1024+w,y,4,85,4)
stroke([(1010,430),(960,420),(850,436)],4,70); ln((850,436),(876,418)); ln((850,436),(878,452)); squig(1024,1150,425,4,85,4); squig(1024,1110,460,4,85,4)
for y,w in ((1420,300),(1462,420),(1504,260)): squig(330,330+w,y,4,95,4)
im=im.filter(ImageFilter.GaussianBlur(.8)); g=np.asarray(im).astype('f4')/255; n=np.random.default_rng(1).random((H,W)); g=1-(1-g)*(.82+.3*n)
pap=np.array([250,240,222.]); ink=np.array([52,38,36.]); c=ink+(pap-ink)*np.clip(g,0,1)[...,None]
Image.fromarray(c.clip(0,255).astype('uint8')).resize((600,805),Image.LANCZOS).save('out/sketch.webp',quality=62,method=6)

# the letter that fills in as the form is written: quick handwriting, nothing legible
W,H=900,1160; im=Image.new('L',(W,H),255); d=ImageDraw.Draw(im); r=np.random.default_rng(8)
def hand(x0,x1,y,sz=26,w=4.2):
    x=x0
    while x<x1-40:
        L=min(r.uniform(40,150),x1-x); n=int(L/3.2); ph=r.random()*6; pts=[]
        for k in range(n):
            t=k/ n; up=(1.9 if r.random()<.0 else 1); a=sz*.36*(1+.7*math.sin(k*.23+ph)**8*2); pts.append((x+t*L+sz*.16*math.cos(k*.62+ph),y-a*(.5+.5*math.sin(k*.62+ph))+2.2*math.sin(k*.05)))
        for a,b in zip(pts[:-1],pts[1:]): d.line([a,b],fill=int(np.clip(48+r.normal()*12,20,120)),width=max(2,int(round(w+r.normal()*.5))))
        x+=L+r.uniform(18,34)
hand(90,360,170,50,10)
for i in range(8): hand(90,810 if i%4!=3 else 520,300+i*88,40,9)
hand(500,790,1050,60,11)
im=im.filter(ImageFilter.GaussianBlur(.7)); g=np.asarray(im).astype('f4')/255; pap=np.array([252,244,228.]); ink=np.array([44,34,52.]); c=ink+(pap-ink)*g[...,None]
Image.fromarray(c.clip(0,255).astype('uint8')).resize((450,580),Image.LANCZOS).save('out/letter.webp',quality=60,method=6)
