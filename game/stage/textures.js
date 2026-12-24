// Tiling material library, painted on the GPU at load: grain, brush strokes, gouge marks, felt, linen, brass.
import * as THREE from 'three';
export const LAYERS = 11;
const FRAG = /* glsl */`precision highp float; precision highp int;
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform float uLayer; uniform float uRes;
uint h1(uvec2 p){ p=p*uvec2(1664525u,1013904223u)+uvec2(17u,59u); p.x+=p.y*1664525u; p.y+=p.x*1013904223u; p^=p>>16u; p.x+=p.y*1664525u; return p.x^(p.x>>16u); }
float hh(vec2 p,vec2 per,float s){ p=mod(p,per); return float(h1(uvec2(p)+uvec2(uint(s)*131u,uint(s)*57u))&0xffffffu)/16777215.; }
float vn(vec2 p,vec2 per,float s){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hh(i,per,s),hh(i+vec2(1,0),per,s),f.x),mix(hh(i+vec2(0,1),per,s),hh(i+vec2(1,1),per,s),f.x),f.y); }
float fb(vec2 u,vec2 per,float s){ float a=.5,v=0.; for(int i=0;i<5;i++){ v+=a*vn(u*per,per,s+float(i)); per*=2.; a*=.5; } return v/.97; }
struct S{ vec3 c; float h; float r; float ao; };
float ringf(vec2 u,out float knot){ knot=0.; vec2 w=u; 
  for(int i=0;i<3;i++){ vec2 c=vec2(hh(vec2(i,1),vec2(99),7.),hh(vec2(i,2),vec2(99),7.)); vec2 d=u-c; d-=floor(d+.5); float k=exp(-dot(d*vec2(7.,22.),d*vec2(7.,22.))); w.y+=k*.045*sign(d.y+1e-4)*(1.-exp(-abs(d.y)*90.)); knot=max(knot,smoothstep(.55,.95,exp(-dot(d*vec2(16.,30.),d*vec2(16.,30.))))); }
  float q=w.y*13.+1.6*fb(w,vec2(1,4),3.)+.35*fb(w,vec2(3,20),5.); return fract(q); }
S wood(vec2 u,float dark){ S s; float k; float r=ringf(u,k); float late=smoothstep(.25,.93,r)*(1.-smoothstep(.93,1.,r)); float fib=fb(u,vec2(5,150),11.); float pore=smoothstep(.70,.86,vn(u*vec2(26,330),vec2(26,330),21.));
  float t=late*.62+fib*.30+.12*fb(u,vec2(2,3),31.); s.c=mix(vec3(1.,.97,.92),vec3(.60,.46,.34),t); s.c*=1.-pore*.28; s.c=mix(s.c,vec3(.34,.21,.13),k*.85); s.h=.55-late*.12-fib*.18-pore*.25; s.r=.5+fib*.25+pore*.2-late*.1; s.ao=1.-pore*.35; return s; }
S bricks(vec2 u,vec2 n,float gap,float rnd,float seed){ S s; vec2 p=u*n; float row=floor(p.y); p.x+=.5*mod(row,2.)+(hh(vec2(3,row),n,seed)-.5)*.3; vec2 id=floor(p),f=fract(p)-.5; id.x=mod(id.x,n.x); float a=hh(id,n,seed+1.),b=hh(id,n,seed+2.),c=hh(id,n,seed+3.);
  vec2 asp=vec2(1.,n.x/n.y); f*=1.+.10*vec2(b,c); f*=mat2(cos((a-.5)*.12),sin((a-.5)*.12),-sin((a-.5)*.12),cos((a-.5)*.12)); vec2 q=abs(f)*asp-(.5*asp-gap-rnd); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rnd; 
  float e=smoothstep(.02,-.055,d); s.h=e*(.34+.26*a); s.c=vec3(.84+.40*(b-.5))*mix(vec3(.93,.96,1.05),vec3(1.07,.98,.86),c); s.c=mix(vec3(.64,.58,.54),s.c,smoothstep(.03,-.02,d)); s.ao=mix(.66,1.,smoothstep(.03,-.05,d)); s.r=mix(.9,.62,e); return s; }
float gouge(vec2 u,vec2 n,float sd){ vec2 p=u*n,i=floor(p); float m=9.,m2=9.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=i+vec2(x,y); vec2 c=g+vec2(hh(g,n,sd),hh(g,n,sd+1.)); float a=(hh(g,n,sd+2.)-.5)*.7; vec2 d=p-c; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; float q=dot(d,d)*(.9+.3*hh(g,n,sd+4.)); if(q<m){m2=m;m=q;} else m2=min(m2,q); } return clamp(m*.9,0.,1.); }
S mat(vec2 u){ S s; int L=int(uLayer+.5);
  if(L==0){ S w=wood(u,0.); float br=fb(u,vec2(4,70),41.),big=fb(u,vec2(3,5),43.); float ridge=fb(u,vec2(2,180),45.); s.h=.5+(br-.5)*.42+(w.h-.5)*.55+(ridge-.5)*.25; s.c=vec3(.93)*(1.+(br-.5)*.16+(big-.5)*.20)*mix(1.,.9,smoothstep(.55,.25,w.h)); s.c*=mix(vec3(1.02,1.,.97),vec3(.97,1.,1.03),big); s.r=.5+(br-.5)*.5+(big-.5)*.4; s.ao=mix(.86,1.,smoothstep(.2,.5,s.h)); }
  else if(L==1) s=wood(u,0.);
  else if(L==2){ s=wood(u.xy,1.); s.c=pow(s.c,vec3(1.5)); s.h=mix(.5,s.h,.5); s.r*=.8; }
  else if(L==3){ float a=fb(u,vec2(60,60),51.),b=fb(u+vec2(a*.02,0.),vec2(130,40),53.),c=fb(u,vec2(5,5),55.),d=fb(u,vec2(40,130),57.); s.h=.3*a+.35*b+.35*d; s.c=vec3(.88)*(1.+(s.h-.5)*.7+(c-.5)*.32); s.r=.9; s.ao=.7+.3*s.h*1.4; }
  else if(L==4){ float sl=fb(u,vec2(5,150),61.)*.5+fb(u,vec2(150,5),62.)*.5, big=fb(u,vec2(4,4),63.), sb=smoothstep(.60,.78,vn(u*vec2(9,150),vec2(9,150),64.)); s.h=.3+(sl-.5)*.55+sb*.08; s.c=vec3(.93)*(1.+(sl-.5)*.42+(big-.5)*.12); s.r=.9; s.ao=.92+.08*s.h; }
  else if(L==5){ float a=fb(u,vec2(3,260),71.),b=fb(u,vec2(6,6),73.),sc=smoothstep(.80,.9,vn(u*vec2(7,240),vec2(7,240),77.)); float pit=smoothstep(.62,.78,fb(u,vec2(22,22),79.)); s.h=.5+(a-.5)*.3-pit*.18; s.c=mix(vec3(1.,.98,.95),vec3(.50,.42,.34),pit*.55+smoothstep(.45,.8,b)*.3); s.r=.45+(a-.5)*.4+pit*.35+(b-.5)*.5; s.ao=1.-pit*.3; }
  else if(L==6){ float g=gouge(u,vec2(9,14),81.); S w=wood(u,0.); s.h=g*.9+(w.h-.5)*.12; s.c=vec3(.86+.16*g)*(1.+(fb(u,vec2(4,4),85.)-.5)*.3)*mix(1.,.94,1.-w.c.g); s.r=.55+(fb(u,vec2(8,60),87.)-.5)*.4; s.ao=.80+.2*smoothstep(0.,.35,g); }
  else if(L==7){ // cobbles: uneven courses of small rounded stones, shallow joints, low contrast so people read on top
    vec2 n=vec2(17.,23.), p=(u+(vec2(fb(u,vec2(4,4),97.),fb(u,vec2(5,5),98.))-.5)*vec2(.05,.04))*n; float row=floor(p.y); vec2 i=floor(p); float m=9.,m2=9.; vec2 id=i;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=i+vec2(x,y); float od=mod(g.y,2.)*.5; vec2 c=g+vec2(.5+od+(hh(g,n,91.)-.5)*.62,.5+(hh(g,n,92.)-.5)*.34); vec2 d=(p-c)*vec2(.80,1.06); float q=length(d)-(hh(g,n,94.)-.5)*.16; if(q<m){ m2=m; m=q; id=g; } else m2=min(m2,q); }
    float e=smoothstep(.02,.30,m2-m),a=hh(id,n,95.),b=hh(id,n,96.); float g=gouge(u,vec2(17,25),93.); s.h=e*(.42+.10*a)+g*.07; s.c=vec3(.90+.30*(a-.5))*mix(vec3(1.06,1.,.92),vec3(.93,.98,1.07),b); s.c=mix(vec3(.66,.61,.57),s.c,smoothstep(.02,.14,m2-m)); s.c*=1.+(g-.4)*.14; s.ao=mix(.74,1.,smoothstep(.0,.2,m2-m)); s.r=mix(.85,.60,e); }
  else if(L==8){ float n=9.; float y=u.y*n,row=floor(y),f=fract(y); float a=hh(vec2(row,1),vec2(n,99),101.),j=fract(u.x*1.+a); float jj=min(j,1.-j)*180.; S w=wood(u+vec2(a,0.),0.); float br=fb(u,vec2(4,90),103.); s.h=(1.-f)*.75*smoothstep(0.,.05,f)+.0+(w.h-.5)*.18+(br-.5)*.12; s.h*=smoothstep(.0,1.,jj); s.c=vec3(.93)*(1.+(a-.5)*.14+(br-.5)*.12); s.ao=mix(.42,1.,smoothstep(1.,.82,f))*mix(.5,1.,smoothstep(0.,1.2,jj)); s.r=.55+(br-.5)*.4; }
  else if(L==10){ vec2 q=u+(vec2(fb(u,vec2(3,3),121.),fb(u,vec2(3,3),122.))-.5)*.16; float a=fb(q,vec2(3,10),123.),b=fb(q,vec2(7,24),125.); float rd=1.-abs(2.*a-1.),r2=1.-abs(2.*b-1.); s.h=pow(rd,2.2)*.72+pow(r2,2.)*.16; s.c=vec3(s.h); s.r=.5; s.ao=s.h; } // silk folds
  else { s=bricks(u,vec2(5,10),.03,.05,111.); float g=gouge(u,vec2(15,24),113.); s.h=s.h*.8+g*.25; s.c*=(1.+(g-.4)*.24)*(1.+(fb(u,vec2(3,3),115.)-.5)*.3); }
  return s; }
void main(){ float e=1./uRes; S s=mat(vUv); o=vec4(clamp(s.c*.8,0.,1.),clamp(s.h,0.,1.));
  float k=uLayer>5.5?(uLayer>6.5&&uLayer<7.5?5.5:uLayer>9.5?16.:9.):uLayer>3.5?5.:uLayer>2.5?4.5:4.;
  float hx=mat(vUv+vec2(e,0)).h-mat(vUv-vec2(e,0)).h, hy=mat(vUv+vec2(0,e)).h-mat(vUv-vec2(0,e)).h; vec3 n=normalize(vec3(-hx*k,-hy*k,1.));
  o1=vec4(n.xy*.5+.5,clamp(s.r,0.,1.),clamp(s.ao,0.,1.)); }`;

/** tA is colour and height, tN is relief, roughness and shade: both come out of one pass. paint() when `mat` has been compiled. */
export function makeTextures(renderer, size, aniso = 8) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { depthBuffer: false, count: 2 });
  for (const t of rt.textures) Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping, wrapR: THREE.ClampToEdgeWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
    mipmapsAutoUpdate: false, anisotropy: Math.min(aniso, renderer.capabilities.getMaxAnisotropy()) });
  const mat = quad.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: {
    uLayer: { value: 0 }, uRes: { value: size } }, fragmentShader: FRAG,
    vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }' });
  return { tA: rt.textures[0], tN: rt.textures[1], mat, paint() {
    for (let i = 0; i < LAYERS; i++) { if (i === LAYERS - 1) for (const t of rt.textures) t.mipmapsAutoUpdate = true;
      mat.uniforms.uLayer.value = i; renderer.setRenderTarget(rt, i); renderer.render(quad, cam); }
    renderer.setRenderTarget(null); mat.dispose(); quad.geometry.dispose(); } };
}
