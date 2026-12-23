// Light that has bounced. The town is voxelised once, then a compute-style pass marches rays from
// half a million probes to gather sky, sun bounce, windows and lamps into a small irradiance volume.
import * as THREE from 'three';
import { L, F } from './geo.js';
import { COMMON, MAXL } from './shaders.js';
import { heightAt, inside, streetDist } from './town.js';

export const VOL = { min: [-60, -1.5, -58], n: [128, 34, 108], s: 1 };
const ALB = [[0.72, 0.7, 0.66], [0.27, 0.24, 0.2], [0.5, 0.45, 0.35], [0.62, 0.62, 0.62], [0.5, 0.5, 0.5], [0.15, 0.14, 0.13], [0.24, 0.22, 0.18], [0.07, 0.09, 0.025], [0.17, 0.15, 0.12], [0.7, 0.7, 0.7], [0.18, 0.14, 0.09], [0.24, 0.1, 0.06], [0.66, 0.66, 0.66], [0.5, 0.45, 0.4], [0.55, 0.55, 0.55], [0.5, 0.5, 0.5]];
export function voxelise(geos, leafGeos, solids) {
  const K = 2, W = VOL.n[0] * K, H = VOL.n[1] * K, D = VOL.n[2] * K, s = VOL.s / K, [mx, my, mz] = VOL.min, V = new Uint8Array(W * H * D * 4);
  const at = (x, y, z) => { const i = Math.floor((x - mx) / s), j = Math.floor((y - my) / s), k = Math.floor((z - mz) / s); return i < 0 || j < 0 || k < 0 || i >= W || j >= H || k >= D ? -1 : (k * H * W + j * W + i) * 4; };
  const lin = (c) => Math.pow(c / 255, 2.2);
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const x = mx + (i + 0.5) * s, z = mz + (k + 0.5) * s; const h = heightAt(x, z); if (h < -0.3) { V[(k * H * W + i) * 4 + 3] = 0; continue; } const st = streetDist(x, z)[0] < 0.4 || (z > -5 && x > -34 && x < 44); const c = st ? [98, 96, 92] : [92, 92, 58]; for (let j = 0; j < H && my + (j + 0.5) * s < h; j++) { const o = (k * H * W + j * W + i) * 4; V[o] = c[0]; V[o + 1] = c[1]; V[o + 2] = c[2]; V[o + 3] = 255; } }
  const put = (o, g, v, leaf) => { if (o < 0) return; const l = g.mat[v * 4], f = g.mat[v * 4 + 1], a = ALB[l]; if (f === F.LAMP || (V[o + 3] === 200 && f !== F.GLASS)) return; if (f === F.GLASS) { if (g.mat[v * 4 + 3] === 255) { return; } V[o] = 255; V[o + 1] = 190; V[o + 2] = 100; V[o + 3] = 200; return; } for (let q = 0; q < 3; q++) { const n = Math.sqrt(a[q] * lin(g.col[v * 4 + q])) * 255; V[o + q] = V[o + 3] === 255 && !leaf ? (V[o + q] * 3 + n) / 4 : n; } V[o + 3] = leaf ? Math.max(V[o + 3], 90) : 255; };
  const run = (g, leaf) => { const p = g.pos, ix = g.idx; for (let t = 0; t < g.ni; t += leaf ? 6 : 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; const e = Math.max(Math.abs(p[b] - p[a]), Math.abs(p[b + 1] - p[a + 1]), Math.abs(p[b + 2] - p[a + 2]), Math.abs(p[c] - p[a]), Math.abs(p[c + 1] - p[a + 1]), Math.abs(p[c + 2] - p[a + 2])); if (e < 0.06 && !leaf) continue; const n = Math.min(60, Math.ceil(e / 0.4)); for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const u = (i + 0.33) / n, v = (j + 0.33) / n, w = 1 - u - v; put(at(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v), g, ix[t], leaf); } } };
  for (const g of geos) run(g, false); for (const g of leafGeos) run(g, true);
  for (const [b, h] of solids) { const c = Math.cos(b.rot), q = Math.sin(b.rot), R = Math.hypot(b.w, b.d) / 2; for (let z = b.z - R; z < b.z + R; z += s) for (let x = b.x - R; x < b.x + R; x += s) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * q) > b.w / 2 - 0.4 || Math.abs(dx * q + dz * c) > b.d / 2 - 0.4) continue; for (let y = b.y - 1; y < b.y + h; y += s) { const o = at(x, y, z); if (o >= 0 && V[o + 3] === 0) { V[o] = V[o + 1] = V[o + 2] = 60; V[o + 3] = 255; } } } }
  const t = new THREE.Data3DTexture(V, W, H, D); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
const FS = /* glsl */`${COMMON}
uniform highp sampler3D tVox; uniform float zc,bounce,rays; uniform vec3 vn; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec4 vox(ivec3 c){ return texelFetch(tVox,c,0); }
vec3 lampAt(vec3 P,vec3 N){ vec3 o=vec3(0.); vec2 gu=(P.xz-gridInfo.xy)*gridInfo.zw; ivec4 id=ivec4(texture(tGrid,gu)*255.+.5); for(int i=0;i<4;i++){ int k=id[i]; if(k>=${MAXL}) continue; vec4 lp=lampP[k]; vec3 l=lp.xyz-P; float d2=dot(l,l),d=sqrt(d2),w=max(0.,1.-pow(d/lp.w,4.)); o+=lampC[k]*w*w/(d2+.5)*max(dot(N,l/d),.15); } return o*lampOn; }
void main(){ vec3 g=vec3(floor(vUv*vn.xy),zc); vec3 P=giMin+(g+.5)/giInv/vn; ivec3 dim=textureSize(tVox,0); vec3 q=(g+.5)*2.; 
 if(vox(ivec3(q)).a>.6){ vec3 best=q; float bd=99.; for(int z=-2;z<=2;z++)for(int y=-1;y<=2;y++)for(int x=-2;x<=2;x++){ vec3 o=vec3(x,y,z); float d=dot(o,o)-float(y)*.5; if(d<bd){ ivec3 c=ivec3(q+o); if(all(greaterThanEqual(c,ivec3(0)))&&all(lessThan(c,dim))&&vox(c).a<.6){bd=d;best=q+o;} } } q=best; }
 vec3 a=vec3(0),bx=vec3(0),by=vec3(0),bz=vec3(0); float N=rays;
 for(float i=0.;i<N;i++){ float y=1.-2.*(i+.5)/N,r=sqrt(1.-y*y),ph=i*2.39996323+dot(mod(g,2.),vec3(1.1,2.3,3.7)); vec3 d=vec3(r*cos(ph),y,r*sin(ph)); vec3 inv=1./(d+vec3(1e-6)); vec3 sg=sign(d); ivec3 c=ivec3(floor(q)); vec3 tm=((vec3(c)+max(sg,0.))-q)*inv,td=abs(inv); vec3 n=vec3(0,1,0); vec3 rad=vec3(0); float tr=1.; bool hit=false;
  for(int s=0;s<110;s++){ float t; if(tm.x<tm.y&&tm.x<tm.z){ t=tm.x; tm.x+=td.x; c.x+=int(sg.x); n=vec3(-sg.x,0,0);} else if(tm.y<tm.z){ t=tm.y; tm.y+=td.y; c.y+=int(sg.y); n=vec3(0,-sg.y,0);} else { t=tm.z; tm.z+=td.z; c.z+=int(sg.z); n=vec3(0,0,-sg.z);} 
   if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,dim))) break; vec4 v=vox(c); if(v.a<.1) continue; vec3 hp=giMin+(q+d*t)*.5/giInv/vn; vec3 al=v.rgb*v.rgb;
   if(v.a>.7&&v.a<.9){ rad+=tr*mix(vec3(.03),vec3(1.,.5,.17)*1.7,night); hit=true; break; }
   vec4 sq=sunM*vec4(hp+n*.25+sunDir*.35,1.); vec3 sc=sq.xyz*.5+.5; float sh=step(sc.z-.002,texture(tSun,sc.xy).r); vec3 e=sunCol*sh*max(dot(n,sunDir),.22)+lampAt(hp+n*.1,n);
   if(bounce>0.){ vec3 u=(hp+n*.6-giMin)*giInv; vec4 R=texture(gR,u),G=texture(gG,u),B=texture(gB,u); e+=max(vec3(R.x+.6667*dot(R.yzw,n),G.x+.6667*dot(G.yzw,n),B.x+.6667*dot(B.yzw,n)),0.)*giScale; }
   if(v.a<.6){ rad+=tr*.45*al*e; tr*=.55; continue; } rad+=tr*al*e; hit=true; break; }
  if(!hit){ if(d.y<-.02) rad+=tr*(sky(vec3(d.x,-d.y,d.z))*.22+vec3(.01,.02,.022)*(sunCol*.25+.3)); else rad+=tr*sky(d); }
  a+=rad; bx+=rad*d.x; by+=rad*d.y; bz+=rad*d.z; }
 a/=N; bx*=3./N; by*=3./N; bz*=3./N; o0=vec4(a.r,bx.r,by.r,bz.r); o1=vec4(a.g,bx.g,by.g,bz.g); o2=vec4(a.b,bx.b,by.b,bz.b); }`;
export const QVS = 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
function volume() { const [w, h, d] = VOL.n; const rt = new THREE.WebGL3DRenderTarget(w, h, d, { depthBuffer: false, type: THREE.HalfFloatType }); rt.textures = [0, 1, 2].map(() => { const t = new THREE.Data3DTexture(null, w, h, d); t.isRenderTargetTexture = true; t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = false; return t; }); return rt; }
// Two passes per time of day: a coarse first hit, then the full gather that reads it back as a bounce.
// use() finishes a volume at once; step() does a thin strip of a pending one, so the hour that is not
// showing gets baked in the background without anyone noticing.
const STRIPS = 8, SHARED = ['sunDir', 'sunCol', 'skyZen', 'skyHor', 'skyGlow', 'night', 'lampOn', 'sunM', 'tSun'];
export class GI {
  constructor(renderer, U, vox, rays) {
    this.r = renderer; this.U = U; this.rays = rays; this.tmp = volume(); this.vols = {}; this.env = {}; this.jobs = {};
    this.u = { ...U, tVox: { value: vox }, zc: { value: 0 }, bounce: { value: 0 }, rays: { value: rays }, vn: { value: new THREE.Vector3(...VOL.n) }, giScale: { value: 1 }, gR: { value: null }, gG: { value: null }, gB: { value: null } }; for (const k of SHARED) this.u[k] = { value: null };
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QVS, fragmentShader: FS, uniforms: this.u, depthTest: false, depthWrite: false }); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.cam = new THREE.Camera();
  }
  bind(v, U = this.U) { U.gR.value = v.textures[0]; U.gG.value = v.textures[1]; U.gB.value = v.textures[2]; }
  begin(name) { if (this.vols[name] || this.jobs[name]) return; this.jobs[name] = { v: volume(), pass: 0, z: 0, x: 0 }; }
  slice(name, whole) {
    const j = this.jobs[name], [w, h, d] = VOL.n, dst = j.pass ? j.v : this.tmp, src = j.pass ? this.tmp : j.v; if (!j.pass && !j.z && !j.x) this.r.setRenderTarget(j.v, 0);
    for (const k of SHARED) this.u[k].value = this.env[name][k]; this.bind(src, this.u); this.u.bounce.value = j.pass; this.u.rays.value = j.pass ? Math.round(this.rays * 0.65) : Math.round(this.rays * 0.4); this.u.zc.value = j.z;
    const sw = w / STRIPS; whole = whole && !j.x; dst.scissorTest = !whole; dst.scissor.set(j.x * sw, 0, sw, h); this.r.setRenderTarget(dst, j.z); this.r.render(this.quad, this.cam); dst.scissorTest = false; this.r.setRenderTarget(null);
    j.x = whole ? STRIPS : j.x + 1; if (j.x === STRIPS) { j.x = 0; if (++j.z === d) { j.z = 0; if (++j.pass === 2) { this.vols[name] = j.v; delete this.jobs[name]; } } }
  }
  step() { const n = Object.keys(this.jobs)[0]; if (n) this.slice(n, false); return !!n; }
  use(name) { for (const n of Object.keys(this.jobs)) if (n !== name) delete this.jobs[n]; this.begin(name); while (this.jobs[name]) this.slice(name, true); this.bind(this.vols[name]); }
}
// one small octahedral distance map per lamp, so lamplight stops at walls
export function lampShadows(renderer, scene, lp, lamps) {
  const S = 128, rt = new THREE.WebGLRenderTarget(S * 8, S * 8, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false }); const cube = new THREE.WebGLCubeRenderTarget(192, { format: THREE.RedFormat, type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); const cc = new THREE.CubeCamera(0.3, 14, cube);
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QVS, fragmentShader: `precision highp float; uniform samplerCube tC; in vec2 vUv; out vec4 o; void main(){ vec2 f=vUv*2.-1.; vec3 n=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y); float t=max(-n.y,0.); n.x+=n.x>=0.?-t:t; n.z+=n.z>=0.?-t:t; n=normalize(n); float d=textureLod(tC,n,0.).r; o=vec4(d<=0.?100.:d); }`, uniforms: { tC: { value: cube.texture } }, depthTest: false }); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; const cam = new THREE.Camera(); renderer.autoClear = true; renderer.setClearColor(0, 0);
  lamps.slice(0, MAXL).forEach((l, i) => { lp.value.set(...l.p); cc.position.set(...l.p); cc.updateMatrixWorld(true); cc.update(renderer, scene); rt.viewport.set((i % 8) * S, Math.floor(i / 8) * S, S, S); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(quad, cam); }); renderer.setRenderTarget(null); cube.dispose(); return rt.texture;
}
export function lampGrid(lamps, info, N = 128) {
  const D = new Uint8Array(N * N * 4).fill(255), w = 1 / info.z / N, h = 1 / info.w / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = info.x + (i + 0.5) * w, z = info.y + (j + 0.5) * h; const c = []; lamps.slice(0, MAXL).forEach((l, k) => { const d = Math.hypot(l.p[0] - x, l.p[2] - z); if (d < l.range + 0.8) c.push([l.power * Math.max(0.001, (1 - (d / (l.range + 0.8)) ** 4) ** 2) / (d * d + 4), k]); }); c.sort((a, b) => b[0] - a[0]); for (let q = 0; q < 4 && q < c.length; q++) D[(j * N + i) * 4 + q] = c[q][1]; }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
