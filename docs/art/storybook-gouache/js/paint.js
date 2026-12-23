// The paint: a tileable atlas of brush strokes, and the shader every surface shares.
// Strokes live on the surfaces (world space), so paint never slides over the picture.
import * as THREE from 'three';
import { rng } from './util.js';

export const DOMAIN = 136, CENTER = [0, -4]; // square metres covered by the top-down maps

// --- brush atlas: R tone, G hue, B bristle height, A spare random. One value per stroke. ---
export function makeBrushTexture(renderer, size = 1024) {
  const r = rng(77), pos = [], loc = [], rnd = [], idx = [];
  const N = 3400;
  for (let i = 0; i < N; i++) {
    const x = r(), y = r(), a = r.range(-0.3, 0.3), L = r.range(0.055, 0.12) * (i < 900 ? 1.35 : 1), W = L * r.range(0.16, 0.26), v = [r(), r(), r(), r()];
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      if (x + ox < -0.2 || x + ox > 1.2 || y + oy < -0.2 || y + oy > 1.2) continue;
      const b = pos.length / 3;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const px = sx * L, py = sy * W;
        pos.push((x + ox + px * Math.cos(a) - py * Math.sin(a)) * 2 - 1, (y + oy + px * Math.sin(a) + py * Math.cos(a)) * 2 - 1, 0);
        loc.push(sx, sy); rnd.push(...v);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('loc', new THREE.Float32BufferAttribute(loc, 2));
  g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 4));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'in vec2 loc; in vec4 rnd; out vec2 q; flat out vec4 r; void main(){ q=loc; r=rnd; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; in vec2 q; flat in vec4 r; out vec4 o;
      float h(float n){ return fract(sin(n*127.1+r.x*311.7)*43758.5); }
      float n1(float x){ float i=floor(x); return mix(h(i),h(i+1.),smoothstep(0.,1.,fract(x))); }
      void main(){
        float br=q.y*9.+sin(q.x*2.+r.y*6.)*.5; float n=n1(br), n2=n1(br*2.3+17.);
        float end=1.-.42*n*n-.10*n2, start=-1.+.16*n2;
        float side=.86+.14*n1(q.x*5.+3.);
        if(q.x>end||q.x<start||abs(q.y)>side) discard;
        float dry=smoothstep(.1,1.,q.x)*n2; if(dry>.62) discard;
        float ridge=.34+.42*n+.20*n2+.22*smoothstep(.55,.9,abs(q.y));
        o=vec4(r.x,r.y,ridge,r.z);
      }`,
  });
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  const s = new THREE.Scene(); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; s.add(mesh);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x808080, 0.5); renderer.clear(); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  g.dispose(); m.dispose();
  return rt.texture;
}

// Clumps of leaves for foliage cards. R tone, A mask. Four shapes in a 2x2 atlas.
export function makeLeafTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(5);
  const cell = S / 2;
  for (let k = 0; k < 4; k++) {
    const cx = (k % 2) * cell + cell / 2, cy = Math.floor(k / 2) * cell + cell / 2;
    x.save(); x.beginPath(); x.rect(cx - cell / 2 + 4, cy - cell / 2 + 4, cell - 8, cell - 8); x.clip();
    const n = [26, 34, 15, 46][k];
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * cell * 0.31, g = 90 + (i / n) * 130 + r.range(-24, 24), L = cell * [0.13, 0.1, 0.2, 0.075][k] * r.range(0.8, 1.25), W = L * [0.52, 0.55, 0.3, 0.75][k];
      x.save(); x.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d); x.rotate(k === 2 ? a : a * 0.4 + r.range(-0.6, 0.6) + 0.7);
      x.fillStyle = `rgb(${g | 0},${g | 0},${g | 0})`; x.beginPath(); x.ellipse(0, 0, L, W, 0, 0, 7); x.fill();
      x.fillStyle = `rgba(255,255,255,.16)`; x.beginPath(); x.ellipse(-L * 0.2, -W * 0.3, L * 0.55, W * 0.3, 0, 0, 7); x.fill();
      x.restore();
    }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 2; t.premultiplyAlpha = false; return t;
}

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
#define DOM ${DOMAIN.toFixed(1)}
#define CEN vec2(${CENTER[0].toFixed(1)}, ${CENTER[1].toFixed(1)})
uniform sampler2D tBrush, tHeight, tGround, tLamp, tPaint, tPave;
uniform sampler2DShadow tShS, tShD; uniform mat4 uShS, uShD;
uniform vec3 uSun, uSunCol, uShadeUp, uShadeSide, uShadeAdd, uBounce, uAo, uFog, uFogHi, uLampCol, uRim;
uniform float uNight, uTime, uPx, uLamp, uFogDen, uFogNear, uSoft;
float h11(float n){ return fract(sin(n*12.9898)*43758.5453); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 mapUV(vec2 xz){ return (xz-CEN)/DOM+.5; }
// Stroke lookup. Stroke size follows distance in octaves, so marks stay brush-sized in close and wide shots.
vec4 brush(vec2 uv, float wpp){
  float l=log2(clamp(wpp,.004,.6)*430.), i=floor(l), f=smoothstep(.25,.75,l-i), s=exp2(i);
  vec4 a=texture(tBrush,uv/s), b=texture(tBrush,uv/(s*2.)+.37);
  return mix(a,b,f);
}
float shTap(sampler2DShadow t, vec3 q){ return texture(t,q); }
float sunShadow(vec3 P){
  vec3 q=(uShS*vec4(P,1.)).xyz; float s=0.;
  vec2 o=vec2(uSoft,0.);
  s+=shTap(tShS,q+vec3(o.xy,0.)); s+=shTap(tShS,q-vec3(o.xy,0.)); s+=shTap(tShS,q+vec3(o.yx,0.)); s+=shTap(tShS,q-vec3(o.yx,0.));
  vec3 d=(uShD*vec4(P,1.)).xyz;
  return s*.25*shTap(tShD,d);
}
float skyOcc(vec3 P, vec3 N){
  vec2 u=mapUV(P.xz+N.xz*.35);
  float a=textureLod(tHeight,u,2.6).r-P.y, b=textureLod(tHeight,u,4.2).r-P.y, c=textureLod(tHeight,u,5.6).r-P.y;
  float o=clamp(a*.75,0.,1.)*.34+clamp(b*.42,0.,1.)*.36+clamp(c*.22,0.,1.)*.42;
  return clamp(1.-o,0.,1.);
}
vec3 lampLight(vec3 P, vec3 N){
  vec4 l=texture(tLamp,mapUV(P.xz+N.xz*.7)); float g=texture(tGround,mapUV(P.xz)).r, h=P.y-g;
  float fall=exp(-max(0.,h-2.6)*.42);
  vec3 q=l.rgb/(1.+.28*l.rgb); return q*fall*(.62+.38*max(N.y,0.)+.25*step(.05,1.-abs(N.y)));
}
// Cloud shade that keeps the square and the court in the light and rests the corners.
float cloud(vec2 p){ float n=sin(p.x*.047+uTime*.05+1.7*sin(p.y*.031))*.5+sin(p.y*.063+p.x*.021-uTime*.04)*.5; float bias=1.05-length((p-vec2(3.,-8.))/vec2(47.,42.)); return mix(mix(.42,.75,uNight),1.,smoothstep(-.22,.24,n*.42+bias)); }
vec3 sat(vec3 c, float s){ float l=dot(c,vec3(.3,.59,.11)); return mix(vec3(l),c,s); }
// Painter's light: opaque light and shadow mixtures with a hot half-tone where they meet.
vec3 paintLight(vec3 A, vec3 P, vec3 N, vec4 b, float wpp, float wrap){
  float j=b.r-.5;
  float ndl=dot(N,uSun);
  vec3 Ps=P+N*(.05+wpp*.5)+(vec3(b.g,b.a,b.r)-.5)*wpp*6.;
  float sh=sunShadow(Ps); sh=smoothstep(.22,.78,sh*cloud(P.xz)+j*.22);
  float k=smoothstep(-.05-wrap,.26,ndl+j*.3)*sh;
  float occ=skyOcc(P,N); occ=clamp(occ+j*.16*(1.-occ)*2.,0.,1.);
  vec3 shade=mix(uShadeSide,uShadeUp,clamp(N.y*.6+.4,0.,1.));
  vec3 dark=A*shade+uShadeAdd*(.55+.45*occ);
  float low=texture(tGround,mapUV(P.xz)).r;
  dark+=A*uBounce*(1.-max(N.y,0.))*exp(-max(P.y-low,0.)*.28)*(.4+.6*occ);
  dark=mix(dark*uAo,dark,occ);
  vec3 lit=A*uSunCol*(.90+.16*clamp(ndl,0.,1.)); lit=mix(lit*mix(uAo,vec3(1.),.45),lit,smoothstep(0.,.8,occ));
  vec3 c=mix(dark,lit,k);
  float half_=k*(1.-k)*4.; c=mix(c,sat(A,1.45)*mix(uSunCol,shade,.5),half_*.45);
  c+=A*lampLight(P,N)*uLampCol*uLamp;
  return c;
}
vec3 aerial(vec3 c, float dist, float y, float j){
  float f=1.-exp(-max(0.,dist-uFogNear)*uFogDen); f=clamp(f*(1.+j*.35),0.,1.);
  return mix(c,mix(uFog,uFogHi,clamp(y*.03,0.,1.)),f);
}
`;

export const TOWN_VERT = /* glsl */`
in vec4 aCol, aQuad, aMeta;
#ifdef BONES
in float aBone; uniform sampler2D tBones;
#endif
uniform float uTime;
out vec3 vP, vN; out vec4 vCol, vQ; flat out vec4 vM; out float vSway;
void main(){
  vec3 p=position, n=normal;
  #ifdef BONES
  int bi=int(aBone+.5); ivec2 t=ivec2((bi%64)*3,bi/64);
  vec4 r0=texelFetch(tBones,t,0), r1=texelFetch(tBones,t+ivec2(1,0),0), r2=texelFetch(tBones,t+ivec2(2,0),0);
  p=vec3(dot(r0,vec4(p,1.)),dot(r1,vec4(p,1.)),dot(r2,vec4(p,1.)));
  n=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
  #endif
  float sw=aMeta.w/255.; vSway=sw;
  if(sw>0.){ float ph=p.x*.6+p.z*.5+aMeta.x; p+=vec3(sin(uTime*1.6+ph)*.16,sin(uTime*2.3+ph*1.7)*.05,cos(uTime*1.9+ph)*.13)*sw; }
  vP=p; vN=n; vCol=aCol; vQ=aQuad; vM=aMeta;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

export const TOWN_FRAG = COMMON + /* glsl */`
in vec3 vP, vN; in vec4 vCol, vQ; flat in vec4 vM; in float vSway;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux;
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
  float wpp=dist*uPx, seed=vM.x; int mat=int(vM.y+.5);
  vec3 A=vCol.rgb; float glow=0., em=vCol.a, amp=1.;
  vec2 uv=vQ.xy, buv=vM.z>.5?uv.yx:uv;
  if(mat==6) buv=N.y>.80?mat2(.8,.6,-.6,.8)*vP.xz:vec2(vP.x*.8+vP.z*.7,vP.y*1.3);
  else buv+=vec2(h11(seed),h11(seed+3.3))*9.;
  vec4 b=brush(buv,mat==8?wpp*.55:wpp);
  vec4 wash=texture(tBrush,buv/ (mat==6?31.:17.)+.2);
  float edge=min(min(uv.x,vQ.z-uv.x),min(uv.y,vQ.w-uv.y));
  float edgeK=.75, tone=.17;
  float fine=1.-smoothstep(.02,.075,wpp);
  if(mat==0){ // lime plaster: warm patches, damp foot, chipped to brick here and there
    A*=1.+(wash.r-.5)*.13; A=mix(A,A*vec3(1.05,.97,.86),smoothstep(.6,.8,wash.g)*.6);
    float chip=smoothstep(.90,.93,wash.b*.35+wash.a*.65+b.r*.12)*smoothstep(.0,.4,edge);
    vec2 bk=vec2(uv.x/.34+.5*mod(floor(uv.y/.15),2.),uv.y/.15); vec2 fb=fract(bk);
    vec3 brick=vec3(.70,.42,.32)*(.86+.3*h21(floor(bk)+seed))*(1.-.25*fine*step(.86,max(fb.x*.95,fb.y)));
    A=mix(A,brick,chip*.7);
  } else if(mat==1){ // clay tiles in courses
    vec2 q=uv+(b.rg-.5)*.05; float row=floor(q.y/.36); vec2 c=vec2(q.x/.34+.5*mod(row,2.),q.y/.36); float id=h21(floor(c)+seed*.37);
    float f=1.-smoothstep(.05,.13,wpp);
    A*=1.+(id-.5)*.40*max(f,.12); A=mix(A,A*vec3(1.18,1.02,.78),step(.86,id)*f*.8); A=mix(A,A*vec3(.74,.70,.86),step(id,.12)*f*.7);
    float gx=abs(fract(c.x)-.5)*2.; A*=1.-.30*f*smoothstep(.72,1.,gx)-.26*f*smoothstep(.75,1.,1.-fract(c.y));
    A=mix(A,vec3(.55,.58,.36),smoothstep(.80,.9,wash.a*.7+b.g*.3)*.38); tone=.12; edgeK=.5;
  } else if(mat==2){ // planks
    float pl=floor(uv.y/.26), pid=h11(pl*7.+seed); A*=.86+.28*pid; A*=1.-.35*(1.-smoothstep(.0,.05,abs(fract(uv.y/.26)-.0)*.26))*fine; tone=.2;
  } else if(mat==3){ // dressed stone
    float ch=.42, row=floor(uv.y/ch), w=.62+.3*h11(row+seed); vec2 c=vec2(uv.x/w+h11(row*3.+seed)*3.,uv.y/ch)+(b.rg-.5)*.08; float id=h21(floor(c)+seed);
    vec2 fc=min(fract(c),1.-fract(c)); float jn=1.-smoothstep(.0,.09,min(fc.x*w/ch,fc.y));
    float f=1.-smoothstep(.05,.14,wpp); A*=1.+(id-.5)*.30*max(f,.15); A=mix(A,A*vec3(1.06,1.,.86),step(.7,id)*.6); A*=1.-.30*jn*f;
  } else if(mat==4){ // window glass
    float t=uv.y/vQ.w; vec3 sky=mix(vec3(.16,.27,.36),vec3(.47,.66,.72),smoothstep(.1,1.,t+(b.r-.5)*.7+uv.x/vQ.z*.35)); A=sky*.92;
    float on=step(h11(seed*1.7),.66)*uNight*em; float dim=.62+.38*h11(seed*5.1);
    float cur=smoothstep(.30,.36,abs(uv.x/vQ.z-.5)+(b.r-.5)*.08)*step(.35,h11(seed*2.9));
    vec3 w=mix(vec3(1.,.60,.20),vec3(1.,.86,.50),smoothstep(.95,.1,length(vec2(uv.x/vQ.z-.5,t-.42)*vec2(1.3,1.1))+(b.r-.5)*.3)); w=mix(w,w*vec3(.92,.55,.35),cur*.7);
    vec3 c=mix(A*mix(uSunCol*.92,uShadeUp*1.1,.35)+uShadeAdd*.4,w*dim,on); glow=on*.8*dim; if(on>.5) w=mix(w,vec3(1.,.80,.42),smoothstep(.03,.10,wpp)*.7), c=w*max(dim,.85);
    c=aerial(c,dist,vP.y,b.r-.5); oCol=vec4(c,glow); oAux=vec4(b.rg,.7,b.b); return;
  } else if(mat==9){ // lamp glass
    vec3 c=mix(A*.95,mix(vec3(1.,.70,.28),vec3(1.,.95,.72),.6+(b.r-.5)*.4),uNight); oCol=vec4(aerial(c,dist,vP.y,0.),uNight); oAux=vec4(b.rg,.8,b.b); return;
  } else if(mat==5){ tone=.13; amp=.6; }
  else if(mat==6){
    vec2 mu=mapUV(vP.xz); A=texture(tPaint,mu).rgb; float pv=texture(tPave,mu).r; tone=.10; { vec2 q=vP.xz*1.1+(b.rg-.5)*.4; float id=h21(floor(vec2(q.x+.5*mod(floor(q.y),2.),q.y))); A*=1.+pv*(1.-fine)*(id-.5)*.20; }
    if(fine>0.&&pv>.1){ vec2 q=vP.xz*1.75+(b.rg-.5)*.25; float rw=floor(q.y); q.x+=.5*mod(rw,2.)+h11(rw)*.3; float id=h21(floor(q)); vec2 fq=abs(fract(q)-.5); float jn=smoothstep(.36,.5,max(fq.x,fq.y)+.10*dot(fq,fq));
      A*=1.+pv*fine*((id-.5)*.22-.24*jn); A=mix(A,A*vec3(1.07,1.,.88),step(.75,id)*pv*fine); }
    float cliff=smoothstep(.70,.52,N.y+(b.r-.5)*.16)*smoothstep(.75,.35,pv); vec3 rock=mix(vec3(.60,.52,.47),vec3(.78,.69,.56),smoothstep(.3,.7,wash.r*.6+b.g*.4)); A=mix(A,rock,cliff);
    A=mix(A,vec3(.33,.37,.36),smoothstep(.75,.05,vP.y+(b.r-.5)*.5)*.75); edgeK=0.;
  } else if(mat==8){ tone=.05; amp=.35; edgeK=0.; }
  else if(mat==11){ A=mix(A*.82,A*1.14,smoothstep(.3,.75,wash.r*.4+b.r*.6)); A=mix(A,vec3(.30,.35,.33),smoothstep(.8,.0,vP.y+(b.g-.5)*.6)*.8); edgeK=0.; }
  A*=1.+(b.r-.5)*tone*2.; A*=mix(vec3(1.05,.995,.93),vec3(.95,1.0,1.07),smoothstep(.25,.75,b.g))*.5+.5;
  vec3 c=paintLight(A,vP,N,b,wpp,mat==8||mat==5?.18:0.); if(mat==8) c=mix(c,c*vec3(1.16,.98,.86)+A*vec3(.07,.035,.02),1.-.7*uNight);
  // a loaded brush dragged along the lit edges, a dark one in the joints
  if(edgeK>0.){ float w=clamp(wpp*1.6,.02,.16); float e=smoothstep(w,w*.35,edge+(b.b-.5)*w*1.3)*step(edge,400.); float up=max(dot(N,uSun),0.)*.8+.2; c=mix(c,min(c*1.28+.035,vec3(1.)),e*edgeK*up*(1.-.45*uNight)); }
  float rim=pow(1.-max(dot(N,V),0.),3.)*max(N.y+.3,0.); c+=uRim*rim*(.5+.5*b.r);
  if(em>0.&&mat!=4){ c=mix(c,A*1.1,em*uNight); glow=em*uNight*.6; }
  c=aerial(c,dist,vP.y,b.r-.5);
  oCol=vec4(c,glow); oAux=vec4(b.rg,amp,b.b);
}`;

// Foliage: camera-facing clumps of leaf strokes, shaded by the form of the whole crown.
export const LEAF_VERT = /* glsl */`
in vec3 aPos, aNor, aCol; in vec4 aData; // size, rot, cell, sway phase
uniform float uTime; uniform vec3 uRight, uUp;
out vec3 vP, vN, vCol; out vec2 vUv, vLoc; flat out float vSeed;
void main(){
  vec2 q=position.xy; float c=cos(aData.y), s=sin(aData.y); vec2 k=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*aData.x;
  float w=sin(uTime*1.3+aData.w+aPos.x*.25)*.05+sin(uTime*2.9+aData.w*3.)*.025; k+=vec2(w,w*.4)*aData.x*1.2;
  vec3 p=aPos+uRight*k.x+uUp*k.y+aNor*aData.x*.12;
  vP=p; vN=aNor; vCol=aCol; vLoc=q; vSeed=aData.w;
  vUv=(q+.5)*.5+vec2(mod(aData.z,2.),floor(aData.z/2.))*.5;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const LEAF_FRAG = COMMON + /* glsl */`
in vec3 vP, vN, vCol; in vec2 vUv, vLoc; flat in float vSeed; uniform sampler2D tLeaf;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux;
void main(){
  vec4 t=texture(tLeaf,vUv); if(t.a<.42) discard;
  float dist=length(cameraPosition-vP), wpp=dist*uPx; vec3 N=normalize(vN+vec3(vLoc.x,vLoc.y*.6,0.)*.5);
  vec4 b=vec4(t.r,h11(vSeed),t.r,h11(vSeed+2.));
  vec3 A=vCol*(.74+.52*t.r); A=mix(A,A*vec3(1.16,1.08,.70),smoothstep(.6,.95,t.r)*.7);
  vec3 c=paintLight(A,vP,N,b,wpp,.12);
  c=aerial(c,dist,vP.y,b.r-.5); oCol=vec4(c,0.); oAux=vec4(b.rg,.8,t.r);
}`;
