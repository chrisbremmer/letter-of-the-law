// Sky bake and the screen-space chain: AO, wet reflections, lamplit mist, composite, bloom, grade.
import * as THREE from 'three';
import { SKYFN } from './shaders.js';

const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Pass {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  mat(fs, uniforms, defines = {}) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 vUv; layout(location=0) out vec4 o;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false }); }
  run(r, m, rt) { this.mesh.material = m; r.setRenderTarget(rt); r.render(this.scene, this.cam); }
}

const SKYBAKE = /* glsl */`
precision highp sampler3D; uniform sampler3D uN3; uniform vec3 uS; uniform float uNt; uniform vec4 uBand;
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(uN3,(i+f+.5)/32.).r; }
float fb(vec3 p,int o){ float s=0.,a=.5; for(int i=0;i<o;i++){ s+=a*n3(p); a*=.56; p=p*2.07+vec3(1.7,9.2,3.1); } return s*.86; }
float cover(vec3 d){ float az=atan(d.x,-d.z); float gap=exp(-pow((az-uBand.x)/uBand.y,2.)); return mix(.67,.34,gap*smoothstep(.62,.03,d.y)); }
float dens(vec3 p,float cv,int o){ float h=clamp((p.y-.9)/1.7,0.,1.); vec3 q=p*vec3(.42,.6,.42); q+=.6*vec3(n3(q*.7+4.),0.,n3(q*.7+11.)); float f=fb(q*2.5,o); float sh=smoothstep(0.,.16,h)*smoothstep(1.,.45,h); return max(0.,f*1.14+.08-(1.-cv)-.34*(1.-sh)-(o>4?.07*n3(q*9.):.03))*8.5; }
void main(){ float u=vUv.x*2.-1.; float a=u/(3.-2.*abs(u)); float az=a*3.14159265, el=vUv.y*vUv.y*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); float mu=dot(d,uS), y=max(d.y,0.);
  float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(uS.xz)); float gapA=exp(-pow((az-uBand.x)/uBand.y,2.)); vec3 zen,hor,sunC;
  if(uNt<.5){ zen=vec3(.07,.13,.20); hor=mix(vec3(.17,.245,.30),vec3(.92,.95,.86),gapA*gapA); sunC=vec3(1.,.87,.70)*2.05; } else { zen=vec3(.006,.013,.030); hor=mix(vec3(.018,.034,.055),vec3(.05,.085,.115),gapA); sunC=vec3(.42,.6,.85)*.42; }
  vec3 c=mix(hor,zen,1.-exp(-y*5.5)); c+=sunC*(.10*pow(max(mu,0.),8.)+.5*pow(max(mu,0.),90.)); if(uNt>.5){ vec2 g=vec2(az*140.,el*140.); vec2 id=floor(g); float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453); c+=step(.994,h)*smoothstep(.35,.0,length(fract(g)-.5))*vec3(.5,.6,.75)*h; c+=vec3(.9,.95,1.)*1.6*smoothstep(.99955,.99972,mu); }
  // march a slab of storm cloud
  float cv=cover(d); float yy=d.y+.055; float t0=.9/yy, t1=2.6/yy; t1=min(t1,t0+9.); float T=1.; vec3 L=vec3(0.); int N=44; float dt=(t1-t0)/float(N); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 dd=vec3(d.x,yy,d.z);
  float ph=mix(.55+.45*mu*mu,2.4*pow(max(mu,0.),6.)+.6,.5);
  if(t0<40.) for(int i=0;i<N;i++){ vec3 p=dd*(t0+(float(i)+j)*dt); p.xz+=vec2(3.7,1.2); float q=dens(p,cv,6); if(q>.002){ float s=0.; for(int k=1;k<=5;k++) s+=dens(p+uS*.13*float(k*k)*.6,cv,3)*.13*float(k)*1.1; float bt=exp(-s*1.9)+.10*exp(-s*.35); float hh=clamp((p.y-.9)/1.7,0.,1.); vec3 am=uNt<.5?mix(vec3(.040,.058,.074),vec3(.17,.225,.27),hh):mix(vec3(.008,.014,.022),vec3(.016,.028,.044),hh); am+=(uNt<.5?vec3(.26,.235,.18):vec3(.012,.02,.027))*gapA*(1.-hh)*.7; vec3 e=sunC*bt*ph*.62+am; float at=exp(-q*dt*2.2); L+=T*(1.-at)*e; T*=at; if(T<.01) break; } }
  float far=smoothstep(12.,34.,t0); L=mix(L,hor*(1.-T),far*.85); c=c*T+L;
  // rain curtains hanging off the cloud base, slanted by the wind
  float cur=fb(vec3(d.x*7.+y*2.2,y*.5,d.z*7.),4)*fb(vec3(d.x*2.1+4.,1.,d.z*2.1),3); float cu=smoothstep(.17,.36,cur)*smoothstep(.34,.03,y)*(1.-gapA*.7); c=mix(c,(uNt<.5?vec3(.15,.20,.235):vec3(.012,.021,.032)),cu*.62);
  o=vec4(max(c,0.),1.); }`;
export function bakeSky(renderer, pass, n3, sun, night, w, h, band) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: true });
  const m = pass.mat(SKYBAKE, { uN3: { value: n3 }, uS: { value: sun.clone() }, uNt: { value: night ? 1 : 0 }, uBand: { value: new THREE.Vector4(...band) } }); pass.run(renderer, m, rt); m.dispose(); return rt.texture;
}

const RECON = /* glsl */`uniform sampler2D tDepth, tInfo, tColor; uniform mat4 uIP, uP, uIV, uV; uniform vec2 uRes; uniform vec3 uCam;
vec3 vpos(vec2 u,float z){ vec4 p=uIP*vec4(u*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
vec3 unoct(vec2 e){ e=e*2.-1.; vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); float t=max(-n.y,0.); n.x+=n.x>=0.?-t:t; n.z+=n.z>=0.?-t:t; return normalize(n); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lz(float z){ return -uP[3][2]/(z*2.-1.+uP[2][2]); }
`;
const AO = RECON + /* glsl */`uniform float uRad; void main(){ float z=texture(tDepth,vUv).r; if(z>=1.){ o=vec4(1.); return; } vec3 P=vpos(vUv,z), N=normalize(mat3(uV)*unoct(texture(tInfo,vUv).xy)); vec3 Ng=normalize(cross(dFdx(P),dFdy(P))); N=normalize(mix(N,Ng,.6)); float a=ign(gl_FragCoord.xy)*6.2832; float R=uRad; float rp=R*uP[1][1]*.5/-P.z; rp=min(rp,.16); float s=0.; for(int i=0;i<TAPS;i++){ float f=(float(i)+.5)/float(TAPS); float r=f*rp; float t=a+float(i)*2.39996; vec2 u=vUv+vec2(cos(t)*uRes.y/uRes.x,sin(t))*r; vec3 Q=vpos(u,texture(tDepth,u).r)-P; float d2=dot(Q,Q); float w=max(0.,1.-d2/(R*R*1.6)); s+=max(0.,dot(N,Q)*inversesqrt(d2+1e-4)-.09)*w; } float k=clamp(1.-s*2.3/float(TAPS),0.,1.); o=vec4(k,-P.z/400.,0.,1.); }`;
const AOBLUR = /* glsl */`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 c=texture(tA,vUv); float s=0.,w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec4 q=texture(tA,vUv+(vec2(x,y)+.5)*uPx); float k=max(.001,1.-abs(q.g-c.g)*260./(1.+c.g*30.)); s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`;
const SSR = RECON + /* glsl */`void main(){ o=vec4(0.); float z=texture(tDepth,vUv).r; if(z>=1.) return; vec4 I=texture(tInfo,vUv); if(I.z<.015) return; vec3 P=vpos(vUv,z), N=normalize(mat3(uV)*unoct(I.xy)); vec3 V=normalize(P); vec3 R=reflect(V,N); if(R.z>.85) return; float j=ign(gl_FragCoord.xy); vec3 up=mat3(uV)*vec3(0,1,0); if(dot(R,up)<.02) R=normalize(R+up*(.04-dot(R,up)));
  float t=.12+.004*-P.z, st=.22+.006*-P.z; vec3 q; float pt=t; bool hit=false; vec2 hu=vec2(0.); t+=st*j; for(int i=0;i<STEPS;i++){ q=P+N*.05+R*t; if(q.z>-.5) return; vec4 c=uP*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return; float sz=-lz(texture(tDepth,u).r), dz=-q.z-sz; if(dz<0.) dz=dz; float d=(-q.z)-(-lz(texture(tDepth,u).r)); if(d>.0&&d<st*1.4+.35){ hit=true; hu=u; break; } pt=t; st*=GROW; t+=st; }
  if(!hit) return; float a=pt,b=t; for(int i=0;i<4;i++){ float m=(a+b)*.5; q=P+N*.05+R*m; vec4 c=uP*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5; if((-q.z)-(-lz(texture(tDepth,u).r))>0.){ b=m; hu=u; } else a=m; }
  vec2 e=smoothstep(vec2(0.),vec2(.06),hu)*smoothstep(vec2(1.),vec2(.94),hu); vec3 col=min(texture(tColor,hu).rgb,vec3(9.)); o=vec4(col,e.x*e.y*smoothstep(120.,70.,b)); }`;
// mist lit by the lamps, sun shafts between the roofs, the lighthouse beam
const MIST = RECON + /* glsl */`precision highp sampler3D; precision highp sampler2DShadow; uniform sampler3D uVolC, uN3; uniform vec3 uVolMin,uVolSize,uSun,uSunCol,uAmb,uLampK; uniform sampler2DShadow uShS; uniform mat4 uShM; uniform float uTime,uNight,uDens; uniform vec4 uBeam;
void main(){ float z=texture(tDepth,vUv).r; vec3 P=vpos(vUv,min(z,.99999)); float L=length(P); vec3 d=mat3(uIV)*(P/L); vec3 c=uCam; vec3 b0=(uVolMin-c)/d, b1=(uVolMin+uVolSize-c)/d; vec3 mn=min(b0,b1),mx=max(b0,b1); float t0=max(max(mn.x,mn.y),max(mn.z,0.)), t1=min(min(mx.x,mx.y),min(mx.z,L)); vec3 s=vec3(0.); float T=1.; if(t1>t0){ float dt=(t1-t0)/float(STEPS); float j=ign(gl_FragCoord.xy); float ph=.35+.9*pow(max(dot(d,uSun),0.),5.); for(int i=0;i<STEPS;i++){ vec3 p=c+d*(t0+(float(i)+j)*dt); vec3 q=(p-uVolMin)/uVolSize; vec3 l=texture(uVolC,q).rgb; l*=l*4.; float n=texture(uN3,p*vec3(.0045,.011,.0045)+uTime*vec3(.0016,0.,.0007)).r*.6+texture(uN3,p*vec3(.013,.03,.013)-uTime*.002).g*.4; float den=uDens*mix(.42,1.,smoothstep(8.,28.,uCam.y))*(.35+1.3*smoothstep(.35,.65,n))*exp(-max(p.y-1.,0.)*.085); vec3 sp=(uShM*vec4(p,1.)).xyz; float sh=texture(uShS,vec3(sp.xy,sp.z-.001)); vec3 e=l*uLampK*.62+uSunCol*sh*ph*mix(.035,.10,uNight)+uAmb*mix(.42,.30,uNight); float a=exp(-den*dt); s+=T*(1.-a)*e; T*=a; } }
  // beam: distance of the ray to a sweeping cone
  if(uNight>.01){ vec3 bd=vec3(sin(uBeam.w),-.012,cos(uBeam.w)), o0=uBeam.xyz-c; float dd=dot(d,bd), a=dot(o0,d), b=dot(o0,bd), den=max(1.-dd*dd,1e-4); float sb=(dd*a-b)/den; float sc=(a-dd*b)/den; for(int k=0;k<2;k++){ float sg=k==0?1.:-1.; float bb=clamp(sg>0.?sb:-sb,0.,260.); vec3 q=uBeam.xyz+bd*sg*bb; float ta=clamp(dot(q-c,d),0.,L); float ds=length(c+d*ta-q); float r=.45+bb*.030; s+=vec3(1.,.84,.58)*.26*uNight*exp(-ds*ds/(r*r))*exp(-bb*.013)/(1.+bb*.02)*smoothstep(0.,2.,bb); } }
  o=vec4(s,T); }`;
const MBLUR = `uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 s=vec4(0.); for(int y=0;y<4;y++)for(int x=0;x<4;x++) s+=texture(tA,vUv+(vec2(x,y)-1.5)*uPx); o=s/16.; }`;
const COMP = RECON + SKYFN + /* glsl */`uniform sampler2D tAO, tSSR, tMist; uniform vec2 uHalf, uQuart; uniform vec4 uFog; uniform vec3 uFogA, uFogB; uniform float uRainAmt;
void main(){ float z=texture(tDepth,vUv).r; vec4 far=uIP*vec4(vUv*2.-1.,1.,1.); vec3 vd=normalize(far.xyz/far.w), d=mat3(uIV)*vd; vec3 c; vec4 m=vec4(0.); { vec2 o1=vec2(uQuart.x,0.)*.75,o2=vec2(0.,uQuart.y)*.75; m=(texture(tMist,vUv+o1)+texture(tMist,vUv-o1)+texture(tMist,vUv+o2)+texture(tMist,vUv-o2))*.25; }
  if(z>=1.){ vec3 s=sky(d,0.); float hz=smoothstep(.10,.0,d.y); c=mix(s,sky(normalize(vec3(d.x,.02,d.z)),5.),hz*.55); vec4 q=texture(tColor,vUv); c=mix(c,q.rgb,q.a); }
  else { vec3 P=vpos(vUv,z); float dist=length(P); vec3 wp=uCam+d*dist; c=texture(tColor,vUv).rgb; float ao=texture(tAO,vUv).r; float lum=dot(c,vec3(.3,.6,.1)); c*=mix(mix(vec3(.62,.66,.74)*ao,vec3(1.),ao),vec3(1.),smoothstep(1.2,3.,lum));
    vec4 I=texture(tInfo,vUv); if(I.z>.004){ vec3 N=unoct(I.xy), R=reflect(d,N); R.y=abs(R.y); vec3 e=sky(normalize(R),1.+I.w*5.5); vec2 px=uHalf*(.6+I.w*2.2); vec4 r=texture(tSSR,vUv)*2.; r+=texture(tSSR,vUv+px*vec2(1.,.6)); r+=texture(tSSR,vUv+px*vec2(-1.,.9)); r+=texture(tSSR,vUv+px*vec2(.5,-1.2)); r+=texture(tSSR,vUv+px*vec2(-.6,-1.)); r+=texture(tSSR,vUv+px*vec2(0.,2.1)); r+=texture(tSSR,vUv-px*vec2(0.,2.1)); r/=8.; c+=mix(e,r.rgb/max(r.a,.001),r.a)*I.z; }
    // air: thickens with distance and pools low
    float hgt=wp.y; float fd=1.-exp(-pow(max(dist-uFog.x,0.)*uFog.y,1.25)); float lowF=exp(-max(hgt,0.)*uFog.z); float fa=clamp(fd*mix(.66,1.,lowF),0.,1.); if(hgt<2.&&dist>140.) fa=min(fa,mix(.95,.52,smoothstep(140.,420.,dist))); vec3 fc=sky(normalize(vec3(d.x,.035,d.z)),5.5); fc=mix(uFogA,fc,.8)*uFog.w; c=mix(c,fc,fa); }
  c=c*mix(1.,m.a,1.)+m.rgb; o=vec4(max(c,0.),1.); }`;
const DOWN = /* glsl */`uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst; void main(){ vec2 p=uPx; vec3 a=texture(tA,vUv).rgb, b=texture(tA,vUv+p*vec2(-1.,-1.)).rgb,c=texture(tA,vUv+p*vec2(1.,-1.)).rgb,d=texture(tA,vUv+p*vec2(-1.,1.)).rgb,e=texture(tA,vUv+p*vec2(1.,1.)).rgb; if(uFirst>.5){ b/=1.+max(b.r,b.g); c/=1.+max(c.r,c.g); d/=1.+max(d.r,d.g); e/=1.+max(e.r,e.g); a/=1.+max(a.r,a.g); vec3 s=(b+c+d+e+a*2.)/6.; s/=max(1.-max(s.r,s.g),.04); o=vec4(s,1.); return; } o=vec4((b+c+d+e)*.2+a*.2,1.); }`;
const UP = /* glsl */`uniform sampler2D tA,tB; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=vec3(0.); s+=texture(tA,vUv+uPx*vec2(-1.,-1.)).rgb+texture(tA,vUv+uPx*vec2(1.,-1.)).rgb+texture(tA,vUv+uPx*vec2(-1.,1.)).rgb+texture(tA,vUv+uPx).rgb; s+=2.*(texture(tA,vUv+vec2(uPx.x,0.)).rgb+texture(tA,vUv-vec2(uPx.x,0.)).rgb+texture(tA,vUv+vec2(0.,uPx.y)).rgb+texture(tA,vUv-vec2(0.,uPx.y)).rgb); s+=4.*texture(tA,vUv).rgb; o=vec4(mix(texture(tB,vUv).rgb,s/16.,uK),1.); }`;
const FINAL = RECON + /* glsl */`uniform sampler2D tC,tBl,tHalf; uniform float uExp,uNight,uTime,uDof,uFocus,uBloom; 
vec3 filmic(vec3 x){ x=max(vec3(0.),x); vec3 a=x*(2.43*x+.06), b=x*(2.36*x+.62)+.14; return a/b; }
void main(){ vec2 px=1./uRes; vec3 c=texture(tC,vUv).rgb; vec3 n=(texture(tC,vUv+vec2(px.x,0.)).rgb+texture(tC,vUv-vec2(px.x,0.)).rgb+texture(tC,vUv+vec2(0.,px.y)).rgb+texture(tC,vUv-vec2(0.,px.y)).rgb)*.25; vec3 sh=clamp(c+(c-n)*.22,min(c,n)*.7,max(c,n)*1.25+.001); c=sh;
  if(uDof>0.){ float z=-lz(texture(tDepth,vUv).r); float co=clamp((abs(z-uFocus)-uFocus*.45)/(uFocus*1.6),0.,1.)*uDof; vec3 b=texture(tHalf,vUv).rgb; c=mix(c,b,smoothstep(.05,.9,co)*.9); }
  vec3 bl=texture(tBl,vUv).rgb; c=mix(c,bl,uBloom); c*=uExp;
  // grade: teal ink in the shadows, amber held for the lights
  float l=dot(c,vec3(.2126,.7152,.0722)); vec3 sTint=mix(vec3(.90,1.02,1.08),vec3(.80,1.0,1.17),uNight); c*=mix(sTint,vec3(1.035,1.0,.955),smoothstep(.02,.75,l)); c=mix(vec3(l),c,mix(1.13,1.10,uNight)); c=filmic(c); vec2 q=vUv-.5; c*=1.-dot(q,q)*mix(.42,.6,uNight); c=pow(c,vec3(1./2.2)*mix(1.0,.97,uNight)); c+=(ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.012; o=vec4(c,1.); }`;

export class Post {
  constructor(renderer, q, U, n3) {
    this.r = renderer; this.q = q; this.p = new Pass(); this.U = U; const p = this.p, v = (x) => ({ value: x });
    this.C = { tDepth: v(null), tInfo: v(null), tColor: v(null), uIP: v(new THREE.Matrix4()), uP: v(new THREE.Matrix4()), uIV: v(new THREE.Matrix4()), uV: v(new THREE.Matrix4()), uRes: v(new THREE.Vector2()), uCam: U.uCam };
    const C = this.C, sk = { uSkyA: U.uSkyA, uSkyB: U.uSkyB, uNight: U.uNight, uSkyRot: U.uSkyRot };
    this.ao = p.mat(AO, { ...C, uRad: v(1.5) }, { TAPS: q.ao }); this.aob = p.mat(AOBLUR, { tA: v(null), uPx: v(new THREE.Vector2()) });
    this.ssr = p.mat(SSR, { ...C }, { STEPS: q.ssr, GROW: q.grow });
    this.mist = p.mat(MIST, { ...C, uVolC: U.uVolC, uN3: v(n3), uVolMin: U.uVolMin, uVolSize: U.uVolSize, uSun: U.uSun, uSunCol: U.uSunCol, uAmb: U.uAmbHor, uLampK: U.uLampK, uShS: U.uShS, uShM: U.uShM, uTime: U.uTime, uNight: U.uNight, uDens: v(0.004), uBeam: U.uBeam }, { STEPS: q.mist });
    this.mbl = p.mat(MBLUR, { tA: v(null), uPx: v(new THREE.Vector2()) }); this.comp = p.mat(COMP, { ...C, ...sk, tAO: v(null), tSSR: v(null), tMist: v(null), uHalf: v(new THREE.Vector2()), uQuart: v(new THREE.Vector2()), uFog: v(new THREE.Vector4(70, 0.0016, 0.02, 1)), uFogA: v(new THREE.Vector3()), uFogB: v(new THREE.Vector3()), uRainAmt: v(1) });
    this.down = p.mat(DOWN, { tA: v(null), uPx: v(new THREE.Vector2()), uFirst: v(0) }); this.up = p.mat(UP, { tA: v(null), tB: v(null), uPx: v(new THREE.Vector2()), uK: v(0.6) });
    this.fin = p.mat(FINAL, { ...C, tC: v(null), tBl: v(null), tHalf: v(null), uExp: v(1), uNight: U.uNight, uTime: U.uTime, uDof: v(0), uFocus: v(14), uBloom: v(0.08) });
  }
  size(w, h) {
    for (const k of ['main', 'aoA', 'aoB', 'sr', 'mi', 'mi2', 'cp']) this[k]?.dispose(); this.mip?.forEach((m) => m.dispose()); this.mup?.forEach((m) => m.dispose());
    const hf = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.main = hf(w, h, { count: 2, samples: this.q.msaa, depthBuffer: true, depthTexture: dt }); this.main.textures[1].minFilter = this.main.textures[1].magFilter = THREE.NearestFilter;
    const a = { type: THREE.UnsignedByteType }; void a; this.aoA = hf(w / 2, h / 2); this.aoB = hf(w / 2, h / 2); const ss = this.q.ssrScale; this.sr = hf(w * ss, h * ss); this.mi = hf(w / 4, h / 4); this.mi2 = hf(w / 4, h / 4); this.cp = hf(w, h); this.mip = []; this.mup = []; for (let i = 1; i <= 6; i++) { this.mip.push(hf(w >> i, h >> i)); if (i < 6) this.mup.push(hf(w >> i, h >> i)); }
    this.w = w; this.h = h; const C = this.C; C.tDepth.value = dt; C.tInfo.value = this.main.textures[1]; C.tColor.value = this.main.textures[0]; C.uRes.value.set(w, h);
  }
  render(cam, target = null) {
    const { r, p, C } = this; C.uIP.value.copy(cam.projectionMatrixInverse); C.uP.value.copy(cam.projectionMatrix); C.uIV.value.copy(cam.matrixWorld); C.uV.value.copy(cam.matrixWorldInverse);
    p.run(r, this.ao, this.aoA); this.aob.uniforms.tA.value = this.aoA.texture; this.aob.uniforms.uPx.value.set(1 / this.aoA.width, 1 / this.aoA.height); p.run(r, this.aob, this.aoB);
    p.run(r, this.ssr, this.sr); p.run(r, this.mist, this.mi); this.mbl.uniforms.tA.value = this.mi.texture; this.mbl.uniforms.uPx.value.set(1 / this.mi.width, 1 / this.mi.height); p.run(r, this.mbl, this.mi2);
    const u = this.comp.uniforms; u.tAO.value = this.aoB.texture; u.tSSR.value = this.sr.texture; u.tMist.value = this.mi2.texture; u.uHalf.value.set(1 / this.sr.width, 1 / this.sr.height); u.uQuart.value.set(1 / this.mi.width, 1 / this.mi.height); p.run(r, this.comp, this.cp);
    let src = this.cp; this.mip.forEach((m, i) => { const d = this.down.uniforms; d.tA.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; p.run(r, this.down, m); src = m; });
    for (let i = this.mup.length - 1; i >= 0; i--) { const d = this.up.uniforms; d.tA.value = src.texture; d.tB.value = this.mip[i].texture; d.uPx.value.set(1 / src.width, 1 / src.height); p.run(r, this.up, this.mup[i]); src = this.mup[i]; }
    const f = this.fin.uniforms; f.tC.value = this.cp.texture; f.tBl.value = this.mup[0].texture; f.tHalf.value = this.mup[1].texture; p.run(r, this.fin, target);
  }
}
