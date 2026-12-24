// Effects that are drawn, not baked: what polished things mirror, the shade under feet, the red thread, rain and snow.
// Made by stage.js, which calls the mirror when the light changes, contacts and thread once a frame. Each is one draw call.
import * as THREE from 'three';
import { ground } from './layout.js';
import { HOUSE, U } from './material.js';

/**
 * The unseen theatre (painted sky, battens, footlights) as a small folded sphere, one slice for each roughness. Working it out for every
 * pixel cost most of a millisecond at 1440p; reading it back costs next to nothing.
 */
export function makeMirror(renderer, n = 48, layers = 8) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, layers, { depthBuffer: false }), t = rt.texture; Object.assign(t, {
    format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping });
  const slice = { value: 0 }, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3,
    depthTest: false, depthWrite: false, uniforms: { ...U, uSlice: slice },
    vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; out vec4 o;
      uniform vec3 uKeyDir,uKeyCol,uRimDir,uRimCol,uSky,uFloor,uFoot; uniform float uSlice; ${HOUSE}
      void main(){ vec2 p=(gl_FragCoord.xy-.5)/${(n - 1).toFixed(1)}*2.-1.; vec3 r=vec3(p.x,1.-abs(p.x)-abs(p.y),p.y);
        if(r.y<0.) r.xz=(1.-abs(r.zx))*vec2(r.x<0.?-1.:1.,r.z<0.?-1.:1.);
        float s=uSlice/${(layers - 1).toFixed(1)}; o=vec4(house0(normalize(r),max(s*s,.0009)),1.); }` })),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; U.tHouse.value = t; U.uHouse.value.set(n, layers);
  let due = 0, at = 0;
  return {
    mat: quad.material,
    /** The light has changed. At once after a cut; while the day turns, one slice a frame, so that a phone does not feel it. */
    stale(cut) { due = layers; if (cut) while (due) this.step(); },
    step() { if (!due) return; due--; const was = renderer.getRenderTarget(); slice.value = at; renderer.setRenderTarget(rt, at);
      renderer.render(quad, cam); renderer.setRenderTarget(was); at = (at + 1) % layers; },
  dispose() { rt.dispose(); quad.material.dispose(); quad.geometry.dispose(); } };
}

/**
 * Shade where a foot meets the ground, which shadow map and light volume are both too coarse to draw. A violet dab under everybody,
 * multiplied into the picture; on wet stone it stretches towards the audience, as a reflection does.
 */
export function makeContacts(max = 460) {
  const g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1],
    3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('aI', a); g.instanceCount = 0;
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `precision highp float; in vec3 position; in vec4 aI; uniform mat4 viewMatrix,projectionMatrix;
      uniform vec3 cameraPosition; uniform float uWet; out vec2 v;
      void main(){ vec2 d=normalize(cameraPosition.xz-aI.xz), s=vec2(d.y,-d.x); float sm=1.+uWet*.75;
        vec2 q=s*position.x+d*(position.z*sm+(sm-1.)*.8); v=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(aI.x+q.x*aI.w,
        aI.y,aI.z+q.y*aI.w,1.); }`,
    fragmentShader: `precision highp float; in vec2 v; out vec4 o; uniform float uNight; void main(){ float d=dot(v,v); if(d>1.) discard;
      float k=(1.-d)*(1.-d); o=vec4(mix(vec3(1.),mix(vec3(.40,.35,.45),vec3(.34,.31,.42),uNight),k),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 1; let n = 0; const A = a.array;
  return { mesh: o,
    start() { n = 0; },
    /** One dab: where the feet are, and how broad. */
    add(x, y, z, r) { if (n >= max) return; const i = n++ * 4; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = r; },
    end() { g.instanceCount = n; o.visible = n > 0; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } };
}

/** Rain as short silver stitches, snow as paper dots. One small quad for each, so that empty air is never drawn. */
export function makeWeather(drops, flakes) {
  const n = Math.max(drops, flakes), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  // places are spread evenly, heights and sizes by chance: a pattern in both makes drops fall in tidy rows
  const chance = (i, k) => { const q = Math.sin(i * k + 1.7) * 43758.5453; return q - Math.floor(q); };
  for (let i = 0; i < n; i++) a.set([(i * 0.754877666) % 1, (i * 0.569840291) % 1, chance(i, 12.9898), chance(i, 78.233)], i * 4);
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  // It falls round the middle of the shot (uPool), so that a close picture is not left dry, and never beyond the stage lip. The light is
  // read where the drop is: rain turns gold as it passes a lamp
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, vertexShader: `precision highp float; precision highp sampler3D; in vec3 position; in vec4 aI;
      uniform mat4 viewMatrix,projectionMatrix; uniform vec3 cameraPosition,uVolMin,uVolSize; uniform float uTime,uSnow,uMix;
      uniform vec4 uPool;
      uniform sampler3D tVA0,tVA1; out vec2 v; flat out vec4 vC;
      void main(){ bool sn=uSnow>.5; const float H=23.; float w=aI.w, y=H-mod(aI.z*H+uTime*(sn?.9+.7*w:15.+5.*w),H); 
        vec2 E=min(vec2(clamp(uPool.z*2.6-8.,30.,74.)),vec2(74.,39.5)),
          c=clamp(uPool.xy,vec2(-36.,-22.)+E*.5,vec2(38.,17.5)-E*.5), 
          g=c+mod(aI.xy*E-c,E)-E*.5; vec3 b=vec3(g.x,y,g.y);
        if(sn) b.xz+=vec2(sin(uTime*(.5+w)+aI.z*40.),cos(uTime*(.4+w*.6)+aI.z*23.))*.35; else b.xz+=vec2(.13,.03)*(y-9.);
        vec3 d=cameraPosition-b; float dist=length(d); vec3 s=normalize(vec3(d.z,0.,-d.x)); v=position.xy; vec3 p;
        if(sn){ float r=max(.035+.03*w,dist*.0009); vec3 up=normalize(cross(d,s)); up*=up.y<0.?-1.:1.;
          p=b+(s*position.x+up*(position.y*2.-1.))*r; }
        else { float r=max(.011,dist*.00052); p=b+s*position.x*r+vec3(.13,1.,.03)*position.y*(.55+.85*w); }
        vec3 q=(b-uVolMin)/uVolSize; vec3 e=uMix<.5?textureLod(tVA0,q,0.).rgb*.42:textureLod(tVA1,q,0.).rgb*2.2;
        e+=mix(vec3(.30,.35,.42),vec3(.045,.065,.11),uMix); float near=smoothstep(3.,8.,dist);
        vC=vec4(e*(sn?1.55:1.35),(sn?.92:.42+.36*w)*near); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; in vec2 v; flat in vec4 vC; out vec4 o; uniform float uSnow,uFall; void main(){ float a;
      if(uSnow>.5){ vec2 q=vec2(v.x,v.y*2.-1.); a=smoothstep(1.,.62,dot(q,q)); }
      else a=smoothstep(0.,.25,v.y)*(1.-.75*v.y)*(1.-abs(v.x)*.5); a*=vC.a*uFall; if(a<.01) discard; o=vec4(vC.rgb,a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6;
  /** much: 0..1, the share that setLoad leaves */
  o.userData.thin = (much) => { g.instanceCount = Math.round((U.uSnow.value > 0.5 ? flakes : drops) * much); }; return o;
}

const PLY = { red: 0, green: 1, grey: 2 }, STEP = 0.35;
/**
 * Snapshot.thread: a strand of wool laid along the ground from door to door. Red is two-ply, green is plaited, grey is one loose strand:
 * never told apart by colour alone. It turns to the lens and is never thinner than a few pixels. Costs nothing while there is none.
 */
export function makeThread(max = 1400) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(max * 6), A = new Float32Array(max * 4), I = new Uint16Array(max * 6),
    D = new Float32Array(max * 6), at = { value: 0 }, ply = { value: 0 }, col = { value: new THREE.Vector3() };
  for (let i = 0; i < max - 1; i++) I.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
  for (const [n, a, w] of [['position', P, 3], ['aDir', D, 3], ['aS', A, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, w));
  g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, 0);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { ...U, uAt: at, uPly: ply, uWool: col },
    vertexShader: `precision highp float; precision highp sampler3D; in vec3 position,aDir; in vec2 aS;
      uniform mat4 viewMatrix,projectionMatrix; uniform vec3 cameraPosition,uVolMin,uVolSize; uniform float uMix;
      uniform sampler3D tVA0,tVA1;
      out vec2 v; flat out float vR; out vec3 vL; void main(){ vec3 d=cameraPosition-position; float dist=length(d), r=max(.085,dist*.0062);
        vec3 s=normalize(cross(aDir,d)); v=aS; vR=r; vec3 q=(position+vec3(0.,.3,0.)-uVolMin)/uVolSize;
        vL=uMix<.5?textureLod(tVA0,q,0.).rgb*.5+vec3(.42,.40,.38):textureLod(tVA1,q,0.).rgb*1.9+vec3(.20,.20,.25);
        gl_Position=projectionMatrix*viewMatrix*vec4(position+s*aS.y*r,1.); }`,
    fragmentShader: `precision highp float; in vec2 v; flat in float vR; in vec3 vL; out vec4 o; uniform float uAt,uPly; uniform vec3 uWool;
      void main(){ if(v.x>uAt) discard; float t=v.x/vR, y=v.y, w=uPly<1.5?.62:.40, a;
        if(uPly>1.5) y-=.28*sin(t*.9); float h=abs(y)/w, f;
        if(uPly<.5) f=abs(sin((t*.8+y*1.1)*1.571)); else if(uPly<1.5) f=abs(sin((t*.8+abs(y)*1.6)*1.571)); else f=.75;
        a=1.-smoothstep(.86,1.,h); vec3 c=uWool*vL*(.42+.75*sqrt(f))*(1.12-.5*h*h);
        float sh=(1.-smoothstep(.55,1.,abs(v.y)))*.5; o=vec4(c*a/max(a+sh*(1.-a),.001),a+sh*(1.-a)); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 2; o.visible = false;
  const TINT = { red: [0.52, 0.045, 0.03], green: [0.055, 0.17, 0.09], grey: [0.30, 0.28, 0.26] };
  let points = null, n = 0, long = 0, old = 0;
  const put = (x, z, dx, dz) => {
    if (n >= max) return; const y = ground(x, z) + 0.03, b = n * 6 - 6; if (n) long += Math.hypot(x - P[b], y - P[b + 1], z - P[b + 2]);
    for (let e = 0; e < 2; e++) { const i = n * 6 + e * 3, j = n * 4 + e * 2; P[i] = x; P[i + 1] = y; P[i + 2] = z;
      D[i] = dx; D[i + 1] = 0; D[i + 2] = dz; A[j] = long; A[j + 1] = e * 2 - 1; } n++; };
  /** How much of it is wound off already: all, when nothing is new; what lay there before, when a leg is added. */
  const kept = (p) => { const was = points; if (!was) return 0; for (let i = 0; i < Math.min(was.length, p.length); i++)
    if (was[i] !== p[i]) return 0; return p.length > was.length ? long : 1e9; };
  return { mesh: o,
    /** The points are laid when they change. What was there already stays, and k (0..1) winds off the rest. */
    show(t) {
      if (!t || t.points.length < 4) { o.visible = false; points = null; old = 0; return; }
      const p = t.points; if (p !== points) { old = kept(p); points = p; n = 0; long = 0;
        for (let i = 2; i < p.length; i += 2) { const x = p[i - 2], z = p[i - 1], ex = p[i] - x, ez = p[i + 1] - z, l = Math.hypot(ex, ez);
          if (l < 1e-4) continue; const c = Math.ceil(l / STEP);
          for (let k = n ? 1 : 0; k <= c; k++) put(x + ex * k / c, z + ez * k / c, ex / l, ez / l); }
        for (const q of Object.values(g.attributes)) q.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6); }
      at.value = old + Math.max(0, long - old) * t.k; if (old > long) at.value = long; ply.value = PLY[t.kind] ?? 0;
      col.value.set(...(TINT[t.kind] ?? TINT.red)); o.visible = n > 1;
    } };
}
