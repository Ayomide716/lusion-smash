import numpy as np, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
rng=np.random.default_rng(3)
def pn(w,h,fx,fy,seed):
    r=np.random.default_rng(seed); g=r.random((fy+1,fx)); g=np.concatenate([g,g[:,:1]],1)
    x=np.linspace(0,fx,w,endpoint=False); y=np.linspace(0,fy,h,endpoint=False); xi=x.astype(int); yi=y.astype(int); a=x-xi; b=(y-yi)[:,None]; a=a*a*(3-2*a); b=b*b*(3-2*b)
    A=g[yi][:,xi]; B=g[yi][:,xi+1]; C=g[yi+1][:,xi]; D=g[yi+1][:,xi+1]; return (A*(1-a)+B*a)*(1-b)+(C*(1-a)+D*a)*b
W,H=2048,768
out=np.zeros((H,W,3)); st=6; hs=H//st
c0=np.array([233,222,208.]); c1=np.array([211,193,172.])
for i in range(st):
    y=np.linspace(0,1,hs)[:,None]; warp=pn(W,hs,5,2,10+i)*1.1+pn(W,hs,14,3,40+i)*.22
    ring=(y*(2.2+rng.random()*2.2)+warp*1.5+rng.random()*4); f=ring%1; f=np.where(f<.82,f/.82,(1-f)/.18); f=f**2.2
    fine=pn(W,hs,90,hs//2,70+i)*.5+pn(W,hs,260,hs-1,90+i)*.5
    v=.5*f+.33*fine+.12*pn(W,hs,6,2,120+i); tone=rng.uniform(-.08,.08)
    px=c0+(c1-c0)*np.clip(v*.95+tone,0,1)[...,None]
    pores=(pn(W,hs,340,hs-1,200+i)>.83)*(pn(W,hs,30,8,220+i)); px*=(1-.10*pores[...,None])
    out[i*hs:(i+1)*hs]=px; out[i*hs:i*hs+1]*=.90
im=Image.fromarray(np.clip(out,0,255).astype('uint8')); im.save('out/wood.webp',quality=72); im.save('out/wood.png')
# journal spread
S=2; w,h=700*S,950*S; ink=(20,39,77); mut=(128,138,160)
F=lambda n,s:ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'%n,s*S)
def page(): i=Image.new('RGB',(w,h),(251,248,241)); return i,ImageDraw.Draw(i)
def para(d,x,y,wd,n,seed,lh=13):
    r=np.random.default_rng(seed)
    for k in range(n):
        cx=x; L=wd*(r.uniform(.45,.8) if k==n-1 else 1)
        while cx<x+L-8:
            ww=min(r.uniform(9,38),x+L-cx); d.rounded_rectangle([cx*S,(y+k*lh)*S,(cx+ww)*S,(y+k*lh+4.2)*S],2*S,fill=mut); cx+=ww+5
def L(d,p,wd=2): wd*=1.7; d.line([(x*S,y*S) for x,y in p],fill=ink,width=int(wd*S),joint='curve')
a,d=page()
d.text((70*S,62*S),'JAESIR',font=F('Bold',64),fill=ink); L(d,[(70,146),(630,146)],1.6)

para(d,70,206,560,7,1); 
# truss bridge
y0,y1=470,370; n=8; X=[80+540*i/n for i in range(n+1)]
L(d,[(X[0],y0),(X[-1],y0)],3); L(d,[(X[1],y1),(X[-2],y1)],3); L(d,[(X[0],y0),(X[1],y1)],3); L(d,[(X[-1],y0),(X[-2],y1)],3)
for i in range(1,n): L(d,[(X[i],y0),(X[i],y1)],1.8); 
for i in range(1,n-1): L(d,[(X[i],y1),(X[i+1],y0)] if i<n//2 else [(X[i],y0),(X[i+1],y1)],1.8)
for x in X: d.ellipse([(x-4)*S,(y0-4)*S,(x+4)*S,(y0+4)*S],fill=(251,248,241),outline=ink,width=2*S)
for x in (X[0],X[-1]): L(d,[(x,y0+5),(x-13,y0+26),(x+13,y0+26),(x,y0+5)],2)
L(d,[(X[0],514),(X[-1],514)],1); 
para(d,70,556,268,24,2); para(d,362,556,268,24,3); a1=a
b,d=page(); para(d,70,80,268,18,4); para(d,362,80,268,18,5)
cx,cy=240,480
for R,T,ox,oy in ((118,20,0,0),(66,11,176,62)):
    pts=[]; 
    for i in range(T*4): q=2*math.pi*(i-.5)/(T*4)+(.12 if ox else 0); r=R if i%4 in(0,1) else R-15; pts.append((cx+ox+r*math.cos(q),cy+oy+r*math.sin(q)))
    L(d,pts+[pts[0]],2.6); 
    for r in (R*.62,R*.2): d.ellipse([(cx+ox-r)*S,(cy+oy-r)*S,(cx+ox+r)*S,(cy+oy+r)*S],outline=ink,width=int(2*S))
    L(d,[(cx+ox-R-14,cy+oy),(cx+ox+R+14,cy+oy)],.8); L(d,[(cx+ox,cy+oy-R-14),(cx+ox,cy+oy+R+14)],.8)
para(d,70,660,268,17,6); para(d,362,660,268,17,7)
o=Image.new('RGB',(2*w,h)); o.paste(a1,(0,0)); o.paste(b,(w,0)); o=o.resize((1400,950),Image.LANCZOS); o.save('out/pages.webp',quality=80); o.save('out/pages.png')
