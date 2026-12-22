/**
 * One small set of shaders lights everything: a soft spotlight with real
 * shadows, the colour of the room bouncing back, the light that falls in
 * through the next doorway, two studio softboxes for the highlights, and a glow
 * for things that burn. Keeping it to three programs is what lets the scene
 * start quickly on a phone.
 */
export const VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aLook; layout(location=3) in vec2 aUv;
uniform mat4 uM, uVP; uniform vec4 uGrow;
out vec3 vP; out vec3 vN; out vec2 vUv; flat out int vMat; out float vAo;
void main(){ vec4 p=uM*vec4(aPos*uGrow.xyz,1.); vP=p.xyz; vN=mat3(uM)*aNor.xyz; vUv=aUv; vMat=int(aLook.x*255.+.5); vAo=aLook.y; gl_Position=uVP*p; }`;

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArrayShadow; precision highp sampler2DArray;
uniform vec3 uEye, uKeyPos, uKeyDir, uKeyCol, uBack, uRoom, uAmb, uGlowPos, uGlowCol, uRim; uniform vec4 uCone; uniform mat4 uSM; uniform float uTime, uSoft, uExpo, uMirror, uLayer, uFar;
// uBox: half width, height, front and back of the room. uGate: the doorway's half width and height, whether the room is open at the back.
// uObj: where the object stands (x, z), its size, and which side of the room it is on. uDoor: the light coming through the doorway.
uniform vec4 uBox, uObj; uniform vec3 uGate, uDoor;
uniform sampler2DArrayShadow uShadow; uniform sampler2DArray uDepth;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float shadow(vec3 P, vec3 N){
  vec4 q=uSM*vec4(P+N*.012,1.); vec3 c=q.xyz/q.w*.5+.5; if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1)))) return 1.;
  float a=ign(gl_FragCoord.xy)*6.2832, z=c.z-.0006, near=0., cnt=0.; vec2 r=vec2(cos(a),sin(a)); mat2 R=mat2(r.x,r.y,-r.y,r.x);
  for(int i=0;i<8;i++){ float k=float(i)+.5, th=k*2.39996; float d=texture(uDepth,vec3(c.xy+R*(sqrt(k/8.)*vec2(cos(th),sin(th)))*.028,uLayer)).r; if(d<z){ near+=d; cnt++; } }
  if(cnt<.5) return 1.; near/=cnt;
  // depth is non-linear; undo it to get a believable penumbra
  float lz=.6*uFar/(uFar-z*(uFar-.6)), ln=.6*uFar/(uFar-near*(uFar-.6)); float w=clamp((lz-ln)/ln*uSoft,.0012,.03);
  float s=0.; const int T=TAPS; for(int i=0;i<T;i++){ float k=float(i)+.5, th=k*2.39996; s+=texture(uShadow,vec4(c.xy+R*(sqrt(k/float(T))*vec2(cos(th),sin(th)))*w,uLayer,z)); }
  return s/float(T);
}
float boxLight(vec3 R, vec3 d, vec3 x, vec2 size, float blur){ float k=dot(R,d); if(k<=0.) return 0.; vec3 y=cross(d,x); vec2 u=abs(vec2(dot(R,x),dot(R,y))/k); vec2 e=smoothstep(size+blur,size-blur,u); return e.x*e.y; }
// Through the doorway: a soft-edged opening seen from P along R.
float gate(vec3 P, vec3 R, float blur){ if(R.z>-.02||uGate.z>.5) return 0.; float t=(uBox.w-P.z)/R.z; if(t<0.) return 0.; vec2 q=P.xy+R.xy*t; float b=blur*t+.02; return smoothstep(uGate.x+b,uGate.x-b,abs(q.x))*smoothstep(uGate.y+b,uGate.y-b,q.y); }
// The next room's light, as it falls on this one: a wide soft part and a clear patch with the doorway's shape.
vec3 spill(vec3 P, vec3 N){
  if(uGate.z>.5) return vec3(0); vec3 L=vec3(clamp(P.x,-uGate.x,uGate.x)*.5,clamp(P.y,.4,uGate.y)*.5+.65,uBox.w)-P; float d2=dot(L,L)+.05, d=sqrt(d2);
  float e=max(dot(N,L)/d*.85+.15,0.)*max(-L.z/d,0.)*4.1/(3.14*d2+4.1);
  vec3 S=vec3(-.35*uObj.w,3.3,uBox.w-2.6)-P; float l=length(S); S/=l; float k=gate(P,S,.035)*max(dot(N,S),0.)*13./(l*l+4.);
  return uDoor*(e*.55+k);
}
// What a shiny surface sees: a dark room of one colour, the doorway, a big softbox and a thin strip.
vec3 room(vec3 P, vec3 R, float rough){ R.x*=uObj.w;
  float b=.06+rough*1.1; vec3 c=uRoom*uAmb*mix(.35,1.5,smoothstep(-.4,.9,R.y));
  c+=uBack*.5*smoothstep(.1,-.95,R.z)*smoothstep(-.35,.5,R.y);
  float soft=1./(1.+rough*4.);
  c+=uKeyCol*.055*soft*boxLight(R,normalize(vec3(-.62,.62,.48)),normalize(vec3(.62,0.,.8)),vec2(.42,.3),b);
  // the big dim window behind the camera, so metal and enamel never go dead
  c+=(uRoom*.6+vec3(.16,.135,.11))*uAmb*2.6*smoothstep(-.1,1.,dot(R,vec3(-.35,.42,.837)));
  c+=uRim*1.5*soft*boxLight(R,normalize(vec3(.86,.28,-.18)),normalize(vec3(.2,0.,.98)),vec2(.16,.75),b);
  R.x*=uObj.w; c+=uDoor*.8*soft*gate(P,R,.02+rough*.5);
  return c;
}
vec3 lit(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float metal, float ao, float sh, bool refl){
  vec3 Lv=uKeyPos-P; float d2=dot(Lv,Lv); vec3 L=Lv/sqrt(d2);
  float cone=smoothstep(uCone.x,uCone.y,dot(-L,uKeyDir)); cone*=cone;
  vec3 E=uKeyCol*cone*sh*uCone.z/d2;
  float nl=max(dot(N,L),0.), nv=max(dot(N,V),.03); vec3 H=normalize(L+V); float nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
  vec3 dif=alb*(1.-metal);
  vec3 o=dif*E*nl;
  // the lit pool on the table throws its colour back up
  o+=dif*uRoom*E*.0+dif*(uAmb*mix(uRoom*1.5,vec3(1.),.22)*(.55+.45*N.y)+uRoom*uKeyCol*.035*uCone.w*max(-N.y*.6+.4,0.)*smoothstep(2.4,.2,length(P.xz-uObj.xy))*smoothstep(1.8,0.,P.y))*ao;
  o+=dif*uBack*.18*max(-N.z*.7+.2,0.)*ao;
  o+=dif*(uRoom*.5+vec3(.3,.26,.22))*uAmb*1.5*max(dot(N,vec3(-.42*uObj.w,.4,.814)),0.)*ao;
  o+=dif*spill(P,N)*mix(ao,1.,.5);
  vec3 Lr=normalize(vec3(.86*uObj.w,.35,-.42)); o+=dif*uRim*max(dot(N,Lr),0.)*ao*.9;
  vec3 G=uGlowPos-P; float g2=dot(G,G)+.02; o+=dif*uGlowCol*max(dot(N,G/sqrt(g2))*.8+.2,0.)/g2*mix(ao,1.,.4);
  vec3 F0=mix(vec3(.045),alb,metal);
  float al=max(rough*rough,.02)+.02, dn=nh*nh*(al*al-1.)+1.; float D=al*al/(3.14159*dn*dn); float k=al*.5; float vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
  o+=(F0+(1.-F0)*pow(1.-vh,5.))*E*nl*D*vis;
  if(refl){ vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.); o+=F*room(P,reflect(-V,N),rough)*mix(ao,1.,.25); }
  return o;
}
vec3 film(vec3 c){
  c*=uExpo; float l=dot(c,vec3(.2126,.7152,.0722)); float pk=max(c.r,max(c.g,c.b)); c=mix(c,vec3(mix(l,pk,.4)),.02+.16*smoothstep(.5,3.,pk));
  vec3 a=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(a,0.,1.),vec3(1./2.2));
}
vec3 finish(vec3 c){ c=film(c); return c+(ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.011; }
`;

export const objectFrag = (taps: number) =>
  COMMON.replace("TAPS", String(taps)) +
  `in vec3 vP; in vec3 vN; in vec2 vUv; flat in int vMat; in float vAo; out vec4 o;
uniform vec4 uMat[44]; uniform vec4 uMatB[44]; uniform sampler2D uPage; uniform float uHeat, uDraw, uGlass;
void main(){
  if(uMirror>.5 && vP.y<-.002) discard;
  vec3 N=normalize(vN), V=normalize(uEye-vP); if(!gl_FrontFacing) N=-N;
  vec4 m=uMat[vMat], b=uMatB[vMat]; vec3 alb=m.rgb; float rough=m.a, metal=b.x, ao=vAo*vAo*.35+vAo*.65;
  if(uGlass>.5){ float f=pow(1.-abs(dot(N,V)),2.4); vec3 r=room(vP,reflect(-V,N),.02)*(.08+.92*f)*3.+uRoom*uAmb*f*2.; vec3 c=film(r); float a=clamp(max(max(c.r,c.g),c.b)*1.1+.14*f,0.,.92); o=vec4(c*.96,a); return; }
  if(b.w>.5){ vec4 t=texture(uPage,vec2(vUv.x,1.-vUv.y)); float y=1.-vUv.y; float seen=smoothstep(0.,.03,uDraw*1.15-y-.05*sin(vUv.x*9.+y*30.)); alb=uDraw<0.?t.rgb*vec3(1.,.97,.91):mix(alb,alb*t.rgb,seen); }
  float g=b.z*(n3(vP*90.)*.6+n3(vP*34.)*.4-.5); alb*=1.+g*.3; rough=clamp(rough+g*.16,.03,1.);
  float sh=uMirror>.5?1.:shadow(vP,N);
  vec3 c=lit(vP,N,V,alb,rough,metal,ao,sh,true);
  if(b.y>1.5){ // coal: heat in the cracks
    float q=n3((vP-vec3(uObj.x,0.,uObj.y))/uObj.z*7.+vec3(0,uTime*.05,0))*.6+n3((vP-vec3(uObj.x,0.,uObj.y))/uObj.z*19.)*.4; float hy=vP.y/uObj.z, heat=smoothstep(.52,.26,q)*(1.1-smoothstep(.38,.72,hy))+.5*smoothstep(.55,.35,hy); heat=clamp(heat*uHeat,0.,1.6);
    c+=mix(vec3(.85,.09,.008),vec3(1.,.46,.09),smoothstep(.3,1.1,heat))*heat*heat*2.4;
  } else if(b.y>0.) c+=alb*uGlowCol*b.y;
  o=vec4(finish(c),uMirror>.5?vP.y:1.);
}`;

/** The rooms: floor, walls, ceiling, and the thickness of each doorway. */
export const setFrag = (taps: number) =>
  COMMON.replace("TAPS", String(taps)) +
  `in vec3 vP; in vec3 vN; flat in int vMat; out vec4 o; uniform sampler2D uRefl, uContact; uniform vec4 uView, uSpot; uniform vec3 uNext, uSky; uniform float uGloss;
float near(float d){ return 1.-.44*exp(-max(d,0.)*2.3); }
void main(){
  if(vMat==3){ // outside, early morning
    // most of it stays put in the doorway, so there is always some sky to see
    vec2 g=uEye.xy+(vP.xy-uEye.xy)*clamp((uBox.w-uEye.z)/(vP.z-uEye.z),0.,1.), S=mix(vP.xy,g,.82); float y=S.y; vec3 c=mix(vec3(1.5,.62,.2),vec3(.78,.34,.24),smoothstep(.2,1.7,y)); c=mix(c,vec3(.13,.07,.13),smoothstep(1.1,3.2,y)); vec2 s=(S-vec2(-.1,.5)); c+=vec3(1.6,.8,.3)*exp(-dot(s,s)*1.1)*.7; c=mix(vec3(.13,.035,.03)*(1.+1.6*smoothstep(-.8,.32,y)),c,smoothstep(.28,.32,y+.05*n3(vec3(S.x*1.6,0.,3.)))); o=vec4(finish(c*uSky),1.); return; }
  vec3 N=normalize(vN), V=normalize(uEye-vP); bool fl=N.y>.5; vec3 A=abs(N);
  vec3 alb=uRoom*(1.+(n3(vP*58.)-.5)*.05+(n3(vP*vec3(1.5,1.9,1.5))*.55+n3(vP*5.1)*.3+n3(vP*vec3(17.,13.,17.))*.15-.5)*(fl?.06:.3));
  float ao=1.;
  if(A.y<.5) ao*=near(vP.y)*near(uBox.y-vP.y);
  if(A.x<.5) ao*=near(uBox.x-abs(vP.x));
  if(A.z<.5) ao*=(uGate.z>.5?1.:mix(near(vP.z-uBox.w),1.,(vMat==1?1.:0.)))*near(uBox.z-vP.z);
  if(fl&&uSpot.w>.5){ vec2 q=(vP.xz-uObj.xy)/uObj.z; q=vec2(q.x*uSpot.y-q.y*uSpot.z,q.x*uSpot.z+q.y*uSpot.y)/3.6+.5; if(all(greaterThan(q,vec2(.004)))&&all(lessThan(q,vec2(.996)))) ao*=texture(uContact,vec2((uSpot.x+q.x)*uView.w,q.y)).r; }
  float sh=shadow(vP,N);
  vec3 c=lit(vP,N,V,alb,.62,0.,ao*ao*.6+ao*.4,sh,false);
  // a second light grazes the wall behind the object
  vec3 w=vP-vec3(uObj.x*.82,1.5,uBox.w); c+=alb*uBack*exp(-dot(w*w,vec3(.2,.3,.22)))*(fl?.25:1.)*ao;
  // the doorway's own thickness catches the next room
  if(vMat==1){ float k=smoothstep(uBox.w+.02,uBox.w-.3,vP.z); c+=mix(alb,uNext,.4)*uDoor*(.12+.62*k)*(fl?.6:1.); }
  vec3 back=film(c);
  if(fl){
    float nv=max(dot(N,V),0.); float F=(.03+.72*pow(1.-nv,4.))*uGloss; vec3 R=reflect(-V,N);
    // the walls and the doorway, seen in the lacquer
    float t=(uBox.w-vP.z)/min(R.z,-.001); vec3 q=vP+R*t; vec3 e=q-vec3(uObj.x*.82,1.5,uBox.w); float in_=step(q.y,uBox.y);
    vec3 far=uRoom*(uAmb*1.2+uBack*exp(-dot(e*e,vec3(.2,.3,.22)))*.9)*in_; far=mix(far,uNext*(uDoor*.55+uAmb),gate(vP,R,.03));
    vec3 fr=film(far); back=mix(back,back+fr*(1.-back),clamp(F*1.25,0.,1.));
    if(F>.002){ vec2 uv=gl_FragCoord.xy/uView.xy; vec4 r=textureLod(uRefl,uv,max(0.,2.4+uView.z)); float hgt=clamp(r.a,0.,2.); float ld=clamp(.9+uView.z+hgt*4.2,0.,6.); vec2 s=exp2(ld)*.55/vec2(textureSize(uRefl,0));
      vec3 rc=(textureLod(uRefl,uv+s*vec2(1.,.4),ld).rgb+textureLod(uRefl,uv+s*vec2(-.4,1.),ld).rgb+textureLod(uRefl,uv+s*vec2(-1.,-.4),ld).rgb+textureLod(uRefl,uv+s*vec2(.4,-1.),ld).rgb)*.25;
      // Lacquer, not glass: what stands close to the floor shows in it, what is higher up is lost.
      F*=1.-.93*smoothstep(.12,.9,hgt);
      back=mix(back,back+rc*(1.-back),clamp(F,0.,1.)); }
  }
  o=vec4(back+(ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.013,1.);
}`;

export const DEPTH_FRAG = `#version 300 es
precision mediump float; void main(){}`;

/** Sparks, dust in the light and soft halos: all camera-facing points. */
export const POINT_VERT = `#version 300 es
layout(location=0) in vec4 aSeed; uniform mat4 uVP; uniform vec3 uAt; uniform float uTime, uAmount, uPx; uniform vec2 uRes; uniform int uKind; out float vA; flat out int vK; out float vS; out vec2 vQ;
void main(){
  vQ=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec4 s=aSeed; vec3 p=uAt; float size=.01; vA=0.; vK=uKind; vS=s.y;
  if(uKind==0){ float life=fract(s.x+uTime*(.09+.12*s.y)); float a=s.z*6.283, r=.32*sqrt(s.y); p+=vec3(cos(a)*r,life*(1.1+s.w),sin(a)*r); p.x+=sin(uTime*1.3+s.x*20.)*.09*life+life*life*.2; vA=smoothstep(0.,.08,life)*pow(1.-life,1.6)*step(s.z,uAmount); size=.007+.012*s.y*(1.-life); }
  else if(uKind==1){ p+=vec3((s.x-.5)*2.6,s.y*1.7+.1,(s.z-.5)*1.8); p+=vec3(sin(uTime*.13+s.w*30.),sin(uTime*.09+s.x*40.)*.7,cos(uTime*.11+s.y*30.))*.12; vA=uAmount*(.35+.65*s.w)*(.6+.4*sin(uTime*.7+s.x*50.)); size=.004+.006*s.w; }
  else if(uKind==2){ float t=uTime; float a=s.x*6.283; vec3 v=vec3(cos(a)*(.5+s.y),2.1+1.5*s.z,sin(a)*(.4+.6*s.y)); float dr=1.5; vec3 q=v*(1.-exp(-dr*t))/dr; q.y-=.62*t*t/(1.+.45*t); p+=q; p.x+=sin(t*4.+s.w*30.)*.03; vA=step(.012,p.y)*smoothstep(3.6,2.6,t); size=.022+.012*s.w; vS=s.w; }
  else { size=uAmount; vA=1.; }
  gl_Position=uVP*vec4(p,1.); gl_PointSize=max(1.,size*uPx/gl_Position.w); if(uKind<2) vA*=smoothstep(.7,2.2,gl_Position.w);
  // Phones cap how big a point may be, so the glow is four corners instead.
  if(uKind==3) gl_Position.xy+=vQ*gl_PointSize/uRes*gl_Position.w;
}`;
export const POINT_FRAG = `#version 300 es
precision highp float; in float vA; flat in int vK; in float vS; in vec2 vQ; uniform vec3 uCol; uniform vec3 uCols[4]; uniform float uTime; out vec4 o;
void main(){ vec2 q=vK==3?vQ:gl_PointCoord*2.-1.; float r=dot(q,q); float a;
  if(vK==2){ float t=uTime*(5.+vS*4.)+vS*40.; mat2 R=mat2(cos(t*.4),sin(t*.4),-sin(t*.4),cos(t*.4)); q=R*q; if(abs(q.x)>.8||abs(q.y)>.55*abs(cos(t))+.06) discard; vec3 c=uCols[int(vS*3.99)]*(.55+.6*abs(cos(t))); o=vec4(c*vA,vA); return; }
  if(vK==3){ a=exp(-r*5.)-.0068; a=max(a,0.); o=vec4(uCol*a,0.); return; }
  a=smoothstep(1.,.1,r)*vA; o=vec4(uCol*a,0.); }`;
