// Bakes every surface the town is made of on the GPU at load: tint + height, and normal + roughness + cavity.
import * as THREE from 'three';

export const LAYERS = 16;
//            wood clap board slate tile stone cobble plank grass rock gravel cloth iron plaster thatch net
export const SIZE = [1.2, 1.6, 1.6, 2.4, 2.0, 2.4, 2.4, 2.0, 3.0, 7.0, 2.4, 0.5, 1.6, 4.0, 1.6, 0.8];
const AMP = [0.004, 0.022, 0.024, 0.026, 0.05, 0.075, 0.026, 0.022, 0.09, 0.55, 0.035, 0.003, 0.03, 0.035, 0.05, 0.02];

const COMMON = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; layout(location=0) out vec4 o;
uint hu(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
float h1(vec2 c){ return float(hu(uvec2(ivec2(c)+ivec2(7919))))/4294967295.; }
vec2 h2(vec2 c){ return vec2(h1(c),h1(c+vec2(191.,57.))); }
float pn(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per);
  return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float pf(vec2 p, vec2 per, int oct){ float s=0.,a=.5,n=0.; for(int i=0;i<oct;i++){ s+=a*pn(p,per); n+=a; a*=.5; p=p*2.+vec2(3.,5.); per*=2.; } return s/n; }
vec3 vor(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 q=g+.15+.7*h2(c)-f; float d=dot(q,q); if(d<d1){d2=d1;d1=d;id=c;} else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),h1(id+31.)); }
float sat(float x){ return clamp(x,0.,1.); }
`;
const BAKE = COMMON + /* glsl */`
uniform int uLayer; uniform int uMode; uniform float uAmp, uSize, uPx;
// returns tint rgb (1 = neutral) and height; rough by reference
vec4 surf(vec2 uv, out float rg){
  vec3 t=vec3(1.); float h=.5; rg=.75;
  if(uLayer==0){ float g=pf(vec2(uv.x*36.,uv.y*3.),vec2(36.,3.),4), g2=pn(vec2(uv.x*150.,uv.y*6.),vec2(150.,6.)); h=g*.6+g2*.4; t=vec3(.86+.28*g)*(.94+.12*g2); rg=.6+.25*g; }
  else if(uLayer==1){ float R=10.; float r=floor(uv.y*R), f=fract(uv.y*R); float id=h1(vec2(r,3.)); float x=uv.x+id; float seg=floor(x*1.); float jx=abs(fract(uv.x+id)-.5); float joint=smoothstep(.0035,.0,abs(jx-.5+.0));
      float g=pf(vec2(uv.x*6.,uv.y*110.),vec2(6.,110.),3); h=(1.-f)*.82+.1*g+.08*id; h-=joint*.4; h*=smoothstep(0.,.05,f)*.5+.5; t=vec3(.88+.2*id+.14*(g-.5)); t*=mix(.55,1.,smoothstep(1.,.86,f)); rg=.58+.25*g; }
  else if(uLayer==2){ float C=8.; float c=floor(uv.x*C), f=fract(uv.x*C); float id=h1(vec2(c,9.)); float bat=smoothstep(.17,.13,abs(f-.5)); float g=pf(vec2(uv.x*70.,uv.y*4.+id*3.),vec2(70.,4.),4); float gap=smoothstep(.0,.05,min(f,1.-f));
      h=.32+.45*bat+.16*g+.07*id; h*=.6+.4*gap; float edge=smoothstep(.05,.0,abs(abs(f-.5)-.15)); t=vec3(.8+.26*id+.26*(g-.5)); t*=1.-.38*edge*(1.-bat); rg=.5+.4*g; }
  else if(uLayer==3){ float R=12.,C=10.; float r=floor(uv.y*R), f=fract(uv.y*R); float off=mod(r,2.)*.5+.18*(h1(vec2(r,1.))-.5); float cx=uv.x*C+off; float c=mod(floor(cx),C), fx=fract(cx); float id=h1(vec2(c,r)), id2=h1(vec2(c,r)+77.);
      float gap=smoothstep(.0,.05,min(fx,1.-fx)); float rag=.06*id+.05*pn(vec2(uv.x*60.,r*3.),vec2(60.,97.)); float lip=smoothstep(rag,rag+.05,f); float n=pf(uv*vec2(26.,18.),vec2(26.,18.),4);
      h=((1.-f)*.6+.22*id+.18*n)*mix(.35,1.,gap)*mix(.3,1.,lip); t=mix(vec3(.72,.78,.86),vec3(1.2,1.12,1.02),id2)*(.78+.4*n); t*=mix(.45,1.,gap*lip)*mix(.62,1.,smoothstep(1.,.72,f)); float mo=smoothstep(.62,.8,pf(uv*vec2(7.)+4.,vec2(7.),4)); t=mix(t,vec3(1.15,1.2,.62),mo*.5); rg=.38+.3*n+.2*mo; }
  else if(uLayer==4){ float R=7.,C=9.; float r=floor(uv.y*R), f=fract(uv.y*R); float cx=uv.x*C; float c=floor(cx), fx=fract(cx); float id=h1(vec2(c,r)+5.); float wv=.5+.5*sin(fx*6.2831-1.1); wv=pow(wv,.8); float n=pf(uv*20.,vec2(20.),3);
      h=wv*.62+(1.-f)*.28+.1*id; float lip=smoothstep(0.,.05,f); h*=mix(.55,1.,lip); t=mix(vec3(.72,.66,.66),vec3(1.22,1.1,1.),id)*(.8+.35*n)*mix(.5,1.,wv)*mix(.6,1.,smoothstep(1.,.8,f)); float mo=smoothstep(.6,.78,pf(uv*6.,vec2(6.),4)); t=mix(t,vec3(.62,.72,.42),mo*.6); rg=.5+.3*n; }
  else if(uLayer==5){ vec2 q=uv+.012*vec2(pn(uv*9.,vec2(9.)),pn(uv*9.+4.,vec2(9.))); float R=8.; float r=floor(q.y*R), f=fract(q.y*R); r=mod(r,R); float C=4.+floor(h1(vec2(r,2.))*3.); float cx=q.x*C+h1(vec2(r,8.)); float c=mod(floor(cx),C), fx=fract(cx); float id=h1(vec2(c,r)+13.), id2=h1(vec2(c,r)+53.);
      float ex=min(fx,1.-fx)/C*uSize, ey=min(f,1.-f)/R*uSize; float n=pf(uv*22.,vec2(22.),5); float e=min(ex,ey)-.018*n; float body=smoothstep(.0,.05,e); h=body*(.55+.25*id)+.22*n*body+.05*n; t=mix(vec3(.62,.68,.74),vec3(1.22,1.14,1.),id2)*(.72+.5*n); t=mix(vec3(.55,.52,.47),t,smoothstep(.0,.028,e)); float mo=smoothstep(.62,.78,pf(uv*5.+2.,vec2(5.),4)); t=mix(t,vec3(.72,.86,.42),mo*.45); rg=.62+.25*n; }
  else if(uLayer==6){ vec2 q=uv+.007*vec2(pn(uv*14.,vec2(14.)),pn(uv*14.+4.,vec2(14.))); float R=18.; q.y+=.010*pn(vec2(uv.x*5.,uv.y*3.),vec2(5.,3.)); float r=mod(floor(q.y*R),R), f=fract(q.y*R); float C=11.+floor(h1(vec2(r,2.))*6.); float cx=q.x*C+h1(vec2(r,8.)); float c=mod(floor(cx),C), fx=fract(cx); float id=h1(vec2(c,r)+13.), id2=h1(vec2(c,r)+53.);
      vec2 e=vec2(min(fx,1.-fx)/C,min(f,1.-f)/R)*uSize; float n=pf(uv*36.,vec2(36.),4); float m=min(e.x,e.y)-.007*n*(1.+id); float dome=1.-pow(1.-sat(m/.034),2.6); h=dome*(.62+.3*id)+.09*n*dome; vec2 tilt=(h2(vec2(c,r))-.5)*.22; h+=dome*dot(tilt,vec2(fx,f)-.5); t=mix(vec3(.46,.52,.6),vec3(1.24,1.12,.98),id2*id2*.8+.2*id)*(.7+.5*n); t=mix(vec3(.36,.33,.28)*(.7+.6*n),t,smoothstep(.0,.014,m)); rg=.45+.25*n; }
  else if(uLayer==7){ float C=9.; float c=floor(uv.x*C), f=fract(uv.x*C); float id=h1(vec2(c,4.)); float y=uv.y+id; float jy=min(fract(y),1.-fract(y))*uSize; float g=pf(vec2(uv.x*60.,uv.y*4.+id*4.),vec2(60.,4.),4); float gap=smoothstep(.0,.055,min(f,1.-f))*smoothstep(.0,.012,jy); float crk=smoothstep(.72,.8,pn(vec2(uv.x*50.,uv.y*2.+id),vec2(50.,2.)));
      h=(.62+.16*id+.22*g-.3*crk)*gap; t=vec3(.78+.36*id+.3*(g-.5))*mix(.28,1.,gap)*(1.-.35*crk); vec2 nl=vec2(abs(abs(f-.5)-.28)/C*uSize,abs(jy-.05)); t*=mix(.3,1.,smoothstep(.006,.01,length(nl))); rg=.5+.35*g; }
  else if(uLayer==8){ float n=pf(uv*8.,vec2(8.),5), b=pf(vec2(uv.x*90.,uv.y*30.),vec2(90.,30.),3), b2=pf(vec2(uv.x*30.+uv.y*30.,uv.y*90.),vec2(30.,90.),3); h=n*.4+max(b,b2)*.6; float dry=smoothstep(.42,.68,pf(uv*5.+1.,vec2(5.),5)); t=mix(vec3(.72,.88,.7),vec3(1.5,1.22,.82),dry)*(.5+.85*max(b,b2)); rg=.85; }
  else if(uLayer==9){ float s=0.,a=.5; vec2 p=uv*4.; vec2 per=vec2(4.); for(int i=0;i<6;i++){ float v=1.-abs(pn(p,per)*2.-1.); s+=a*v*v; a*=.5; p=p*2.+3.; per*=2.; } vec3 v=vor(uv*vec2(7.,11.)+.4*pf(uv*8.,vec2(8.),3),vec2(7.,11.)); float cr=smoothstep(.0,.12,v.y-v.x); h=s*.62+.3*v.z*cr+.08*cr; float n=pf(uv*30.,vec2(30.),4); t=mix(vec3(.66,.7,.76),vec3(1.18,1.12,1.02),v.z)*(.55+.55*s+.3*n)*mix(.55,1.,cr); float li=smoothstep(.6,.72,pf(uv*9.+7.,vec2(9.),5)); t=mix(t,vec3(1.5,1.42,1.05),li*.4); rg=.6+.25*n; }
  else if(uLayer==10){ vec3 v=vor(uv*34.,vec2(34.)),w=vor(uv*13.+.3,vec2(13.)); float n=pf(uv*6.,vec2(6.),5); float peb=1.-smoothstep(.1,.5,v.x); float big=(1.-smoothstep(.1,.32,w.x))*step(.6,w.z); h=n*.4+peb*.25*v.z+big*.4; t=mix(vec3(.8,.74,.66),mix(vec3(.7,.76,.84),vec3(1.3,1.22,1.1),v.z),peb*.6)*(.62+.6*n); t=mix(t,vec3(1.1,1.1,1.1)*(.7+.5*w.z),big*.7); rg=.7+.2*n; }
  else if(uLayer==11){ vec2 p=uv*80.; float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)); float ck=mod(floor(p.x)+floor(p.y),2.); h=mix(a,b,ck); float n=pf(uv*8.,vec2(8.),4); t=vec3(.9+.1*h)*(.82+.36*n); rg=.85; }
  else if(uLayer==12){ float w=.5+.5*sin(uv.x*6.28318*18.); float n=pf(uv*7.,vec2(7.),5), st=pf(vec2(uv.x*40.,uv.y*2.),vec2(40.,2.),3); h=w*.9+.1*n; float rust=smoothstep(.46,.66,n*.6+st*.4); t=mix(vec3(1.)*(.85+.25*st),vec3(1.15,.62,.38)*(.7+.5*n),rust)*(.7+.3*w); float sheet=smoothstep(.0,.008,abs(fract(uv.y*2.)-.02)); t*=mix(.5,1.,sheet); rg=.42+.4*rust; }
  else if(uLayer==13){ float n=pf(uv*7.,vec2(7.),6), m=pf(uv*30.,vec2(30.),3); h=n*.7+m*.3; float cr=smoothstep(.012,.0,abs(pf(uv*5.+3.,vec2(5.),4)-.5))*smoothstep(.5,.7,n); t=vec3(.8+.32*n)*(.94+.1*m)*(1.-.12*cr); h-=cr*.05; rg=.82; }
  else if(uLayer==14){ float g=pf(vec2(uv.x*80.,uv.y*8.),vec2(80.,8.),4); float f=fract(uv.y*5.+.2*g); h=g*.6+(1.-f)*.4; t=vec3(.6+.7*g)*mix(.6,1.,smoothstep(1.,.7,f)); rg=.9; }
  else { vec2 p=uv*12.; p=vec2(p.x+p.y,p.x-p.y); vec2 f=abs(fract(p)-.5); float ln=max(f.x,f.y); float kn=smoothstep(.12,.05,length(.5-f)); h=max(smoothstep(.4,.46,ln),kn); t=vec3(.8+.4*pn(uv*24.,vec2(24.))); rg=.8; }
  return vec4(t,h);
}
void main(){ float rg; vec4 s=surf(vUv,rg);
  if(uMode==0){ o=vec4(clamp(s.rgb*.5,0.,1.),s.a); return; }
  float e=uPx, r2; float hx=surf(vUv+vec2(e,0),r2).a-surf(vUv-vec2(e,0),r2).a, hy=surf(vUv+vec2(0,e),r2).a-surf(vUv-vec2(0,e),r2).a; float k=uAmp/(2.*e*uSize); vec3 n=normalize(vec3(-hx*k,-hy*k,1.));
  float w=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; w+=surf(vUv+vec2(cos(a),sin(a))*(.035/uSize),r2).a; } float cav=clamp(1.-(w/8.-s.a)*1.5*clamp(uAmp*22.,.0,1.),.25,1.);
  o=vec4(n.xy*.5+.5,rg,cav); }`;

// general tileable noise (rgba independent), and water surface: normal xy, height, foam pattern
const NOISE = COMMON + `void main(){ vec2 u=vUv; o=vec4(pf(u*4.,vec2(4.),6),pf(u*8.+3.,vec2(8.),5),pf(u*32.+7.,vec2(32.),3),0.); float a=pf(u*5.+9.,vec2(5.),6); o.a=1.-abs(a*2.-1.); }`;
const WATER = COMMON + /* glsl */`
float wh(vec2 u){ float s=0.; for(int i=0;i<22;i++){ float fi=float(i); float a=h1(vec2(fi,1.))*2.6-1.3; float k=2.+floor(pow(fi,1.35)*.62); vec2 d=vec2(floor(cos(a)*k+.5),floor(sin(a)*k+.5)); float ph=h1(vec2(fi,7.))*6.283; float x=dot(d,u)*6.28318+ph+1.3*pn(u*4.+fi,vec2(4.)); s+=(1.-abs(sin(x*.5)))*1.6/pow(length(d)+1.,1.05); } return s*.42+.10*pf(u*24.,vec2(24.),4); }
void main(){ float e=1./1024.; float h=wh(vUv),hx=wh(vUv+vec2(e,0))-wh(vUv-vec2(e,0)),hy=wh(vUv+vec2(0,e))-wh(vUv-vec2(0,e)); vec3 n=normalize(vec3(-hx*7.,-hy*7.,1.)); vec3 v=vor(vUv*18.+1.4*vec2(pf(vUv*6.,vec2(6.),3),pf(vUv*6.+2.,vec2(6.),3)),vec2(18.)); float web=1.-smoothstep(.02,.28,v.y-v.x); float f=web*.7+.5*pf(vUv*12.,vec2(12.),4)-.1; o=vec4(n.xy*.5+.5,clamp(h*.5,0.,1.),clamp(f,0.,1.)); }`;

export function bakeTextures(renderer, res) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const vs = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const mk = (fs, uniforms = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const opts = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, anisotropy: 8, colorSpace: THREE.NoColorSpace };
  const arr = () => new THREE.WebGLArrayRenderTarget(res, res, LAYERS, opts);
  const A = arr(), B = arr(); const m = mk(BAKE, { uLayer: { value: 0 }, uMode: { value: 0 }, uAmp: { value: 0 }, uSize: { value: 1 }, uPx: { value: 1 / res } });
  quad.material = m;
  for (const [mode, rt] of [[0, A], [1, B]]) for (let l = 0; l < LAYERS; l++) {
    m.uniforms.uLayer.value = l; m.uniforms.uMode.value = mode; m.uniforms.uAmp.value = AMP[l]; m.uniforms.uSize.value = SIZE[l];
    renderer.setRenderTarget(rt, l); renderer.render(scene, cam);
  }
  const one = (fs, r) => { const rt = new THREE.WebGLRenderTarget(r, r, opts); quad.material = mk(fs); renderer.setRenderTarget(rt); renderer.render(scene, cam); return rt.texture; };
  const noise = one(NOISE, 256), water = one(WATER, res >= 1024 ? 1024 : 512);
  renderer.setRenderTarget(null);
  return { A: A.texture, B: B.texture, noise, water };
}

// small tileable 3D noise for clouds and fog
export function noise3D(n = 32) {
  const d = new Uint8Array(n * n * n * 4); let s = 12345; const r = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) >>> 24;
  for (let i = 0; i < d.length; i++) d[i] = r();
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
