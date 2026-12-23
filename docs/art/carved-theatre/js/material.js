// One physically based "workshop" shader: painted wood, raw timber, brass, felt, linen, glass, lit by one
// stage lamp with a contact-hardening shadow plus a baked irradiance volume (sky, bounce, every lantern).
import * as THREE from 'three';

export const U = {
  tA: { value: null }, tN: { value: null }, tShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowRes: { value: 4096 }, uPen: { value: 1 },
  uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyCol: { value: new THREE.Color() }, uRimDir: { value: new THREE.Vector3(0.4, 0.5, -0.8).normalize() }, uRimCol: { value: new THREE.Color() }, uPool: { value: new THREE.Vector4(0, 0, 34, 0.4) },
  tVA0: { value: null }, tVB0: { value: null }, tVA1: { value: null }, tVB1: { value: null }, uMix: { value: 0 }, uAmb: { value: 1 }, uAmbN: { value: 1 },
  uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3() }, uVox: { value: 0.4 },
  uTime: { value: 0 }, uNight: { value: 0 }, uWin: { value: 0 }, uSky: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() }, uFoot: { value: new THREE.Color() }, uFog: { value: new THREE.Vector4(0, 0, 0, 0) },
  tBones: { value: null }, tSdf: { value: null }, uSdf: { value: new THREE.Vector4() }, uGrainNoise: { value: 0 },
};

export const LIGHT = /* glsl */`
uniform highp sampler2DArray tA, tN; uniform highp sampler2D tShadow; uniform highp sampler3D tVA0, tVB0, tVA1, tVB1;
uniform mat4 uShadowMat; uniform float uShadowRes, uPen, uMix, uAmb, uAmbN, uVox, uTime, uNight, uWin; uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uVolMin, uVolSize, uSky, uFloor, uFoot, cameraPosition; uniform vec4 uPool, uFog;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
const mat2 GA=mat2(-.73737,.67549,-.67549,-.73737);
float shadow(vec3 wp, vec3 n){
#ifdef NOSH
  return 1.;
#endif

  float nl=dot(n,uKeyDir); vec4 q=uShadowMat*vec4(wp+n*(.03+.085*(1.-abs(nl))),1.); vec3 s=q.xyz; if(any(lessThan(s,vec3(.001)))||any(greaterThan(s,vec3(.999)))) return 1.;
  float a=ign(gl_FragCoord.xy)*6.2832; vec2 g=vec2(cos(a),sin(a)); float z=s.z-.0004; float br=9./uShadowRes*uPen, b=0.,c=0.;
  for(int i=0;i<8;i++){ g=GA*g; float d=textureLod(tShadow,s.xy+g*(sqrt((float(i)+.5)*.125)*br*2.),0.).r; if(d<z){ b+=d; c+=1.; } }
  if(c<.5) return 1.; float pr=clamp((z-b/c)*.080*uPen,1.1/uShadowRes,11./uShadowRes*uPen); float v=0.;
  for(int i=0;i<TAPS;i++){ g=GA*g; v+=step(z,textureLod(tShadow,s.xy+g*(sqrt((float(i)+.5)/float(TAPS))*pr),0.).r); } return v/float(TAPS); }
struct Vol{ vec3 e; vec3 d; float sky; };
Vol vol(vec3 p, vec3 n){ vec3 q=(p+n*uVox*1.05-uVolMin)/uVolSize; vec4 a=vec4(0.),b=vec4(0.); if(uMix<1.){ a+=textureLod(tVA0,q,0.)*(1.-uMix); b+=textureLod(tVB0,q,0.)*(1.-uMix);} if(uMix>0.){ a+=textureLod(tVA1,q,0.)*uMix; b+=textureLod(tVB1,q,0.)*uMix; }
  Vol v; v.d=b.xyz; v.sky=a.a; v.e=a.rgb*max(.08,1.+1.75*dot(b.xyz,n)); return v; }
vec3 gK=vec3(0.),gA=vec3(0.);
float pool(vec3 p){ if(p.z<-21.) return 1.; float d=length((p.xz-uPool.xy)*vec2(1.,1.25)); return mix(uPool.w,1.,1.-smoothstep(uPool.z*.45,uPool.z,d)); }
float D(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
float Vis(float nl,float nv,float a){ float k=a*.5+.0; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 Fr(vec3 f0,float vh){ return f0+(1.-f0)*pow(clamp(1.-vh,0.,1.),5.); }
// the unseen theatre: dark house, painted sky, rows of batten lamps, glowing footlights
vec3 house(vec3 r,float rg){
#ifdef NOHOUSE
  return uSky;
#endif
 float up=r.y*.5+.5; vec3 c=mix(uFloor,uSky,smoothstep(.25,.9,up)); float w=mix(90.,2.5,sqrt(rg)); float e=mix(6.,.8,sqrt(rg));
  c+=uKeyCol*.30*e*pow(max(dot(r,normalize(uKeyDir+vec3(.35,.1,.3))),0.),w); c+=uKeyCol*.12*e*pow(max(dot(r,normalize(vec3(.7,.55,.5))),0.),w); c+=uRimCol*.5*e*pow(max(dot(r,uRimDir),0.),w);
  float az=atan(r.x,r.z); float st=.5+.5*sin(az*3.+1.2)*sin(az*7.+r.y*2.5); c*=mix(mix(.25,2.1,smoothstep(.35,.75,st)),1.,smoothstep(.1,.8,rg)); c*=mix(.45+.9*smoothstep(-.05,.25,abs(r.y-.12)),1.,rg);
  float bat=exp(-pow((r.y-.62)*mix(14.,2.5,rg),2.))*smoothstep(-.2,.6,r.z); c+=uKeyCol*.10*bat; c+=uFoot*pow(max(dot(r,normalize(vec3(0.,-.12,1.))),0.),mix(14.,2.,rg)); return c; }
vec3 lit(vec3 wp, vec3 gn, vec3 n, vec3 v, vec3 alb, float rg, float mt, float ao, float sheen, out vec3 spc){
  vec3 f0=mix(vec3(.04),alb,mt), dif=alb*(1.-mt); float nv=clamp(dot(n,v),.02,1.), a=max(rg*rg,.012); Vol q=vol(wp,gn); q.e*=max(.25,1.+.9*dot(q.d,n-gn));
  float nl=dot(n,uKeyDir), gl=dot(gn,uKeyDir); float wrap=sheen*.25; float sh=(gl>-wrap&&nl>-wrap)?shadow(wp,gn):0.; float pl=pool(wp);
  vec3 h=normalize(uKeyDir+v); float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.); vec3 K=uKeyCol*sh*pl; gK=K; float NL=clamp((nl+wrap)/(1.+wrap),0.,1.);
  vec3 F=Fr(f0,vh); vec3 o=K*NL*dif; spc=K*max(nl,0.)*F*min(D(nh,max(a,.02))*Vis(max(nl,.01),nv,a),18.);
  float rl=max(dot(n,uRimDir),0.)*q.sky; vec3 hr=normalize(uRimDir+v); o+=uRimCol*rl*dif*.8; spc+=uRimCol*rl*Fr(f0,max(dot(v,hr),0.))*min(D(max(dot(n,hr),0.),max(a,.03))*Vis(rl+.01,nv,a),8.);
  float A=mix(uAmb,uAmbN,uMix); vec3 amb=q.e*A*ao; gA=amb; o+=amb*dif;
  vec3 r=reflect(-v,n); vec3 fe=f0+(max(vec3(1.-rg),f0)-f0)*pow(1.-nv,5.); float occ=clamp(.15+q.sky*1.1,0.,1.)*ao; vec3 g=q.e*A*.55; // local glow
  vec3 dl=q.d/(length(q.d)+1e-3); vec3 hv=normalize(dl+v); float ld=length(q.d); spc+=q.e*A*ld*Fr(f0,max(dot(v,hv),0.))*min(D(max(dot(n,hv),0.),max(a,.06))*.25*max(dot(n,dl),0.),5.)*uMix;
  spc+=(house(r,rg)*occ+g*mix(.4,1.,mt))*fe*mix(1.,.6,rg);
  o+=sheen*(amb+K*max(nl,0.)*.35)*pow(1.-nv,2.5)*mix(alb,vec3(1.),.25)*1.3; return o; }
vec3 fogged(vec3 c, vec3 wp){ float d=length(wp-cameraPosition); float f=1.-exp(-max(0.,d-uFog.w)*.012); return mix(c,uFog.rgb,f); }
`;

const VERT = /* glsl */`precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; in vec4 normal, aCol, aRect, aMat; in vec3 aUv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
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
  vP=p.xyz; vN=n; vCol=aCol; vRect=aRect; vUv=aUv; vMat=aMat; gl_Position=projectionMatrix*viewMatrix*p; }`;

const FRAG = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
in vec3 vP; in vec3 vN; in vec4 vCol; in vec4 vRect; in vec3 vUv; flat in vec4 vMat; out vec4 o;
${LIGHT}
mat3 tbn(vec3 N,vec3 p,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 x=cross(b,N),y=cross(N,a); vec3 T=x*c.x+y*d.x,B=x*c.y+y*d.y; float i=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*i,B*i,N); }
float h11(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  int L=int(vMat.z+.5); float rough=vMat.x/255.,metal=vMat.y/255.,wear=vMat.w/255.; vec3 base=vCol.rgb*vCol.rgb; vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N;
  vec3 spc; vec3 col; vec3 gn=N;
  if(L==16){ // window glass, lit from inside at night
    vec2 q=vRect.xy/vRect.zw; float sd=vUv.z; float on=step(h11(sd*7.3+1.),.80)*uWin; vec3 warm=mix(vec3(1.,.50,.16),vec3(1.,.70,.32),h11(sd*3.1)); float lamp=exp(-3.2*length((q-vec2(.35+.3*h11(sd*5.),.62))*vec2(1.,1.2))); float curtain=smoothstep(.0,.05,abs(q.x-.5)-.30-.06*sin(q.y*9.+sd*20.))*step(.35,h11(sd*9.7));
    float person=step(.80,h11(sd*11.3))*smoothstep(.03,.0,min(length((q-vec2(.55,.52))*vec2(1.,1.1))-.12,max(abs(q.x-.55)-.2,q.y-.36)));
    vec3 g=warm*(.35+2.1*lamp)*mix(1.,.45,curtain)*mix(1.,.12,person)*(.94+.06*sin(uTime*(5.+sd*4.)+sd*50.));
    vec3 alb=mix(vec3(.035,.055,.07),vec3(.16,.13,.11),curtain); alb+=.05*smoothstep(.3,.9,q.y); vec3 d=lit(vP,gn,normalize(N+vec3(h11(sd)-.5,h11(sd+.3)-.5,0.)*.06),V,alb,.12,0.,1.,0.,spc); col=d+spc+g*on*2.3; o=vec4(fogged(col,vP),1.); return; }
  if(L==17){ float f=.92+.08*sin(uTime*9.+vUv.z*40.)*sin(uTime*5.3+vUv.z*17.); float fr=pow(max(dot(N,V),0.),1.3); vec3 d=lit(vP,gn,N,V,base*.5,.2,0.,1.,0.,spc); col=d+spc+base*mix(vec3(1.),vec3(1.,.86,.62),fr)*uWin*f*(2.2+4.5*fr); o=vec4(fogged(col,vP),1.); return; }
  if(L==18){ float e=0.; vec3 n=N; float g=texture(tA,vec3(vUv.xy*.33,0.)).a; col=lit(vP,gn,n,V,base*(.95+.1*g),rough,0.,1.,.12,spc); o=vec4(fogged(col+spc,vP),1.); return; }
  int T=L==19?3:L; float sc=T==3?.5:T==4?.62:T==0?.36:T==7||T==9?.30:T==6?.30:T==8?.36:.36; 
#ifdef BONES
  if(T==4) sc*=2.6; else if(T<2) sc*=1.7;
#endif
  vec2 uv=vUv.xy*sc;
  vec4 a=texture(tA,vec3(uv,float(T))),n=texture(tN,vec3(uv,float(T))); vec3 alb=base*a.rgb*1.25; float rg=clamp(rough+(n.b-.5)*.45,.08,1.),ao=n.a; vec2 nm=n.xy*2.-1.;
#ifdef FLAT
  o=vec4(alb,1.); return;
#endif
  // broad hand-mixed colour drift
  float drift=texture(tA,vec3(vP.xz*.021+vP.y*.017,3.)).a; alb*=.90+.36*(drift-.28);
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
 float ns=T==5?.35:T==3?.7:1.; vec3 nn=normalize(M*vec3(nm*ns,max(.2,sqrt(max(0.,1.-dot(nm,nm)*ns)))));
  if(T==5){ alb=mix(alb,alb*vec3(.55,.42,.34),smoothstep(.5,.95,1.-a.r)); }
  float sheen=L==3?.8:L==19?1.6:L==4?.35:0.; if(L==19){ alb*=.75; }
  col=lit(vP,gn,nn,V,alb,rg,metal,ao,sheen,spc); col+=spc;
#ifdef BACKLIT
  col+=vec3(0.);
#endif
  o=vec4(fogged(col,vP),1.);
#ifdef DBG
  o=vec4(any(isnan(nn))?1.:0.,any(isnan(vol(vP,gn).e))?1.:0.,any(isnan(alb))||any(isnan(vec2(rg,ao)))?1.:0.,1.);
#endif
}`;

export function townMaterial(o = {}) {
  const defines = { TAPS: o.taps ?? 16 }; if (o.bones) defines.BONES = 1; if (new URLSearchParams(location.search).has('dbg')) defines.DBG = 1;
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines, side: o.side ?? THREE.FrontSide });
}
export function depthMaterial(o = {}) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: VERT, fragmentShader: 'precision lowp float; out vec4 o; void main(){ o=vec4(1.); }', defines: o.bones ? { BONES: 1 } : {}, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
}
