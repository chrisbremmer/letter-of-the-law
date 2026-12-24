// Irradiance volume. The carved town is splatted into a coloured voxel grid, then the GPU marches rays from
// every voxel to gather painted sky, one bounce of coloured light and every lantern, with real occlusion.
// Made by stage.js. `mats` can be compiled before there is a town; then splat(), then bake().
import * as THREE from 'three';
import { L } from './builder.js';

export class Volume {
  constructor(min, max, vox, dirs) {
    this.min = min; this.vox = vox; this.n = [0, 1, 2].map((i) => Math.ceil((max.getComponent(i) - min.getComponent(i)) / vox)); this.size = new THREE.Vector3(...this.n).multiplyScalar(vox);
    const N = this.n[0] * this.n[1] * this.n[2]; this.acc = new Float32Array(N * 4); this.em = new Float32Array(N);
    this.shaders(dirs);
  }
  splat(b) { // b: Builder
    const [nx, ny, nz] = this.n, s = 1 / this.vox, A = this.acc, { x: mx, y: my, z: mz } = this.min, P = b.pos, I = b.idx, C = b.col, M = b.mat;
    for (let t = 0; t < b.ni; t += 3) {
      const i = I[t], j = I[t + 1], k = I[t + 2], lay = M[i * 4 + 2]; if (lay === L.GLASS) { /* glass still occludes */ }
      const ax = (P[i * 3] - mx) * s, ay = (P[i * 3 + 1] - my) * s, az = (P[i * 3 + 2] - mz) * s, ux = (P[j * 3] - P[i * 3]) * s, uy = (P[j * 3 + 1] - P[i * 3 + 1]) * s, uz = (P[j * 3 + 2] - P[i * 3 + 2]) * s, vx = (P[k * 3] - P[i * 3]) * s, vy = (P[k * 3 + 1] - P[i * 3 + 1]) * s, vz = (P[k * 3 + 2] - P[i * 3 + 2]) * s;
      const glow = lay === L.GLASS && b.uv[i * 3 + 2] < 0.8 ? 1 : lay === L.LAMP ? 4 : 0; const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, area = Math.sqrt(cx * cx + cy * cy + cz * cz) * 0.5; if (area < 0.004) continue;
      const n = Math.max(1, Math.ceil(Math.sqrt(area * 2) * 1.7)), w = area / (n * n), r = (C[i * 4] / 255) ** 2, g = (C[i * 4 + 1] / 255) ** 2, bl = (C[i * 4 + 2] / 255) ** 2;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        let u = (a + 0.5) / n, v = (c + 0.5) / n; if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const x = Math.floor(ax + ux * u + vx * v), y = Math.floor(ay + uy * u + vy * v), z = Math.floor(az + uz * u + vz * v);
        if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue; const o = (x + nx * (y + ny * z)) * 4; A[o] += r * w; A[o + 1] += g * w; A[o + 2] += bl * w; A[o + 3] += w; if (glow) this.em[o >> 2] += w * glow;
      }
    }
  }
  /** One slice of nothing with each shader, so that the card has them ready. */
  warm(renderer, state) {
    const rt = target(1, 1, 1, 2), r1 = target(1, 1, 1, 1); this.set(state, 0); for (const [m, t] of [[this.mats[0], r1], [this.mats[1], rt]]) this.slice(renderer, m, t, 0);
    renderer.setRenderTarget(null); rt.dispose(); r1.dispose();
  }
  set(s, lamps) {
    const u = this.uni; u.uKeyDir.value = s.keyDir; u.uKeyCol.value = s.keyCol; u.uTop.value = s.top; u.uHor.value = s.hor; u.uFront.value = s.front; u.uLow.value = s.low;
    u.uLampN.value = s.lamps ? lamps : 0; u.uGlow.value = s.lamps ? 1.6 : 0; u.tRad.value = null;
  }
  slice(renderer, m, rt, z) { this.quad.material = m; this.uni.uSlice.value = z; renderer.setRenderTarget(rt, z); renderer.render(this.quad, this.cam); }
  /** states: light plots. Returns for each [light and sky, direction, what the voxels themselves send out] */
  async bake(renderer, states, lamps) {
    const [nx, ny, nz] = this.n, N = nx * ny * nz, d = new Uint8Array(N * 4), A = this.acc;
    for (let i = 0; i < N; i++) { const w = A[i * 4 + 3]; if (w > 0.02) { d[i * 4] = Math.min(255, A[i * 4] / w * 255); d[i * 4 + 1] = Math.min(255, A[i * 4 + 1] / w * 255); d[i * 4 + 2] = Math.min(255, A[i * 4 + 2] / w * 255); d[i * 4 + 3] = Math.min(255, w * 380); } }
    const occ = new THREE.Data3DTexture(d, nx, ny, nz); occ.format = THREE.RGBAFormat; occ.minFilter = occ.magFilter = THREE.LinearFilter; occ.wrapS = occ.wrapT = occ.wrapR = THREE.ClampToEdgeWrapping; occ.needsUpdate = true;
    const eu = new Uint8Array(N); for (let i = 0; i < N; i++) eu[i] = Math.min(255, this.em[i] * 420); const emi = new THREE.Data3DTexture(eu, nx, ny, nz); emi.format = THREE.RedFormat; emi.minFilter = emi.magFilter = THREE.LinearFilter; emi.unpackAlignment = 1; emi.wrapS = emi.wrapT = emi.wrapR = THREE.ClampToEdgeWrapping; emi.needsUpdate = true;
    const ld = new Float32Array(256 * 2 * 4); lamps.slice(0, 256).forEach((l, i) => { ld.set([l.p.x, l.p.y, l.p.z, l.radius, l.color[0] * l.power, l.color[1] * l.power, l.color[2] * l.power, 0], i * 8); });
    const lt = new THREE.DataTexture(ld, 2, 256, THREE.RGBAFormat, THREE.FloatType); lt.needsUpdate = true;
    const { uni } = this, [mRad, mGather] = this.mats; uni.tEm.value = emi; uni.tOcc.value = occ; uni.tLamps.value = lt;
    const run = async (m, rt) => { for (let z = 0; z < nz; z++) { this.slice(renderer, m, rt, z); if (z % 24 === 23) await new Promise((r) => setTimeout(r)); } renderer.setRenderTarget(null); }, out = [];
    for (const s of states) {
      this.set(s, Math.min(256, lamps.length)); const rad = target(nx, ny, nz, 1); await run(mRad, rad); uni.tRad.value = rad.texture;
      const all = target(nx, ny, nz, 2); await run(mGather, all); out.push([...all.textures, rad.texture]);
    }
    occ.dispose(); emi.dispose(); lt.dispose(); this.acc = this.em = null; for (const m of this.mats) m.dispose(); this.quad.geometry.dispose(); return out;
  }
  shaders(dirs) {
    const [nx, ny, nz] = this.n; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const common = `precision highp float; precision highp sampler3D; precision highp sampler2D; uniform sampler3D tOcc,tRad,tEm; uniform float uGlow; uniform sampler2D tLamps; uniform vec3 uN,uMin,uKeyDir,uKeyCol,uTop,uHor,uFront,uLow; uniform float uVox,uSlice; uniform int uLampN; in vec2 vUv;
      float occ(vec3 g){ return textureLod(tOcc,g/uN,0.).a; }
      float vis(vec3 g,vec3 d,float len){ float t=1.7; for(int i=0;i<40;i++){ if(t>len) break; vec3 q=g+d*t; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,uN))) break; if(occ(q)>.42) return 0.; t+=.8+t*.02; } return 1.; }`;
    const vs = 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
    const uni = this.uni = { tEm: { value: null }, uGlow: { value: 0 }, tOcc: { value: null }, tRad: { value: null }, tLamps: { value: null }, uN: { value: new THREE.Vector3(nx, ny, nz) }, uMin: { value: this.min }, uVox: { value: this.vox }, uSlice: { value: 0 }, uLampN: { value: 0 }, uKeyDir: { value: null }, uKeyCol: { value: null }, uTop: { value: null }, uHor: { value: null }, uFront: { value: null }, uLow: { value: null } };
    const mat = (f, def = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: vs, fragmentShader: common + f, depthTest: false, depthWrite: false, defines: def });
    // pass 1: light leaving each voxel
    const mRad = mat(`out vec4 o; void main(){ vec3 g=vec3(gl_FragCoord.xy,uSlice+.5); vec4 a=textureLod(tOcc,g/uN,0.); if(a.a<.02){ o=vec4(0.); return; } vec3 gr=vec3(occ(g-vec3(1.5,0,0))-occ(g+vec3(1.5,0,0)),occ(g-vec3(0,1.5,0))-occ(g+vec3(0,1.5,0)),occ(g-vec3(0,0,1.5))-occ(g+vec3(0,0,1.5))); vec3 n=normalize(gr+vec3(0.,.02,0.)); float nl=max(dot(n,uKeyDir),0.); vec3 r=uKeyCol*nl*(nl>0.?vis(g+n*1.2,uKeyDir,90.):0.)+mix(uHor,uTop,.5+.5*n.y)*.35;
      vec3 w=uMin+g*uVox; for(int i=0;i<uLampN;i++){ vec4 p=texelFetch(tLamps,ivec2(0,i),0); vec3 d=p.xyz-w; float l=length(d); if(l<p.w*.7){ float k=max(dot(n,d/l),0.)*pow(1.-l/p.w,2.)/(l*l+.35); r+=texelFetch(tLamps,ivec2(1,i),0).rgb*k; } } o=vec4(a.rgb*r+vec3(1.,.55,.22)*textureLod(tEm,g/uN,0.).r*uGlow,a.a); }`);
    // pass 2: gather
    const mGather = mat(`layout(location=0) out vec4 o; layout(location=1) out vec4 o1; void main(){ vec3 g=vec3(gl_FragCoord.xy,uSlice+.5); vec3 e=vec3(0.),dir=vec3(0.); float sky=0.,sw=0.;
      for(int i=0;i<DIRS;i++){ float k=float(i)+.5; float y=1.-2.*k/float(DIRS),r=sqrt(1.-y*y),p=k*2.399963; vec3 d=vec3(cos(p)*r,y,sin(p)*r); float t=1.6; vec3 c=vec3(0.); bool hit=false; for(int s=0;s<24;s++){ vec3 q=g+d*t; if(q.y<0.||any(greaterThan(q,uN))||q.x<0.||q.z<0.) break; vec4 h=textureLod(tRad,q/uN,0.); if(h.a>.42){ c=h.rgb/h.a; hit=true; break; } t+=.85+t*.11; }
        if(!hit){ if(d.y<-.05) c=uLow; else { float u=d.y; c=mix(uHor,uTop,smoothstep(0.,.7,u)); c=mix(c,uFront,smoothstep(.1,.9,d.z)*(1.-u*.6)); sky+=1.; } } if(d.y>-.05) sw+=1.; e+=c; dir+=d*dot(c,vec3(.3,.55,.15)); }
      float iv=1./float(DIRS); e*=iv; dir*=iv; sky/=sw; vec3 w=uMin+g*uVox;
      for(int i=0;i<uLampN;i++){ vec4 p=texelFetch(tLamps,ivec2(0,i),0); vec3 q=p.xyz-w; float l=length(q); if(l<p.w){ float f=1.-l/p.w; float a=f*f/(l*l+.3); vec3 dd=q/max(l,.01); float v=vis(g,dd,l/uVox-2.); vec3 c=texelFetch(tLamps,ivec2(1,i),0).rgb*a*v*.5; e+=c; dir+=dd*dot(c,vec3(.3,.55,.15)); } }
      o=vec4(e,sky); o1=vec4(dir/max(dot(e,vec3(.3,.55,.15)),1e-4),1.);
      }`, { DIRS: dirs });
    this.mats = [mRad, mGather];
  }
}
/** An empty volume on the card, or several of one size drawn together. */
function target(x, y, z, count) {
  const r = new THREE.WebGL3DRenderTarget(x, y, z, { depthBuffer: false, count });
  for (const t of r.textures) Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping });
  return r;
}
