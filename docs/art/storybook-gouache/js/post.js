// Final pass: edges re-cut by the brush that painted them, paint relief, glow, paper tooth.
import * as THREE from 'three';

const VS = 'out vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export function makePost(renderer, uni) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh); const cam = new THREE.Camera();
  const mat = (fs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 uv0; out vec4 o;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
  const opt = { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const main = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const q = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, opt));
  const ext = mat(`uniform sampler2D t; uniform vec2 px; uniform float uNight; void main(){ vec4 s=vec4(0.); for(int i=0;i<4;i++){ vec2 d=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.); vec4 c=texture(t,uv0+d*px); float l=dot(c.rgb,vec3(.3,.6,.1)); s+=vec4(c.rgb*(c.a*.9+smoothstep(.86,1.,l)*.16*(1.-uNight)),1.); } o=s*.25; }`, { t: { value: null }, px: { value: new THREE.Vector2() }, uNight: uni.uNight });
  const blur = mat(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture(t,uv0).rgb*.227; c+=(texture(t,uv0+d*1.385).rgb+texture(t,uv0-d*1.385).rgb)*.316; c+=(texture(t,uv0+d*3.23).rgb+texture(t,uv0-d*3.23).rgb)*.0703; o=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const fin = mat(`uniform sampler2D tC,tA,tB0,tB1,tBrush; uniform vec2 px; uniform float uNight,uAmp,uDpr; uniform vec3 uGradeLo,uGradeHi,uVig;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    void main(){
      vec4 a=texture(tA,uv0); vec2 off=(a.xy-.5)*2.*uAmp*a.z*px; vec4 c4=texture(tC,uv0+off); vec3 c=mix(texture(tC,uv0).rgb,c4.rgb,.86);
      float e=uDpr*.9; float hx=texture(tA,uv0+vec2(px.x*e,0.)).w-texture(tA,uv0-vec2(px.x*e,0.)).w, hy=texture(tA,uv0+vec2(0.,px.y*e)).w-texture(tA,uv0-vec2(0.,px.y*e)).w;
      float rel=clamp((hx*.7-hy*.7),-.35,.35)*min(a.z*1.3,1.); c*=1.+rel*mix(.26,.20,uNight);
      vec3 b0=texture(tB0,uv0).rgb, b1=texture(tB1,uv0).rgb; c+=(b0*.6+b1*1.1)*mix(.55,1.35,uNight)*(1.-c*.55);
      float l=dot(c,vec3(.3,.59,.11)); c=mix(c*uGradeLo,c*uGradeHi,smoothstep(.1,.8,l)); 
      c=mix(c,c*c*(3.-2.*c),.22);
      vec2 v=(uv0-.5)*vec2(1.,.92); c=mix(c,c*uVig,smoothstep(.36,.78,length(v)));
      vec2 pp=gl_FragCoord.xy/uDpr; float tooth=texture(tBrush,pp/310.).b-.5+(h(floor(pp))-.5)*.5; c*=1.+tooth*.045;
      o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,1.);
    }`, { tC: { value: null }, tA: { value: null }, tB0: { value: null }, tB1: { value: null }, tBrush: uni.tBrush, px: { value: new THREE.Vector2() }, uNight: uni.uNight, uAmp: { value: 3 }, uDpr: { value: 1 }, uGradeLo: uni.uGradeLo, uGradeHi: uni.uGradeHi, uVig: uni.uVig });
  const draw = (m, rt) => { mesh.material = m; renderer.setRenderTarget(rt); renderer.render(scene, cam); };
  return {
    main,
    size(w, h, ref) { main.setSize(w, h); q[0].setSize(w >> 2, h >> 2); q[1].setSize(w >> 2, h >> 2); q[2].setSize(w >> 4, h >> 4); q[3].setSize(w >> 4, h >> 4); fin.uniforms.px.value.set(1 / w, 1 / h); ext.uniforms.px.value.set(1 / w, 1 / h); fin.uniforms.uAmp.value = 2.7 * ref; fin.uniforms.uDpr.value = Math.max(1, ref); },
    render(target = null) {
      ext.uniforms.t.value = main.textures[0]; draw(ext, q[0]);
      const B = (src, dst, x, y) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(x, y); draw(blur, dst); };
      let W = q[0].width, H = q[0].height; B(q[0], q[1], 1 / W, 0); B(q[1], q[0], 0, 1 / H); W = q[2].width; H = q[2].height; B(q[0], q[2], 1.4 / W, 0); B(q[2], q[3], 0, 1.4 / H); B(q[3], q[2], 2.6 / W, 0); B(q[2], q[3], 0, 2.6 / H);
      fin.uniforms.tC.value = main.textures[0]; fin.uniforms.tA.value = main.textures[1]; fin.uniforms.tB0.value = q[0].texture; fin.uniforms.tB1.value = q[3].texture; draw(fin, target);
    },
  };
}
