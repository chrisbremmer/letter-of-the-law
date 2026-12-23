// Every surface in town is computed on the GPU at load: albedo+roughness and normal+height+cavity, in two texture arrays.
import * as THREE from 'three';

export const SCALE = [4, 3, 4, 2, 2, 3, 4, 3, 7, 1, 3, 2, 1.5, 1, 2, 1];

const NOISE = /* glsl */`
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h2(vec2 p,float s){ return float(pcg(uint(int(p.x)+4096)+pcg(uint(int(p.y)+4096)+pcg(uint(int(s*17.)+99)))))/4294967295.; }
vec2 h22(vec2 p,float s){ return vec2(h2(p,s),h2(p,s+31.7)); }
float gn(vec2 p,vec2 per,float s){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float r[4];
 for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1); float a=h2(mod(i+o,per),s)*6.2831853; r[k]=dot(vec2(cos(a),sin(a)),f-o);} 
 return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y)*1.5; }
float fbm(vec2 uv,vec2 f,int oct,float s){ float a=.5,t=0.; for(int i=0;i<oct;i++){ t+=a*gn(uv*f,f,s+float(i)*3.1); f*=2.; a*=.5; } return t; }
float ridge(vec2 uv,vec2 f,int oct,float s){ float a=.5,t=0.; for(int i=0;i<oct;i++){ t+=a*(1.-abs(gn(uv*f,f,s+float(i)*3.1))*2.); f*=2.; a*=.5; } return t; }
// returns distance to nearest border, F1, and cell id hash
vec3 vor(vec2 uv,vec2 per,float jit,float s){ vec2 p=uv*per,i=floor(p),f=p-i; float d=9.; vec2 mr,mg; float id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=mix(vec2(.5),h22(mod(i+g,per),s),jit),r=g+o-f; float e=dot(r,r); if(e<d){d=e;mr=r;mg=g;id=h2(mod(i+g,per),s+7.);} }
 float b=9.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),o=mix(vec2(.5),h22(mod(i+g,per),s),jit),r=g+o-f; if(dot(mr-r,mr-r)>1e-5) b=min(b,dot(.5*(mr+r),normalize(r-mr))); }
 return vec3(b,sqrt(d),id); }
// courses of blocks with uneven widths; returns border distance (in metres), id, and local coords
vec4 course(vec2 uv,vec2 n,float jx,float jy,float size,float s){ vec2 p=uv*n; float ry=floor(p.y);
 float fy=p.y-ry; 
 float off=mod(ry,2.)*.5+h2(vec2(mod(ry,n.y),3.),s)*.3; float x=p.x+off; float ix=floor(x);
 float b0=ix+(h2(vec2(mod(ix,n.x),mod(ry,n.y)),s+1.)-.5)*jx, b1;
 if(x<b0){ ix-=1.; b1=b0; b0=ix+(h2(vec2(mod(ix,n.x),mod(ry,n.y)),s+1.)-.5)*jx; } else { b1=ix+1.+(h2(vec2(mod(ix+1.,n.x),mod(ry,n.y)),s+1.)-.5)*jx; if(x>b1){ ix+=1.; b0=b1; b1=ix+1.+(h2(vec2(mod(ix+1.,n.x),mod(ry,n.y)),s+1.)-.5)*jx; } }
 float id=h2(vec2(mod(ix,n.x),mod(ry,n.y)),s+5.);
 float in1=(h2(vec2(id*999.,2.),s)*jy);
 vec2 cs=size/n; float dx=min(x-b0,b1-x)*cs.x, dy=(min(fy,1.-fy)-in1*.5)*cs.y;
 return vec4(min(dx,dy)-.5*max(0.,.02-max(dx,dy)),id,(x-b0)/(b1-b0)-.5,fy-.5); }
float sat(float x){return clamp(x,0.,1.);} 
`;
const GEN = /* glsl */`precision highp float; precision highp int;
in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform int uLayer;
${NOISE}
struct S{vec3 a;float r;float h;};
S plaster(vec2 u){ S s; float big=fbm(u,vec2(3.),4,1.),fine=fbm(u,vec2(48.),4,2.),tr=fbm(u+vec2(fbm(u,vec2(4.),2,9.)*.1,0.),vec2(9.,24.),3,3.);
 vec3 v=vor(u+.02*fbm(u,vec2(12.),3,4.),vec2(5.),1.,5.); float crack=smoothstep(.012,.0,v.x+.03*max(0.,fbm(u,vec2(6.),2,6.)+.08));
 s.h=.012*big+.004*tr+.0025*fine-.006*crack; s.a=vec3(.86+.14*big+.10*tr+.06*fine)*mix(vec3(1),vec3(.96,.93,.86),sat(fbm(u,vec2(2.),3,8.)+.5)); s.a*=1.-.45*crack; s.r=.88-.08*tr; return s; }
S rubble(vec2 u){ S s; vec2 w=u+.012*vec2(fbm(u,vec2(14.),3,1.),fbm(u,vec2(14.),3,2.)); vec3 v=vor(w,vec2(8.,12.),.85,3.); float e=v.x*3./9.; float in_=smoothstep(.004,.03,e);
 float f=fbm(u,vec2(30.),4,4.); s.h=.024*in_*(.75+.25*v.z)+.006*f+.012*(v.z-.5)*in_; vec3 c=mix(vec3(.43,.40,.36),vec3(.60,.54,.45),v.z); c=mix(c,vec3(.36,.36,.38),step(.78,fract(v.z*7.3))); c=mix(c,vec3(.55,.42,.32),step(.88,fract(v.z*13.1)));
 c*=.88+.35*f+.1*fbm(u,vec2(80.),2,5.); vec3 m=vec3(.62,.57,.49)*(.85+.3*fbm(u,vec2(60.),3,6.)); s.a=mix(m,c,in_); s.r=.86-.1*in_; return s; }
S ashlar(vec2 u){ S s; vec4 b=course(u,vec2(5.,10.),.35,.0,4.,2.); float in_=smoothstep(.003,.016,b.x+.006*fbm(u,vec2(40.),3,8.)); float f=fbm(u,vec2(24.),5,3.),t=gn(u*vec2(24.,160.),vec2(24.,160.),4.); float chip=smoothstep(.25,.5,fbm(u,vec2(16.),4,11.));
 s.h=.016*in_+.003*f+.0012*t*in_-.006*chip*in_+.004*(b.y-.5); vec3 c=mix(vec3(.66,.61,.52),vec3(.78,.72,.61),b.y); c*=.93+.22*f+.03*t; c=mix(c,c*vec3(.78,.76,.74),chip*.5); s.a=mix(vec3(.46,.42,.36),c,in_); s.r=.8; return s; }
S slate(vec2 u){ S s; float f=fbm(u+.05*fbm(u,vec2(3.),2,2.),vec2(5.,3.),5,1.); float st=floor(f*7.)/7.; float g=fbm(u,vec2(50.,22.),4,3.); s.h=.006*st+.003*f+.0012*g; s.a=vec3(.80+.22*f+.16*g); s.a=mix(s.a,s.a*vec3(1.12,1.,.86),sat(fbm(u,vec2(4.),3,5.)*1.6)); s.r=.56+.22*g+.1*f; return s; }
float grain(vec2 u,float s){ vec2 w=u; w.x+=.03*fbm(u,vec2(3.,1.),3,s); float g=gn(w*vec2(60.,2.),vec2(60.,2.),s)+.6*gn(w*vec2(140.,4.),vec2(140.,4.),s+1.)+.4*gn(w*vec2(260.,14.),vec2(260.,14.),s+2.); return g; }
S plank(vec2 u){ S s; float n=10.; float i=floor(u.x*n),fx=fract(u.x*n); float id=h2(vec2(i,1.),2.); vec2 q=vec2(u.x,u.y+id); float g=grain(vec2(q.x+id,q.y),3.+floor(id*5.)); float e=min(fx,1.-fx)*.2; float in_=smoothstep(.001,.008,e);
 float end=abs(fract(u.y*1.+id*7.)-.5)*2.; float cut=smoothstep(.0,.004,end); in_*=cut; float nail=smoothstep(.007,.004,length(vec2((abs(fx-.5)-.3)*.2,(end-.05))));
 s.h=.012*in_+.0016*g+.003*(id-.5)-.003*nail; s.a=vec3(.74+.18*(id-.5))*(1.+.16*g); s.a*=mix(.35,1.,in_); s.a=mix(s.a,vec3(.22,.17,.14),nail); s.r=.74-.06*g; return s; }
S timber(vec2 u){ S s; float g=grain(u,8.); float ck=smoothstep(.62,.95,gn(u*vec2(34.,2.),vec2(34.,2.),9.)); s.h=.002*g-.008*ck; s.a=vec3(.78)*(1.+.2*g)*(1.-.6*ck); s.r=.78; return s; }
S cobble(vec2 u){ S s; vec2 w=u+.006*vec2(fbm(u,vec2(8.),2,1.),fbm(u,vec2(8.),2,2.)); vec4 b=course(w,vec2(15.,20.),.5,.12,3.,4.); float e=b.x+.004*fbm(u,vec2(50.),2,9.); float d=sat(e/.05); float dome=sqrt(1.-(1.-d)*(1.-d))*step(0.,e); float f=fbm(u,vec2(40.),4,3.); vec2 tl=vec2(h2(vec2(b.y*999.,1.),1.),h2(vec2(b.y*999.,2.),1.))-.5;
 s.h=.036*dome+.020*dot(tl,b.zw)*dome+.014*(b.y-.5)*dome+.003*f; vec3 c=mix(vec3(.30,.30,.32),vec3(.47,.45,.42),b.y); c=mix(c,vec3(.44,.36,.30),step(.82,fract(b.y*9.7))); c*=.9+.35*f; float m=smoothstep(.12,.42,dome); vec3 j=mix(vec3(.24,.20,.15),vec3(.17,.20,.10),sat(fbm(u,vec2(5.),3,6.)*2.+.3)); s.a=mix(j,c,m); s.r=mix(.95,.62,m); return s; }
S flag(vec2 u){ S s; vec2 w=u+.004*vec2(fbm(u,vec2(9.),2,1.),fbm(u,vec2(9.),2,2.)); vec4 b=course(w,vec2(5.,7.),.6,.0,4.,6.); float e=b.x+.004*fbm(u,vec2(30.),3,9.); float in_=smoothstep(.004,.022,e); float f=fbm(u,vec2(12.),6,3.),g=fbm(u,vec2(60.),3,5.); vec2 tl=vec2(h2(vec2(b.y*999.,1.),1.),h2(vec2(b.y*999.,2.),1.))-.5;
 s.h=.018*in_+.008*dot(tl,b.zw)+.004*f+.0012*g; vec3 c=mix(vec3(.42,.40,.37),vec3(.58,.54,.47),b.y); c=mix(c,vec3(.40,.42,.45),step(.75,fract(b.y*5.3))); c*=.92+.3*f+.12*g; vec3 j=mix(vec3(.24,.21,.16),vec3(.20,.24,.11),sat(fbm(u,vec2(4.),3,7.)*2.5+.35)); s.a=mix(j,c,in_); s.r=mix(.95,.68,in_); return s; }
S grass(vec2 u){ S s; float f=fbm(u,vec2(5.),4,1.); vec2 w=u+.03*vec2(fbm(u,vec2(10.),2,2.),fbm(u,vec2(10.),2,3.)); float b=gn(w*vec2(120.,40.),vec2(120.,40.),4.)+gn(w*vec2(50.,130.),vec2(50.,130.),5.); float cl=fbm(u,vec2(20.),3,6.); s.h=.02*cl+.008*b+.02*f; vec3 c=mix(vec3(.115,.135,.058),vec3(.225,.235,.105),sat(.5+f+.35*b)); c=mix(c,vec3(.30,.255,.14),sat(fbm(u,vec2(7.),4,8.)*2.4+.1)); s.a=c*(.8+.5*sat(cl+.5)); s.r=.95; return s; }
S rock(vec2 u){ S s; vec2 w=u+.05*vec2(fbm(u,vec2(3.),4,1.),fbm(u,vec2(3.),4,2.)); float r=ridge(w,vec2(4.,7.),5,3.); vec3 v=vor(w,vec2(5.,8.),1.,4.); float f=fbm(u,vec2(30.),4,5.); float cr=smoothstep(.0,.06,v.x); s.h=.18*r+.12*v.z*cr+.02*f+.05*cr; vec3 c=mix(vec3(.34,.31,.28),vec3(.52,.47,.40),v.z*.5+r*.4); s.a=c*(.85+.35*f)*mix(.55,1.,cr); s.r=.88; return s; }
S cloth(vec2 u){ S s; vec2 q=u*vec2(120.); float wv=sin(q.x*6.2832)*.5*step(.5,fract(q.y*.5))+sin(q.y*6.2832)*.5*step(.5,fract(q.x*.5)); float f=fbm(u,vec2(4.),4,1.); s.h=.006*f+.0004*wv; s.a=vec3(.86+.12*f+.05*wv+.10*fbm(u,vec2(40.),3,4.)); s.r=.92; return s; }
S dirt(vec2 u){ S s; float f=fbm(u,vec2(4.),6,1.); vec3 v=vor(u,vec2(38.),1.,2.); float p=step(.72,v.z)*smoothstep(.40,.12,v.y); float g=fbm(u,vec2(70.),3,5.); s.h=.02*f+.014*p+.003*g; vec3 c=mix(vec3(.36,.29,.21),vec3(.50,.42,.31),sat(.5+f)); c=mix(c,vec3(.55,.52,.47)*(.7+.6*fract(v.z*17.)),p); s.a=c*(.95+.25*g); s.r=.93; return s; }
S brick(vec2 u){ S s; vec4 b=course(u,vec2(9.,28.),.06,.05,2.,3.); float in_=smoothstep(.001,.008,b.x+.003*fbm(u,vec2(40.),3,7.)); float f=fbm(u,vec2(40.),4,2.); s.h=.010*in_+.002*f+.003*(b.y-.5); vec3 c=mix(vec3(.44,.21,.14),vec3(.60,.33,.22),b.y); c=mix(c,vec3(.32,.20,.18),step(.85,fract(b.y*11.))); s.a=mix(vec3(.60,.55,.47),c*(.9+.4*f),in_); s.r=.87; return s; }
S clay(vec2 u){ S s; float f=fbm(u,vec2(6.),5,1.),g=fbm(u,vec2(50.),3,2.); s.h=.003*f+.0012*g; s.a=vec3(.82+.25*f+.14*g); s.r=.84; return s; }
S metal(vec2 u){ S s; float f=fbm(u,vec2(8.),4,1.),g=fbm(u,vec2(40.),3,2.); s.h=.0015*f+.0008*g; float r=smoothstep(.1,.45,f+.4*g); s.a=mix(vec3(.85),vec3(.75,.45,.28),r*.7)*(.95+.2*g); s.r=.42+.35*r+.1*g; return s; }
S noise_(vec2 u){ S s; s.a=vec3(.5+.8*fbm(u,vec2(4.),6,1.),.5+.8*fbm(u,vec2(9.),5,2.),.5+.8*fbm(u,vec2(3.,3.),7,3.)); s.r=.5+.8*fbm(u,vec2(24.),4,4.); s.h=.01*fbm(u,vec2(8.),5,5.); return s; }
void main(){ S s; vec2 u=vUv; switch(uLayer){ case 0:s=plaster(u);break; case 1:s=rubble(u);break; case 2:s=ashlar(u);break; case 3:s=slate(u);break; case 4:s=plank(u);break; case 5:s=cobble(u);break; case 6:s=flag(u);break; case 7:s=grass(u);break; case 8:s=rock(u);break; case 9:s=cloth(u);break; case 10:s=dirt(u);break; case 11:s=brick(u);break; case 12:s=clay(u);break; case 13:s=metal(u);break; case 14:s=timber(u);break; default:s=noise_(u); }
 o0=vec4(sqrt(clamp(s.a,0.,1.)),clamp(s.r,.04,1.)); o1=vec4(s.h); }`;
const PACK = /* glsl */`precision highp float; in vec2 vUv; uniform int uPass; uniform sampler2D tA,tH; uniform float uTexel,uSize; layout(location=0) out vec4 o0;
float H(vec2 u){return texture(tH,u).r;}
void main(){ if(uPass==0){ o0=texture(tA,vUv); return; }
 float t=uTexel; float c=H(vUv),x=H(vUv+vec2(t,0))-H(vUv-vec2(t,0)),y=H(vUv+vec2(0,t))-H(vUv-vec2(0,t)); float m=uSize*t*2.; vec3 n=normalize(vec3(-x/m*1.25,-y/m*1.25,1.));
 float ao=0.,avg=0.; for(int i=0;i<16;i++){ float a=float(i)*2.399963,r=(.006+.0045*float(i)/4.); vec2 o=vec2(cos(a),sin(a))*r; float h=H(vUv+o); avg+=h; ao+=clamp((h-c)/(r*uSize)*1.6,0.,1.); }
 o0=vec4(n.xy*.5+.5,clamp(.5+c*9.,0.,1.),1.-ao/16.*.95); }`;

export function makeSurfaces(renderer, res, aniso) {
  const N = 16, gl = renderer.getContext();
  const arr = () => {
    const t = new THREE.WebGLArrayRenderTarget(res, res, N, { depthBuffer: false, generateMipmaps: true, mipmapsAutoUpdate: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
    return t;
  };
  const alb = arr(), nrm = arr();
  const tmp = new THREE.WebGLRenderTarget(res, res, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter });
  const vs = 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const mk = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const g = mk(GEN, { uLayer: { value: 0 } }), p = mk(PACK, { uPass: { value: 0 }, tA: { value: tmp.textures[0] }, tH: { value: tmp.textures[1] }, uTexel: { value: 1 / res }, uSize: { value: 1 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), g); quad.frustumCulled = false; const cam = new THREE.Camera();
  for (let i = 0; i < N; i++) {
    g.uniforms.uLayer.value = i; quad.material = g; renderer.setRenderTarget(tmp); renderer.render(quad, cam);
    p.uniforms.uSize.value = SCALE[i]; quad.material = p;
    p.uniforms.uPass.value = 0; renderer.setRenderTarget(alb, i); renderer.render(quad, cam);
    p.uniforms.uPass.value = 1; renderer.setRenderTarget(nrm, i); renderer.render(quad, cam);
  }
  renderer.setRenderTarget(null);
  for (const t of [alb, nrm]) { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  renderer.state.unbindTexture();
  tmp.dispose(); g.dispose(); p.dispose();
  return { alb: alb.texture, nrm: nrm.texture };
}

// A tile of sea: many small directed waves summed so that it repeats without showing it.
export function makeWaves(renderer) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, type: THREE.HalfFloatType });
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${NOISE}
  void main(){ vec2 g=vec2(0.); float h=0.; for(int i=0;i<44;i++){ float a=h2(vec2(i,1.),3.),b=h2(vec2(i,2.),5.),c=h2(vec2(i,3.),7.); float n=floor(2.+pow(a,1.6)*17.); float an=(b-.5)*2.5+1.57; vec2 k=floor(vec2(cos(an),sin(an))*n+.5); float l=max(length(k),1.); float amp=.9/pow(l,1.25); float ph=dot(k,vUv)*6.2831853+c*6.283+.5*sin(6.2831853*vUv.x+c*9.)*.6; float s=sin(ph); float e=exp(1.2*(s-1.)); h+=amp*(e-.45); g+=amp*1.2*e*cos(ph)*k*.30; } o=vec4(clamp(g*.16+.5,0.,1.),clamp(h*.5+.5,0.,1.),1.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; renderer.setRenderTarget(rt); renderer.render(q, new THREE.Camera()); renderer.setRenderTarget(null); m.dispose(); return rt.texture;
}
