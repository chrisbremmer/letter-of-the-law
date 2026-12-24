// HDR target -> ambient occlusion, lens blur, bloom -> grade. Few passes, half resolution where it cannot be seen.
// Made by stage.js. ease(n) sheds work while running: 1 fewer blur samples, 2 no ambient occlusion,
// 3 fewer still. No step needs a new shader: compiling one in the middle of a week stops a slow phone for a tenth of a second.
import * as THREE from 'three';
const VS = 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', H = 'precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;';
export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const S = this.S = { tC: { value: null }, tD: { value: null }, tH: { value: null }, tB: { value: null }, tL: { value: null }, tAO: { value: null }, uPx: { value: new THREE.Vector2() }, uProj: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2() }, uFocus: { value: 60 }, uAp: { value: 1 }, uExp: { value: 1 }, uTime: { value: 0 }, uMix: { value: 0 }, uAsp: { value: 1.6 }, uFade: { value: 1 }, uMid: { value: new THREE.Vector2(0.5, 0.5) }, uAoR: { value: 0.55 }, uBand: { value: 6 }, uDt: { value: q.dof || 20 }, uAoOn: { value: q.ao ? 1 : 0 } };
    const m = (f, d) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: S, vertexShader: VS, fragmentShader: H + f, depthTest: false, depthWrite: false, defines: d });
    const lin = 'uniform sampler2D tD; uniform vec2 uNF; float lz(vec2 u){ float d=textureLod(tD,u,0.).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }';
    this.ao = m(`${lin} uniform vec4 uProj; uniform vec2 uPx; uniform float uAoR; vec3 vp(vec2 u){ float z=lz(u); return vec3((u*2.-1.)*uProj.xy*z,-z); }
      void main(){ vec3 p=vp(v); if(p.z<-150.){ o=vec4(1.); return; } vec2 e=uPx; vec3 a=vp(v+vec2(e.x,0.))-p,b=p-vp(v-vec2(e.x,0.)),c=vp(v+vec2(0.,e.y))-p,d=p-vp(v-vec2(0.,e.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy)); float R=uAoR; vec2 sr=R/(-p.z)/uProj.xy*.5; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float s=0.; for(int i=0;i<AOS;i++){ float k=(float(i)+.5)/float(AOS); float an=(float(i)+j)*2.39996; vec2 u=v+vec2(cos(an),sin(an))*sr*sqrt(k); vec3 q=vp(u)-p; float l2=dot(q,q); s+=max(0.,dot(q,n)-.012*-p.z*.05-.012)/(l2+.012)*clamp(1.5-l2/(R*R),0.,1.); } o=vec4(clamp(1.-s*R*1.5/float(AOS)*1.0,0.,1.),0.,0.,1.); }`, { AOS: q.ao || 8 });
    this.half = m(`uniform sampler2D tC,tAO; uniform vec2 uPx; ${lin} uniform float uFocus,uAp; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 u=v+(vec2(i&1,i>>1)-.5)*uPx; vec3 s=min(texture(tC,u).rgb,vec3(24.)); float k=1./(1.+max(s.r,max(s.g,s.b))); c+=s*k; w+=k; } c/=w; float z=lz(v); float coc=clamp((z-uFocus)/z*uAp,-1.,1.); o=vec4(c,coc*.5+.5); }`);
    this.dof = m(`uniform sampler2D tH; uniform vec2 uPx; uniform int uDt; void main(){ vec4 c=texture(tH,v); float r0=abs(c.a*2.-1.); vec3 s=c.rgb; float w=1.; float j=0.; for(int i=1;i<uDt;i++){ float k=sqrt(float(i)/float(uDt)); float a=float(i)*2.39996+j; vec4 q=texture(tH,v+vec2(cos(a),sin(a))*k*DR*uPx); float cq=abs(q.a*2.-1.); float ww=smoothstep(k-.25,k+.05,q.a<c.a-.03?cq:min(cq,r0+.05)); s+=q.rgb*ww; w+=ww; } o=vec4(s/w,c.a); }`, { DR: '9.0' });
    this.bright = m('uniform sampler2D tH; void main(){ vec3 c=texture(tH,v).rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.9,2.6,l),1.); }');
    this.down = m('uniform sampler2D tB; uniform vec2 uPx; void main(){ vec2 e=uPx; o=vec4((texture(tB,v).rgb*4.+texture(tB,v+e).rgb+texture(tB,v-e).rgb+texture(tB,v+vec2(e.x,-e.y)).rgb+texture(tB,v+vec2(-e.x,e.y)).rgb)/8.,1.); }');
    this.up = m('uniform sampler2D tB; uniform vec2 uPx; void main(){ vec2 e=uPx; vec3 s=texture(tB,v+vec2(-e.x*2.,0.)).rgb+texture(tB,v+vec2(e.x*2.,0.)).rgb+texture(tB,v+vec2(0.,e.y*2.)).rgb+texture(tB,v-vec2(0.,e.y*2.)).rgb+2.*(texture(tB,v+e).rgb+texture(tB,v-e).rgb+texture(tB,v+vec2(e.x,-e.y)).rgb+texture(tB,v+vec2(-e.x,e.y)).rgb); o=vec4(s/12.*.92,1.); }'); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.final = m(`uniform sampler2D tC,tL,tB,tAO; uniform vec2 uPx; ${lin} uniform float uFocus,uAp,uExp,uTime,uMix,uAsp,uFade,uAoOn; uniform vec2 uMid;
      vec3 film(vec3 x){ x=max(x-.0015,0.); return (x*(5.6*x+.42))/(x*(5.1*x+1.55)+.36); }
      void main(){ vec3 c=texture(tC,v).rgb; float z=lz(v); 
      #if AOS>0
      if(uAoOn>.5){ float ao=0.,aw=0.; for(int i=0;i<4;i++){ vec2 u=v+(vec2(i&1,i>>1)*2.-1.)*uPx*vec2(1.5,1.5); float zz=lz(u),w=1./(.02+abs(zz-z)); ao+=texture(tAO,u).r*w; aw+=w; } ao/=aw; float lum=dot(c,vec3(.3,.6,.1)); ao=mix(ao,1.,smoothstep(1.2,3.,lum)); c*=mix(mix(vec3(.46,.36,.42),vec3(.34,.30,.42),uMix)*ao,vec3(1.),ao); }
      #endif
      float coc=clamp((z-uFocus)/z*uAp,-1.,1.); vec4 l=texture(tL,v); float k=max(smoothstep(.06,.30,abs(coc)),smoothstep(.12,.4,-(l.a*2.-1.))); c=mix(c,l.rgb,k); vec3 b=texture(tB,v).rgb; c+=b*mix(.034,.085,uMix); c*=uExp;
      vec2 q=(v-uMid)*vec2(min(uAsp,1.7)/1.5,1.); float vg=1.-.42*smoothstep(.30,.95,length(q)); c*=vg; c=film(c);
      float y=dot(c,vec3(.25,.65,.1)); c=mix(vec3(y),c,mix(1.10,1.12,uMix)); vec3 sh=mix(vec3(.97,.97,1.07),vec3(.92,.97,1.13),uMix),hl=mix(vec3(1.015,1.0,.975),vec3(1.05,1.0,.92),uMix); c*=mix(sh,hl,smoothstep(.05,.7,y)); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*.017*(1.-y*.6); o=vec4(c*uFade,1.); }`, { AOS: q.ao });
    this.bl = []; this.level = 0;
  }
  size(w, h) {
    if (this.main && this.w === w && this.h === h) return;
    this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    for (const t of [this.main, this.aoT, this.hT, this.dT, ...this.bl]) t?.dispose();
    const hd = this.q.f11 === 0 ? {} : { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }; this.main = new THREE.WebGLRenderTarget(w, h, { ...o, ...hd, depthBuffer: true, samples: this.q.msaa }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.aoT = new THREE.WebGLRenderTarget(a, b, { ...o, type: THREE.UnsignedByteType }); this.hT = new THREE.WebGLRenderTarget(a, b, o); this.dT = new THREE.WebGLRenderTarget(a, b, o); this.bl = []; for (let i = 0; i < 6; i++) this.bl.push(new THREE.WebGLRenderTarget(Math.max(2, a >> (i + 1)), Math.max(2, b >> (i + 1)), o));
  }
  ease(n) {
    if (n === this.level) return; this.level = n; const dt = Math.max(6, Math.round((this.q.dof || 20) * [1, 0.7, 0.6, 0.45][n])), ao = n >= 2 ? 0 : this.q.ao; this.aoOff = !ao;
    this.S.uDt.value = dt; this.S.uAoOn.value = ao ? 1 : 0;
  }
  dispose() { for (const t of [this.main, this.aoT, this.hT, this.dT, ...this.bl]) t?.dispose(); for (const m of [this.ao, this.half, this.dof, this.bright, this.down, this.up, this.final]) m.dispose(); this.quad.geometry.dispose(); }
  get mats() { return [...(this.q.ao ? [this.ao] : []), this.half, this.dof, this.bright, this.down, this.up, this.final]; }
  pass(m, t, clear) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.quad, this.cam); }
  render(cam, out = null) {
    const S = this.S, t = Math.tan(cam.fov * Math.PI / 360); S.uProj.value.set(t * cam.aspect, t, 0, 0); S.uNF.value.set(cam.near, cam.far); S.uAsp.value = cam.aspect; S.tD.value = this.main.depthTexture; S.tC.value = this.main.texture; const full = S.uPx.value.set(1 / this.w, 1 / this.h);
    if (this.q.ao && !this.aoOff) { full.set(1 / this.w, 1 / this.h); this.pass(this.ao, this.aoT); S.tAO.value = this.aoT.texture; } this.pass(this.half, this.hT); S.tH.value = this.hT.texture; S.uPx.value.set(1 / this.hT.width, 1 / this.hT.height); this.pass(this.dof, this.dT); S.tL.value = this.dT.texture;
    this.pass(this.bright, this.bl[0]); for (let i = 1; i < 6; i++) { S.tB.value = this.bl[i - 1].texture; S.uPx.value.set(1 / this.bl[i - 1].width, 1 / this.bl[i - 1].height); this.pass(this.down, this.bl[i]); } const ac = this.r.autoClear; this.r.autoClear = false; for (let i = 5; i > 0; i--) { S.tB.value = this.bl[i].texture; S.uPx.value.set(0.5 / this.bl[i].width, 0.5 / this.bl[i].height); this.pass(this.up, this.bl[i - 1]); } this.r.autoClear = ac;
    S.tB.value = this.bl[0].texture; S.uPx.value.set(1 / this.w, 1 / this.h); this.pass(this.final, out);
  }
}
