// One physically based "workshop" shader: painted wood, raw timber, brass, felt, linen, glass, lit by one
// stage lamp with a contact-hardening shadow plus a baked irradiance volume (sky, bounce, every lantern).
// stage.js writes U every frame; others only read it. A window or lamp that belongs to a site takes its light from tSite
// (fixtures.js), not from the time of day: red is windows, green is lamps. tPrint is the atlas of print.js.
import * as THREE from 'three';

export const U = {
  tA: { value: null }, tN: { value: null }, tShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowRes: { value: 4096 }, uPen: { value: 1 },
  uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyCol: { value: new THREE.Color() }, uRimDir: { value: new THREE.Vector3(0.4, 0.5, -0.8).normalize() }, uRimCol: { value: new THREE.Color() }, uPool: { value: new THREE.Vector4(0, 0, 34, 0.4) },
  tVA0: { value: null }, tVB0: { value: null }, tVA1: { value: null }, tVB1: { value: null }, uMix: { value: 0 }, uAmb: { value: 1 }, uAmbN: { value: 1 },
  uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3() }, uVox: { value: 0.4 },
  uTime: { value: 0 }, uNight: { value: 0 }, uWin: { value: 0 }, uSky: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() }, uFoot: { value: new THREE.Color() }, uFog: { value: new THREE.Vector4(0, 0, 0, 0) },
  tBones: { value: null }, tBlock: { value: null }, tSign: { value: null }, tPrint: { value: null }, tSite: { value: null }, tR0: { value: null }, tR1: { value: null }, uWet: { value: 0 }, uSnow: { value: 0 }, uOver: { value: 0 }, uFall: { value: 0 }, uAutumn: { value: 0 }, uMist: { value: 0 }, uMistCol: { value: new THREE.Color() }, tHouse: { value: null }, uHouse: { value: new THREE.Vector2(48, 8) }, uDim: { value: 0.4 }, uGlow: { value: new THREE.Vector4(0, 0, 0, 0) }, uZenith: { value: new THREE.Color() }, tSdf: { value: null }, uSdf: { value: new THREE.Vector4() }, uGrainNoise: { value: 0 },
};

// the unseen theatre: dark house, painted sky, rows of batten lamps, glowing footlights. Drawn once for each light by makeMirror()
export const HOUSE = /* glsl */`vec3 house0(vec3 r,float rg){
 float up=r.y*.5+.5; vec3 c=mix(uFloor,uSky,smoothstep(.25,.9,up)); float w=mix(90.,2.5,sqrt(rg)); float e=mix(6.,.8,sqrt(rg));
  c+=uKeyCol*.30*e*pow(max(dot(r,normalize(uKeyDir+vec3(.35,.1,.3))),0.),w); c+=uKeyCol*.12*e*pow(max(dot(r,normalize(vec3(.7,.55,.5))),0.),w); c+=uRimCol*.5*e*pow(max(dot(r,uRimDir),0.),w);
  float az=atan(r.x,r.z); float st=.5+.5*sin(az*3.+1.2)*sin(az*7.+r.y*2.5); c*=mix(mix(.25,2.1,smoothstep(.35,.75,st)),1.,smoothstep(.1,.8,rg)); c*=mix(.45+.9*smoothstep(-.05,.25,abs(r.y-.12)),1.,rg);
  float bat=exp(-pow((r.y-.62)*mix(14.,2.5,rg),2.))*smoothstep(-.2,.6,r.z); c+=uKeyCol*.10*bat; c+=uFoot*pow(max(dot(r,normalize(vec3(0.,-.12,1.))),0.),mix(14.,2.,rg)); return c; }`;

export const LIGHT = /* glsl */`uniform highp sampler3D tHouse; uniform vec2 uHouse; uniform float uDim;
uniform highp sampler2DArray tA, tN; uniform highp sampler2DShadow tShadow; uniform highp sampler2D tBlock; uniform highp sampler3D tVA0, tVB0, tVA1, tVB1, tR0, tR1; uniform float uWet, uSnow, uAutumn, uMist; uniform vec3 uMistCol;
uniform mat4 uShadowMat; uniform float uShadowRes, uPen, uMix, uAmb, uAmbN, uVox, uTime, uNight, uWin; uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uVolMin, uVolSize, uSky, uFloor, uFoot, cameraPosition; uniform vec4 uPool, uFog;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
const mat2 GA=mat2(-.73737,.67549,-.67549,-.73737);
float shadow(vec3 wp, vec3 n){
#ifdef NOSH
  return 1.;
#endif

  // blocker depth from a small dilated map sets the softness; four taps decide lit or dark, the rest only in the penumbra
  float nl=dot(n,uKeyDir); vec4 q=uShadowMat*vec4(wp+n*(.03+(.075+100./uShadowRes)*(1.-abs(nl))),1.); vec3 s=q.xyz; if(any(lessThan(s,vec3(.001)))||any(greaterThan(s,vec3(.999)))) return 1.;
  float z=s.z-.00045, tx=1./uShadowRes, b=textureLod(tBlock,s.xy,0.).r, pr=clamp((z-b)*.05*uPen,1.6*tx,6.*tx*uPen); if(b>z) pr=1.6*tx;
  // the wider the edge and the steeper the light, the further a tap may dip under its own surface
  z-=pr*.68*min(sqrt(max(0.,1.-nl*nl))/max(abs(nl),.1),3.5);
  // four taps decide round a crisp edge. In a soft one a slit of light or the shade of a pole can stand between them, so four more, further in,
  // must agree. Those count towards the answer, and a phone makes do with the eight. (A loop whose length is worked out here costs double.)
  bool soft=pr>1.8*tx; vec2 g=vec2(.8,.6), h=g*pr*1.42, k=vec2(-h.y,h.x);
#if TAPS<8
  if(soft){ h*=.7; k*=.7; }
#endif
  float v=textureLod(tShadow,vec3(s.xy+h,z),0.)+textureLod(tShadow,vec3(s.xy-h,z),0.)+textureLod(tShadow,vec3(s.xy+k,z),0.)
    +textureLod(tShadow,vec3(s.xy-k,z),0.); if(!soft){ if(v<.01) return 0.; if(v>3.99) return 1.; }
  h=vec2(g.x-g.y,g.x+g.y)*pr*.4; k=vec2(-h.y,h.x); float w=textureLod(tShadow,vec3(s.xy+h,z),0.)+textureLod(tShadow,vec3(s.xy-h,z),0.)
    +textureLod(tShadow,vec3(s.xy+k,z),0.)+textureLod(tShadow,vec3(s.xy-k,z),0.);
#if TAPS<8
  return (v+w)*.125; }
#else
  if(v+w<.01) return 0.; if(v+w>7.99) return 1.;
  for(int i=0;i<TAPS-4;i++){ g=GA*g; w+=textureLod(tShadow,vec3(s.xy+g*(sqrt((float(i)+.5)/float(TAPS-4))*pr),z),0.); }
  return w/float(TAPS); }
#endif
struct Vol{ vec3 e; vec3 d; float sky; };
Vol vol(vec3 p, vec3 n){ vec3 q=(p+n*uVox*1.05-uVolMin)/uVolSize; vec4 a=vec4(0.),b=vec4(0.); if(uMix<1.){ a+=textureLod(tVA0,q,0.)*(1.-uMix); b+=textureLod(tVB0,q,0.)*(1.-uMix);} if(uMix>0.){ a+=textureLod(tVA1,q,0.)*uMix; b+=textureLod(tVB1,q,0.)*uMix; }
  Vol v; v.d=b.xyz; v.sky=a.a; v.e=a.rgb*max(.08,1.+1.75*dot(b.xyz,n)); if(p.z<-20.) v.e=mix(v.e,uSky*mix(3.4,2.,uMix),smoothstep(-20.,-22.,p.z)); return v; }
vec3 gK=vec3(0.),gA=vec3(0.),gE=vec3(0.);
// blurred mirror: march the lit voxel town. rgb = what is seen, a = how much was hit
#ifndef STEPS
#define STEPS 8
#endif
vec4 trace(vec3 p, vec3 r){ vec3 c=vec3(0.),hq=c; float a=0., t=uVox*1.1; for(int i=0;i<STEPS;i++){ vec3 q=(p+r*t-uVolMin)/uVolSize; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) break; vec4 h=uMix<.5?textureLod(tR0,q,0.):textureLod(tR1,q,0.); float k=smoothstep(.12,.55,h.a+.22*max(0.,h.r-.7))*(1.-a); c+=h.rgb/max(h.a,.12)*k; a+=k; if(k>.1) hq=q; if(a>.96) break; t+=uVox*(.8+float(i)*(3.1/float(STEPS))); }
  if(uMix<.5&&uWin>.01&&hq.y>0.){ vec4 h=textureLod(tR1,hq,0.); c+=h.rgb/max(h.a,.12)*uWin*a*.8; } return vec4(c,a); }
float pool(vec3 p){ if(p.z<-21.) return 1.; float d=length((p.xz-uPool.xy)*vec2(1.,1.25)); return mix(uPool.w,1.,1.-smoothstep(uPool.z*.45,uPool.z,d)); }
float D(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
float Vis(float nl,float nv,float a){ float k=a*.5+.0; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 Fr(vec3 f0,float vh){ return f0+(1.-f0)*pow(clamp(1.-vh,0.,1.),5.); }
// the unseen theatre, as makeMirror() in effects.js has drawn it: folded sphere, one slice for each roughness
vec3 house(vec3 r,float rg){
#ifdef NOHOUSE
  return uSky;
#endif
  vec3 q=r/(abs(r.x)+abs(r.y)+abs(r.z)); vec2 p=q.y<0.?(1.-abs(q.zx))*vec2(q.x<0.?-1.:1.,q.z<0.?-1.:1.):q.xz;
  return textureLod(tHouse,vec3((p*.5+.5)*(1.-1./uHouse.x)+.5/uHouse.x,sqrt(rg)*(1.-1./uHouse.y)+.5/uHouse.y),0.).rgb; }
vec3 lit(vec3 wp, vec3 gn, vec3 n, vec3 v, vec3 alb, float rg, float mt, float ao, float sheen, out vec3 spc){
  vec3 f0=mix(vec3(.04),alb,mt), dif=alb*(1.-mt); float nv=clamp(dot(n,v),.02,1.), a=max(rg*rg,.012); Vol q=vol(wp,gn); gE=q.e; q.e*=max(.25,1.+.9*dot(q.d,n-gn));
  float nl=dot(n,uKeyDir), gl=dot(gn,uKeyDir); float wrap=sheen*.25; float sh=(gl>-wrap&&nl>-wrap)?shadow(wp,gn):0.; float pl=pool(wp);
  vec3 h=normalize(uKeyDir+v); float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.); vec3 K=uKeyCol*sh*pl; gK=K; float NL=clamp((nl+wrap)/(1.+wrap),0.,1.);
  vec3 F=Fr(f0,vh); vec3 o=K*NL*dif; spc=K*max(nl,0.)*F*min(D(nh,max(a,.02))*Vis(max(nl,.01),nv,a),18.);
  float rl=max(dot(n,uRimDir),0.)*q.sky; vec3 hr=normalize(uRimDir+v); o+=uRimCol*rl*dif*.8; spc+=uRimCol*rl*Fr(f0,max(dot(v,hr),0.))*min(D(max(dot(n,hr),0.),max(a,.03))*Vis(rl+.01,nv,a),8.);
  float A=mix(uAmb,uAmbN,uMix); vec3 amb=q.e*A*ao*mix(1.,pl,uDim); gA=amb; o+=amb*dif;
  vec3 r=reflect(-v,n); vec3 fe=f0+(max(vec3(1.-rg),f0)-f0)*pow(1.-nv,5.); float occ=clamp(.15+q.sky*1.1,0.,1.)*ao; vec3 g=q.e*A*.55; // local glow
  vec3 dl=q.d/(length(q.d)+1e-3); vec3 hv=normalize(dl+v); float ld=length(q.d); spc+=q.e*A*ld*Fr(f0,max(dot(v,hv),0.))*min(D(max(dot(n,hv),0.),max(a,.06))*.25*max(dot(n,dl),0.),5.)*uMix;
  spc+=(house(r,rg)*occ+g*mix(.4,1.,mt))*fe*mix(1.,.6,rg);
  o+=sheen*(amb+K*max(nl,0.)*.35)*pow(1.-nv,2.5)*mix(alb,vec3(1.),.25)*1.3; return o; }
vec3 fogged(vec3 c, vec3 wp){ float d=length(wp-cameraPosition); float f=1.-exp(-max(0.,d-uFog.w)*.012); c=mix(c,uFog.rgb,f);
  if(uMist>.001){ float nz=.72+.28*sin(wp.x*.31+uTime*.13)*sin(wp.z*.43-uTime*.09+wp.y*.6); float m=uMist*nz*exp(-max(0.,wp.y-.8)*.17)*(1.-exp(-d*.022)); c=mix(c,uMistCol+gE*mix(.10,.55,uMix),clamp(m,0.,.92)); } return c; }
`;

const VERT = /* glsl */`precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; in vec4 normal, aCol, aRect, aMat; in vec3 aUv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uWin; uniform sampler2D tSite; flat out float vLit;
out vec3 vP; out vec3 vN; out vec4 vCol; out vec4 vRect; out vec3 vUv; flat out vec4 vMat;
#ifdef BONES
in float aBone; uniform sampler2D tBones;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal.xyz;
#ifdef BONES
  int b=int(aBone+.5); ivec2 c=ivec2((b%256)*3,b/256); vec4 r0=texelFetch(tBones,c,0),r1=texelFetch(tBones,c+ivec2(1,0),0),r2=texelFetch(tBones,c+ivec2(2,0),0);
  p=vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); n=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
#else
  p=modelMatrix*p; 
#endif
  vP=p.xyz; vN=n; vCol=aCol; vRect=aRect*100.; vUv=aUv; vMat=aMat; vLit=uWin; if(aMat.z>15.5&&aMat.z<17.5&&aMat.w>.5){ vec4 s=texelFetch(tSite,ivec2(int(aMat.w+.5)-1,0),0); vLit=aMat.z<16.5?min(1.,s.r*mix(1.,4.,uWin)):s.g*mix(.55,1.05,uWin); } gl_Position=projectionMatrix*viewMatrix*p;
#ifdef DEPTH
  if(aMat.z>18.5&&aMat.z<19.5) gl_Position=vec4(9.,9.,9.,1.); // the velvet wings hang outside the lamp's way
#endif
}`;

const FRAG = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vP; in vec3 vN; in vec4 vCol; in vec4 vRect; in vec3 vUv; flat in vec4 vMat; flat in float vLit; out vec4 o; uniform sampler2D tSign, tPrint;
${LIGHT}
mat3 tbn(vec3 N,vec3 p,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 x=cross(b,N),y=cross(N,a); vec3 T=x*c.x+y*d.x,B=x*c.y+y*d.y; float i=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*i,B*i,N); }
float h11(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  int L=int(vMat.z+.5); float rough=vMat.x/255.,metal=vMat.y/255.,wear=vMat.w/255.; vec3 base=vCol.rgb*vCol.rgb; vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N;
  vec3 spc; vec3 col; vec3 gn=N;
  if(L==16){ // window glass, lit from inside at night
    vec2 q=vRect.xy/vRect.zw; float sd=vUv.z; float on=step(h11(sd*7.3+1.),.80*smoothstep(0.,.5,vLit))*vLit; vec3 warm=mix(vec3(1.,.50,.16),vec3(1.,.70,.32),h11(sd*3.1)); float lamp=exp(-3.2*length((q-vec2(.35+.3*h11(sd*5.),.62))*vec2(1.,1.2))); float curtain=smoothstep(.0,.05,abs(q.x-.5)-.30-.06*sin(q.y*9.+sd*20.))*step(.35,h11(sd*9.7));
    float person=step(.80,h11(sd*11.3))*smoothstep(.03,.0,min(length((q-vec2(.55,.52))*vec2(1.,1.1))-.12,max(abs(q.x-.55)-.2,q.y-.36)));
    vec3 g=warm*(.35+2.1*lamp)*mix(1.,.45,curtain)*mix(1.,.12,person)*(.94+.06*sin(uTime*(5.+sd*4.)+sd*50.));
    vec3 alb=mix(vec3(.035,.055,.07),vec3(.16,.13,.11),curtain); alb+=.05*smoothstep(.3,.9,q.y); vec3 d=lit(vP,gn,normalize(N+vec3(h11(sd)-.5,h11(sd+.3)-.5,0.)*.06),V,alb,.12,0.,1.,0.,spc); col=d+spc+g*on*2.3; o=vec4(fogged(col,vP),1.); return; }
  if(L==17){ float f=.92+.08*sin(uTime*9.+vUv.z*40.)*sin(uTime*5.3+vUv.z*17.); float fr=pow(max(dot(N,V),0.),1.3); vec3 d=lit(vP,gn,N,V,mix(vec3(.20,.26,.25),base*.5,min(vLit,1.)),.12,0.,1.,0.,spc); col=d+spc+base*mix(vec3(1.),vec3(1.,.86,.62),fr)*vLit*f*(2.2+4.5*fr); o=vec4(fogged(col,vP),1.); return; }
  if(L==18){ float e=0.; vec3 n=N; float g=texture(tA,vec3(vUv.xy*.33,0.)).a; col=lit(vP,gn,n,V,base*(.95+.1*g),rough,0.,1.,.12,spc); o=vec4(fogged(col+spc,vP),1.); return; }
  if(L==20||L==22){ vec2 du=dFdx(vUv.xy),dv=dFdy(vUv.xy); vec3 t=L==20?textureGrad(tSign,vUv.xy,du,dv).rgb:textureGrad(tPrint,vUv.xy,du,dv).rgb; t*=t; col=lit(vP,gn,N,V,base*t*(.94+.08*texture(tA,vec3(vP.xy*.6,0.)).a),rough,0.,1.,.0,spc); o=vec4(fogged(col+spc,vP),1.); return; }
  int T=L==19||L==21?3:L; float sc=T==3?.5:T==4?.62:T==0?.36:T==7?.26:T==9?.30:T==6?.30:T==8?.36:.36; 
#ifdef BONES
  if(T<2) sc*=1.7; else if(T==3) sc*=1.5;
#endif
  vec2 uv=vUv.xy*sc;
  vec4 a=texture(tA,vec3(uv,float(T))),n=texture(tN,vec3(uv,float(T))); vec3 alb=base*a.rgb*1.25; float rg=clamp(rough+(n.b-.5)*.45,.08,1.),ao=n.a; vec2 nm=n.xy*2.-1.;
#ifdef FLAT
  o=vec4(alb,1.); return;
#endif
  // broad hand-mixed colour drift
  float drift=texture(tA,vec3(vP.xz*.021+vP.y*.017,3.)).a; alb*=.90+.36*(drift-.28); float pud=0.,trod=0.;
#ifndef BONES
  if(T==7){ // streets are used: worn pale tracks, damp dirty hollows, moss where nobody walks
    float g1=texture(tA,vec3(vP.xz*.047+.3,3.)).a,g2=texture(tA,vec3(vP.zx*.019+.7,0.)).a; float wornk=smoothstep(.30,.52,g1); trod=wornk; alb*=mix(vec3(.74,.72,.72),vec3(1.10,1.07,1.02),wornk); alb=mix(alb,alb*vec3(.80,.92,.70),smoothstep(.55,.70,g2)*.6*(1.-wornk)); pud=smoothstep(.425,.355,g1+.03*(a.a-.5)); }
  if(T==9){ float st=texture(tA,vec3(vP.x*.11+vP.z*.13,vP.y*.03,3.)).a; alb*=mix(vec3(.78,.80,.76),vec3(1.06),smoothstep(.25,.5,st)); }
  if(uAutumn>.001&&L==3){ float gr=smoothstep(.0,.05,base.g-max(base.r,base.b)*1.02); float hs=fract(vUv.z*7.13); vec3 au=hs<.4?vec3(.52,.22,.04):hs<.7?vec3(.42,.09,.03):vec3(.55,.36,.07); if(vUv.z==0.) au=vec3(.25,.21,.08); alb=mix(alb,au*a.rgb*1.2,gr*uAutumn*.85); }
#endif
  if(wear>.01
#ifdef NOWEAR
  &&false
#endif
  ){ // paint rubbed through to bare timber on edges and here and there on faces
    vec2 m=min(vRect.xy,vRect.zw-vRect.xy); float ed=min(m.x,m.y); float edge=max(vCol.a,1.-smoothstep(0.,.11,ed)); float nz=texture(tA,vec3(vUv.xy*.21+vUv.z,6.)).a*.6+texture(tA,vec3(vUv.xy*.9,0.)).a*.55;
    float k=edge*.62+nz*.62-.30*(1.-wear)-.66; float chip=smoothstep(.0,.07,k)*step(.02,wear); vec4 rw=texture(tA,vec3(uv,1.)); alb=mix(alb,vec3(.56,.35,.19)*rw.rgb*1.25,chip*.9); rg=mix(rg,.68,chip); float rim=smoothstep(-.05,.0,k)*(1.-chip); alb*=1.-rim*.28*wear; metal*=1.-chip;
    float base0=1.-smoothstep(.0,.45,vRect.y); alb*=1.-.0*base0; }
  mat3 M=
#ifdef NOTBN
  mat3(1.);
#else
  tbn(N,vP,uv);
#endif
 float ns=T==5?.35:T==3?.7:T==6?.5:1.; vec3 nn=normalize(M*vec3(nm*ns,max(.2,sqrt(max(0.,1.-dot(nm,nm)*ns)))));
  if(T==5){ alb=mix(alb,alb*vec3(.55,.42,.34),smoothstep(.5,.95,1.-a.r)); }
  float sheen=L==3?.8:L==19?1.6:L==4?.35:L==21?.3:0.; float up=smoothstep(.45,.85,gn.y);
#ifndef BONES
  float house0=step(vP.z,16.6); if(uSnow>.001){ float sn=smoothstep(.40,.66,gn.y*.92+(texture(tA,vec3(vP.xz*.09,3.)).a-.42)*1.5+(n.a-.8)*.5)*uSnow*house0*(T==7?mix(.92,.42,trod):1.); float dr=texture(tA,vec3(vP.xz*.17+vP.y*.11,3.)).a; /* on cloth a thin fall: the stripes show through where the wind got at it */ if(T==4) sn*=mix(.30,.96,smoothstep(.40,.56,textureLod(tA,vec3(vP.xz*.15+vP.y*.09,3.),5.).a)); alb=mix(alb,mix(vec3(.50,.57,.74),vec3(.66,.71,.80),smoothstep(.28,.52,dr)),sn); rg=mix(rg,.75,sn); nn=normalize(mix(nn,gn,sn*.7)); ao=mix(ao,1.,sn); sheen=mix(sheen,.25,sn); metal*=1.-sn; }
  if(uWet>.001){ float por=T==5?0.:1.; pud*=uWet*up; float w=uWet*mix(.35,1.,up)*house0; pud*=house0; alb*=mix(1.,.46,w*por); rg=mix(rg,rg*.45+.05,w); vec2 rp=fract(vP.xz*2.3)-.5; vec2 id=floor(vP.xz*2.3); float ph=fract(uTime*.9+h11(id.x*1.7+id.y*9.1)); float d=length(rp),ring=sin((d-ph*.5)*60.)*smoothstep(.09,.0,abs(d-ph*.5))*(1.-ph); nn=normalize(mix(nn,gn+vec3(rp.x,0.,rp.y)*ring*1.2,pud)); rg=mix(rg,.04,pud); alb=mix(alb,alb*.45,pud); ao=mix(ao,1.,pud); }
#else
  alb*=mix(1.,.8,uWet*up);
#endif
  if(L==19){ alb*=.75; }
  col=lit(vP,gn,nn,V,alb,rg,metal,ao,sheen,spc); col+=spc;
#ifndef BONES
  if(uWet>.001&&up>.5&&(T==7||T==6)){ // only paving and quay stones mirror the town: roofs have the sky alone
    vec3 rn=normalize(mix(gn,nn,.28)); vec3 r=reflect(-V,rn); r.y=abs(r.y); vec4 t=trace(vP+gn*.25,r); float f=1.-max(dot(rn,V),0.); f*=f*f; col+=mix(house(r,.2),t.rgb*mix(1.,1.6,uMix),t.a)*(f*1.1+.09)*mix(mix(.26,.45,uMix),mix(.46,1.4,uMix),pud)*uWet; }
#endif
  o=vec4(fogged(col,vP),1.);
#ifdef DBG
  o=vec4(any(isnan(nn))?1.:0.,any(isnan(vol(vP,gn).e))?1.:0.,any(isnan(alb))||any(isnan(vec2(rg,ao)))?1.:0.,1.);
#endif
}`;

export function townMaterial(o = {}) {
  const defines = { TAPS: o.taps ?? 16 }; if (o.bones) defines.BONES = 1; for (const k of o.def ?? []) defines[k] = 1; // for measuring: NOSH, NOHOUSE, NOWEAR, NOTBN, FLAT, DBG
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines, side: o.side ?? THREE.FrontSide });
}
export function depthMaterial(o = {}) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: VERT, fragmentShader: 'precision lowp float; out vec4 o; void main(){ o=vec4(1.); }', defines: o.bones ? { BONES: 1, DEPTH: 1 } : { DEPTH: 1 }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
}
