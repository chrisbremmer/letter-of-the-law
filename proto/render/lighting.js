// Shared surface shader, cached sun shadows, and the load-time ambient occlusion bake.
import * as THREE from 'three';
import { SKIN_GLSL } from './residents.js';
import { SIZE } from './town.js';

// three's PCF filter is 5 rotated taps. Make the count a per-material define, and add an optional contact-hardening search (PCSS).
{ const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('shadow = ('), end = ') * 0.2;', b = C.shadowmap_pars_fragment.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error('three shadow chunk changed');
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + /* glsl */`
  #ifdef PCSS
    { float sum = 0., cnt = 0.; for ( int i = 0; i < 8; i ++ ) { float d = texture( blockerMap, shadowCoord.xy + vogelDiskSample( i, 8, phi ) * PCSS * texelSize ).r; if ( d < shadowCoord.z ) { sum += d; cnt += 1.; } }
      radius = texelSize * ( cnt > 0. ? clamp( ( shadowCoord.z - sum / cnt ) * blockerScale, 1.2, float( PCSS ) ) : 1.2 ); }
  #endif
  shadow = 0.; for ( int i = 0; i < SHADOW_TAPS; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, SHADOW_TAPS, phi ) * radius, shadowCoord.z ) );
  shadow /= float( SHADOW_TAPS );` + C.shadowmap_pars_fragment.slice(b + end.length);
}

let nonce = 0; export const setNonce = (n) => { nonce = +n; }, getNonce = () => nonce;
export function surface(kind, U, { lambert = false, defines = {} } = {}) { // kind: 'static' | 'resident' | 'plain'
  const m = new (lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({ color: 0xffffff }); if (!lambert) m.metalness = 0;
  m.defines = { ...(m.defines ?? {}), SHADOW_TAPS: 5, ...defines, [`K_${kind.toUpperCase()}`]: 1 }; m.blending = THREE.NoBlending; // alpha carries data, see below
  m.customProgramCacheKey = () => 'surface'; m.onBeforeCompile = (s) => { // defines already separate the variants
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vCol, vWp; varying vec4 vMat; varying vec2 vUv2; varying float vAO;
      #ifdef K_STATIC
        attribute vec4 aCol, aMat;
      #endif
      #ifdef K_RESIDENT
        ${SKIN_GLSL}
        uniform vec3 palette[8];
      #endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      #ifdef K_RESIDENT
        mat3x4 pose = residentPose(); objectNormal = yaw( vec4( objectNormal, 0. ) * pose, iPos.w );
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCol = vec3( .5 ); vMat = vec4( 0., 0., 200., 0. ); vUv2 = uv; vAO = 1.;
      #ifdef K_STATIC
        vCol = aCol.rgb * aCol.rgb; vAO = aCol.a; vMat = aMat;
      #endif
      #ifdef K_RESIDENT
        transformed = yaw( vec4( position, 1. ) * pose, iPos.w ) + iPos.xyz;
        float slot = aSkin.w; vCol = palette[ int( slot < .5 ? mod( iTint.x, 2. ) : 2. + mod( slot < 1.5 ? iTint.y : slot < 2.5 ? iTint.z : iTint.w, 6. ) ) ];
        vAO = .55 + .45 * smoothstep( 0., 1.2, position.y ); // cheap grounding: legs are darker in ambient light
      #endif
      vWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray detailTex; uniform sampler2D lampTex; uniform float night;
      #ifdef PCSS
        uniform highp sampler2D blockerMap; uniform float blockerScale;
      #endif
      varying vec3 vCol, vWp; varying vec4 vMat; varying vec2 vUv2; varying float vAO;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vCol${nonce ? ` * (1. + ${(nonce * 1e-9).toFixed(12)})` : ''}; vec4 det = vec4( .5, .5, .5, .5 );
      #if defined( K_STATIC ) && ! defined( NO_DETAIL )
        det = texture( detailTex, vec3( vUv2 * .5, floor( vMat.x + .5 ) ) ); diffuseColor.rgb *= .45 + det.r * 1.05;
      #endif
      #ifdef CLIP_WATER
        if ( vWp.y < 0. ) discard;
      #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vMat.z / 255. * ( .7 + det.a * .6 ), .05, 1. );')
      .replace('#include <normal_fragment_maps>', `
      #if defined( K_STATIC ) && ! defined( NO_DETAIL )
        { vec3 dpx = dFdx( vViewPosition ), dpy = dFdy( vViewPosition ); vec2 dux = dFdx( vUv2 ), duy = dFdy( vUv2 ); vec3 px = cross( dpy, normal ), py = cross( normal, dpx );
          vec3 T = px * dux.x + py * duy.x, B = px * dux.y + py * duy.y; float k = inversesqrt( max( max( dot( T, T ), dot( B, B ) ), 1e-20 ) ); vec2 n2 = det.gb * 2. - 1.; normal = normalize( normal - ( T * n2.x + B * n2.y ) * k * .8 ); }
      #endif`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO;
        #ifndef NO_LAMPS
          vec2 lamp = texture2D( lampTex, vWp.xz / ${SIZE.toFixed(1)} + .5 ).rg; reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1., .55, .22 ) * lamp.r * smoothstep( 4., -.5, vWp.y - lamp.g ) * night * 5.;
        #endif
        totalEmissiveRadiance += vec3( 1., .5, .16 ) * vMat.y / 255. * night * 6.;`)
      // Alpha = share of this pixel's light that is ambient. Screen-space AO then darkens only that share, so it never dirties sunlight.
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.a = clamp( dot( reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, vec3( .33 ) ) / max( dot( outgoingLight, vec3( .33 ) ), 1e-4 ), 0., 1. );`);
  };
  return m;
}
function depthMaterial(kind, U) { // caster material; no colour output needed
  return new THREE.ShaderMaterial({ uniforms: U, side: kind === 'resident' ? THREE.FrontSide : THREE.BackSide, vertexShader: kind === 'resident'
    ? `${SKIN_GLSL} void main() { gl_Position = projectionMatrix * viewMatrix * vec4( yaw( vec4( position, 1. ) * residentPose(), iPos.w ) + iPos.xyz, 1. ); }`
    : 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'void main() { gl_FragColor = vec4( 1. ); }' });
}
function depthTarget(n, compare) {
  const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = compare ? THREE.LessEqualCompare : null; t.depthTexture.minFilter = t.depthTexture.magFilter = compare ? THREE.LinearFilter : THREE.NearestFilter; return t;
}
// Sun shadows for a town that never moves: draw it once, keep the depth, then every frame copy that depth and add only the residents.
export class CachedSun {
  constructor(renderer, scene, geometries, residentGeometry, U, size) {
    this.r = renderer; this.size = size; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap; // autoUpdate off: this class owns the map
    const L = this.light = new THREE.DirectionalLight(0xfff0dc, 3.4); L.castShadow = true; L.shadow.mapSize.set(size, size); L.shadow.bias = -.0006; L.shadow.normalBias = .06; L.shadow.radius = 2.2; scene.add(L, L.target); L.target.position.set(0, 6, 0);
    const c = L.shadow.camera; c.left = c.bottom = -96; c.right = c.top = 96; c.near = 20; c.far = 320; c.updateProjectionMatrix();
    this.staticRT = depthTarget(size, false); this.liveRT = depthTarget(size, true); L.shadow.map = this.liveRT; renderer.initRenderTarget(this.staticRT); renderer.initRenderTarget(this.liveRT);
    this.staticScene = new THREE.Scene(); this.dynScene = new THREE.Scene(); this.staticScene.matrixWorldAutoUpdate = this.dynScene.matrixWorldAutoUpdate = false;
    const sm = depthMaterial('static', U), dm = depthMaterial('resident', U); for (const g of geometries) this.staticScene.add(new THREE.Mesh(g, sm)); const m = new THREE.Mesh(residentGeometry, dm); m.frustumCulled = false; this.dynScene.add(m);
    U.blockerMap.value = this.staticRT.depthTexture; U.blockerScale.value = 300 * Math.tan(.03) / 192 * size; this.dirty = true;
  }
  setSun(dir) { this.light.position.copy(this.light.target.position).addScaledVector(dir, 170); this.light.updateMatrixWorld(); this.light.target.updateMatrixWorld(); this.light.shadow.updateMatrices(this.light); this.dirty = true; }
  render({ cache = true, residents = true } = {}) {
    const r = this.r, gl = r.getContext(), cam = this.light.shadow.camera, fb = (t) => r.properties.get(t).__webglFramebuffer, auto = r.autoClear; r.autoClear = false;
    if (this.dirty || !cache) { r.setRenderTarget(this.staticRT); r.clear(); r.render(this.staticScene, cam); this.dirty = false; this.copied = false; }
    if (residents || !this.copied) {
      r.setRenderTarget(this.liveRT); r.clear(); // clear first: lets tiled GPUs skip loading the old contents
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(this.staticRT)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(this.liveRT)); gl.blitFramebuffer(0, 0, this.size, this.size, 0, 0, this.size, this.size, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); r.resetState(); // tell three its cached bindings are stale
      if (residents) { r.setRenderTarget(this.liveRT); r.render(this.dynScene, cam); } this.copied = !residents;
    }
    r.setRenderTarget(null); r.autoClear = auto;
  }
}
// Per-vertex sky visibility, baked on the GPU at load: rasterise the town's depth from N sky directions, and for each one
// draw every vertex as a single point into its own texel, adding cos-weighted visibility. Read back into the colour alpha.
export function bakeVertexAO(r, geometries, dirs = 64, size = 1024) {
  const t0 = performance.now(), W = 1024, total = geometries.reduce((a, g) => a + g.attributes.position.count, 0), H = Math.ceil(total / W), depth = depthTarget(size, false);
  const acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const casters = new THREE.Scene(), points = new THREE.Scene(), dm = depthMaterial('static', {}); dm.side = THREE.DoubleSide; let base = 0;
  const pm = new THREE.ShaderMaterial({ uniforms: { d: { value: depth.depthTexture }, vp: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector3() }, base: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform highp sampler2D d; uniform mat4 vp; uniform vec3 dir; uniform float base; varying vec2 v;
      void main() { int id = gl_VertexID + int( base ); gl_Position = vec4( ( vec2( id % ${W}, id / ${W} ) + .5 ) / vec2( ${W}., ${H}. ) * 2. - 1., 0., 1. ); gl_PointSize = 1.;
        float c = max( dot( normalize( normal ), dir ), 0. ); vec3 s = ( vp * vec4( position + normal * .12 + dir * .1, 1. ) ).xyz * .5 + .5; v = vec2( c * step( s.z - .0008, texture2D( d, s.xy ).r ), c ); }`,
    fragmentShader: 'varying vec2 v; void main() { gl_FragColor = vec4( v, 0., 1. ); }' });
  for (const g of geometries) { casters.add(new THREE.Mesh(g, dm)); const pg = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) pg.setAttribute(k, g.attributes[k]); const p = new THREE.Points(pg, pm); p.frustumCulled = false; const b = base; p.onBeforeRender = () => { pm.uniforms.base.value = b; pm.uniformsNeedUpdate = true; }; points.add(p); base += g.attributes.position.count; }
  const cam = new THREE.OrthographicCamera(-118, 118, 118, -118, 1, 400), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
  for (let i = 0; i < dirs; i++) { const y = .04 + .96 * (i + .5) / dirs, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = pm.uniforms.dir.value.set(Math.cos(a) * q, y, Math.sin(a) * q);
    cam.position.copy(d).multiplyScalar(200); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); pm.uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); r.setRenderTarget(depth); r.clear(); r.render(casters, cam); r.setRenderTarget(acc); r.render(points, cam); }
  const out = new Uint16Array(W * H * 4), f = THREE.DataUtils.fromHalfFloat; r.readRenderTargetPixels(acc, 0, 0, W, H, out); base = 0;
  for (const g of geometries) { const c = g.attributes.aCol, n = c.count; for (let i = 0; i < n; i++) { const o = (base + i) * 4, w = f(out[o + 1]); c.array[i * 4 + 3] = w > 0 ? 255 * Math.min(1, f(out[o]) / w * .92 + .08) : 90; } c.needsUpdate = true; base += n; }
  r.setRenderTarget(null); r.autoClear = auto; depth.depthTexture.dispose(); depth.dispose(); acc.dispose(); return { ms: performance.now() - t0, vertices: total };
}
