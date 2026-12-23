// One HDR scene pass, then: half-res AO -> half-res "prefilter" (AO + fog + blur size) -> DoF and bloom share it -> one full-res composite.
// Fog and AO cost no extra pass: they live in the composite. Every toggle is a #define, so a disabled effect costs nothing.
import * as THREE from 'three';
import { getNonce } from './lighting.js';
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
const COMMON = /* glsl */`
uniform highp sampler2D tDepth; uniform sampler2D tColor, tAO; uniform mat4 invProj, invView; uniform vec4 lens; /* focus distance, scale, max blur, - */ uniform vec4 fog; /* density, height falloff, start, - */ uniform vec3 fogCol, sunCol, sunDir, camPos; uniform vec2 texel, halfTexel, aoTexel; varying vec2 vUv;
float viewZ( float d ) { vec4 p = invProj * vec4( 0., 0., d * 2. - 1., 1. ); return - p.z / p.w; }
vec3 viewPos( vec2 uv, float z ) { return vec3( ( uv * 2. - 1. ) * vec2( invProj[0][0], invProj[1][1] ) * z, - z ); }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }
vec3 applyFog( vec3 c, vec2 uv, float z, float d ) {
  #ifdef FOG
    vec3 v = viewPos( uv, z ), w = mat3( invView ) * v; float len = length( w ), h = max( camPos.y, .01 ), hd = w.y; vec3 dir = w / len; float k = fog.y * hd; // height fog integrated along the ray
    float a = fog.x * exp( - fog.y * h ) * max( 0., len - fog.z ) * ( abs( k ) > 1e-3 ? ( 1. - exp( - k ) ) / k : 1. ); a = d == 1. ? 1. : 1. - exp( - a );
    c = mix( c, fogCol + sunCol * pow( max( dot( dir, sunDir ), 0. ), 6. ), a );
  #endif
  return c; }
float cocAt( float z ) { return clamp( ( z - lens.x ) / z * lens.y, - lens.z, lens.z ); }
`;
const AO = /* glsl */`uniform float radius, projScale;
vec2 snap( vec2 u ) { return ( floor( u / texel ) + .5 ) * texel; } // position and depth must come from the same texel, or flat walls get stripes
void main() { vec2 uv0 = snap( vUv ); float d = texture2D( tDepth, uv0 ).r; if ( d == 1. ) { gl_FragColor = vec4( 1., 200., 0., 0. ); return; } float z = viewZ( d ); vec3 p = viewPos( uv0, z );
  // best-side derivatives give a clean normal from depth alone, so no normal buffer is needed
  vec2 t = texel * 1.; vec3 r = viewPos( uv0 + vec2( t.x, 0. ), viewZ( texture2D( tDepth, uv0 + vec2( t.x, 0. ) ).r ) ) - p, l = p - viewPos( uv0 - vec2( t.x, 0. ), viewZ( texture2D( tDepth, uv0 - vec2( t.x, 0. ) ).r ) ), u = viewPos( uv0 + vec2( 0., t.y ), viewZ( texture2D( tDepth, uv0 + vec2( 0., t.y ) ).r ) ) - p, b = p - viewPos( uv0 - vec2( 0., t.y ), viewZ( texture2D( tDepth, uv0 - vec2( 0., t.y ) ).r ) );
  vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( b.z ) ? u : b ) ); float phi = ign( gl_FragCoord.xy ) * 6.2832, rp = min( radius * projScale / z, .12 ), occ = 0.;
  for ( int i = 0; i < AO_TAPS; i ++ ) { float q = ( float( i ) + .5 ) / float( AO_TAPS ), a = float( i ) * 2.39996 + phi; vec2 s = snap( uv0 + vec2( cos( a ), sin( a ) * texel.y / texel.x ) * q * rp ); vec3 v = viewPos( s, viewZ( texture2D( tDepth, s ).r ) ) - p; float vv = dot( v, v ), vn = dot( v, n );
    occ += max( 0., vn - .012 * z * .1 ) / ( vv + .02 ) * smoothstep( radius * radius, 0., vv ) ; }
  gl_FragColor = vec4( pow( max( 0., 1. - occ * 2.2 / float( AO_TAPS ) ), 1.3 ), z, 0., 0. ); }`;
const AOBLUR = /* glsl */`uniform vec2 dir; void main() { vec2 c = texture2D( tAO, vUv ).rg; float s = c.r * .28, w = .28; for ( int i = 1; i <= 3; i ++ ) for ( int k = 0; k < 2; k ++ ) { vec2 t = texture2D( tAO, vUv + dir * aoTexel * float( k == 0 ? i : - i ) ).rg; float q = .24 / float( i ) * exp( - abs( t.g - c.g ) * 3. ); s += t.r * q; w += q; } gl_FragColor = vec4( s / w, c.g, 0., 0. ); }`;
const PRE = /* glsl */`void main() { vec4 c = min( texture2D( tColor, vUv ), 60. ); float d = texture2D( tDepth, vUv ).r, z = viewZ( d );
  #ifdef USE_AO
    c.rgb *= mix( 1., texture2D( tAO, vUv ).r, c.a );
  #endif
  gl_FragColor = vec4( applyFog( c.rgb, vUv, z, d ), cocAt( z ) ); }`;
const DOF = /* glsl */`uniform sampler2D tPre; void main() { vec4 c = texture2D( tPre, vUv ); vec3 s = c.rgb; float w = 1., mine = abs( c.a ), sum = mine, phi = ign( gl_FragCoord.xy ) * 6.2832;
  for ( int i = 0; i < DOF_TAPS; i ++ ) { float q = sqrt( ( float( i ) + .5 ) / float( DOF_TAPS ) ), a = float( i ) * 2.39996 + phi, R = q * lens.z; vec4 t = texture2D( tPre, vUv + vec2( cos( a ), sin( a ) ) * R * halfTexel ); float tc = abs( t.a ); if ( t.a > c.a ) tc = min( tc, mine ); // things behind never bleed over sharp things in front
    float k = smoothstep( R - 1., R + 1., tc ); s += t.rgb * k; w += k; sum = max( sum, t.a < 0. ? tc * k : 0. ); }
  gl_FragColor = vec4( s / w, sum ); }`;
// The rotated taps leave a dither pattern; one 3x3 tent removes it.
const DOFBLUR = /* glsl */`uniform sampler2D tSrc; void main() { vec4 s = vec4( 0. ); for ( int i = 0; i < 4; i ++ ) s += texture2D( tSrc, vUv + ( vec2( float( i & 1 ), float( i >> 1 ) ) - .5 ) * 1.0 * halfTexel ); s *= .5; for ( int i = 0; i < 4; i ++ ) s += texture2D( tSrc, vUv + ( vec2( float( i & 1 ), float( i >> 1 ) ) - .5 ) * 3.0 * halfTexel ) * .5; gl_FragColor = s * .25; }`;
const DOWN = /* glsl */`uniform sampler2D tSrc; uniform vec2 src; uniform float first; vec3 g( vec2 o ) { return texture2D( tSrc, vUv + o * src ).rgb; }
void main() { vec3 c = g( vec2( 0. ) ) * 4. + g( vec2( -1., -1. ) ) + g( vec2( 1., -1. ) ) + g( vec2( -1., 1. ) ) + g( vec2( 1., 1. ) ); c /= 8.; if ( first > 0. ) { float l = max( c.r, max( c.g, c.b ) ); c *= max( 0., l - first ) / max( l, 1e-4 ); c /= 1. + l * .04; } gl_FragColor = vec4( c, 1. ); }`;
const UP = /* glsl */`uniform sampler2D tSrc; uniform vec2 src; vec3 g( vec2 o ) { return texture2D( tSrc, vUv + o * src ).rgb; }
void main() { gl_FragColor = vec4( ( ( g( vec2( -1., 0. ) ) + g( vec2( 1., 0. ) ) + g( vec2( 0., -1. ) ) + g( vec2( 0., 1. ) ) ) + 2. * ( g( vec2( -.5, -.5 ) ) + g( vec2( .5, -.5 ) ) + g( vec2( -.5, .5 ) ) + g( vec2( .5, .5 ) ) ) ) / 12., 1. ); }`;
const COMP = /* glsl */`uniform sampler2D tBloom, tDof; uniform float exposure; uniform int debug;
vec3 agxish( vec3 c ) { c *= exposure; c = c * ( 2.51 * c + .03 ) / ( c * ( 2.43 * c + .59 ) + .14 ); return clamp( c, 0., 1. ); }
void main() { vec4 c = texture2D( tColor, vUv ); float d = texture2D( tDepth, vUv ).r, z = viewZ( d ), ao = 1.;
  #ifdef USE_AO // depth-aware upsample: weight the four half-res neighbours by how well their depth matches
    vec2 h = vUv / aoTexel - .5, f = fract( h ), b = ( floor( h ) + .5 ) * aoTexel; float s = 0., w = 0.; for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( float( i & 1 ), float( i >> 1 ) ), t = texture2D( tAO, b + o * aoTexel ).rg; vec2 k = mix( 1. - f, f, o ); float q = ( k.x * k.y + .02 ) / ( .05 + abs( t.g - z ) ); s += t.r * q; w += q; } ao = s / w; c.rgb *= mix( 1., ao, c.a );
  #endif
  c.rgb = applyFog( c.rgb, vUv, z, d );
  #ifdef USE_DOF
    vec4 q2 = texture2D( tDof, vUv ); c.rgb = mix( c.rgb, q2.rgb, smoothstep( .35, 1.6, max( abs( cocAt( z ) ), q2.a ) ) );
  #endif
  #ifdef USE_BLOOM
    c.rgb += texture2D( tBloom, vUv ).rgb * .22;
  #endif
  if ( debug == 1 ) c.rgb = vec3( ao ); if ( debug == 2 ) c.rgb = vec3( c.a );
  vec3 o = debug > 0 ? c.rgb : agxish( c.rgb ); o = mix( o * 12.92, 1.055 * pow( max( o, 0. ), vec3( 1. / 2.4 ) ) - .055, step( .0031308, o ) ); gl_FragColor = vec4( o + ( ign( gl_FragCoord.xy ) - .5 ) / 255., LUMA_ALPHA > 0 ? dot( o, vec3( .299, .587, .114 ) ) : 1. ); }`; // the canvas has an alpha channel: write luma there and the page shows through
const FXAA = /* glsl */`uniform sampler2D tSrc; void main() { vec2 p = texel; vec4 m = texture2D( tSrc, vUv ); float a = texture2D( tSrc, vUv + vec2( -.5, -.5 ) * p ).a, b = texture2D( tSrc, vUv + vec2( .5, -.5 ) * p ).a, c = texture2D( tSrc, vUv + vec2( -.5, .5 ) * p ).a, d = texture2D( tSrc, vUv + vec2( .5, .5 ) * p ).a; float lo = min( m.a, min( min( a, b ), min( c, d ) ) ), hi = max( m.a, max( max( a, b ), max( c, d ) ) ); if ( hi - lo < max( .03, hi * .1 ) ) { gl_FragColor = vec4( m.rgb, 1. ); return; }
  vec2 g = vec2( ( c + d ) - ( a + b ), ( a + c ) - ( b + d ) ); g = clamp( g / ( min( abs( g.x ), abs( g.y ) ) + max( ( a + b + c + d ) * .03, .008 ) ), -8., 8. ) * p; vec4 A = .5 * ( texture2D( tSrc, vUv + g * -.1667 ) + texture2D( tSrc, vUv + g * .1667 ) ), B = A * .5 + .25 * ( texture2D( tSrc, vUv - g * .5 ) + texture2D( tSrc, vUv + g * .5 ) ); gl_FragColor = vec4( ( B.a < lo || B.a > hi ) ? A.rgb : B.rgb, 1. ); }`;

const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };
export class Pipeline {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const v = (value) => ({ value }), V3 = THREE.Vector3; this.U = { tDepth: v(), tColor: v(), tAO: v(), tPre: v(), tSrc: v(), tBloom: v(), tDof: v(), invProj: v(new THREE.Matrix4()), invView: v(new THREE.Matrix4()), lens: v(new THREE.Vector4(100, 14, 7, 0)), fog: v(new THREE.Vector4(.007, .06, 60, 0)), fogCol: v(new V3(.62, .72, .82)), sunCol: v(new V3(.5, .32, .16)), sunDir: v(new V3()), camPos: v(new V3()), texel: v(new THREE.Vector2()), halfTexel: v(new THREE.Vector2()), aoTexel: v(new THREE.Vector2()), src: v(new THREE.Vector2()), dir: v(new THREE.Vector2()), first: v(0), radius: v(1.6), projScale: v(1), exposure: v(.62), debug: v(0) }; this.mats = {};
  }
  mat(name, fs, defines = {}, extra = {}) { const k = name + JSON.stringify(defines); return this.mats[k] ??= new THREE.ShaderMaterial({ name, uniforms: this.U, defines, vertexShader: VS, fragmentShader: (COMMON + fs).replace('.00583715', (.00583715 + getNonce() * 1e-9).toFixed(11)), depthTest: false, depthWrite: false, ...extra }); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  resize(w, h) { this.rts?.forEach((t) => { t.depthTexture?.dispose(); t.dispose(); }); const F = THREE, q = this.q; this.rts = []; const rt = (W, H, o) => { const t = new F.WebGLRenderTarget(Math.max(1, W | 0), Math.max(1, H | 0), { type: F.HalfFloatType, depthBuffer: false, minFilter: F.LinearFilter, magFilter: F.LinearFilter, ...o }); this.rts.push(t); return t; };
    this.w = w; this.h = h; const hw = w >> 1, hh = h >> 1, hdr = { format: F.RGBFormat, type: F.UnsignedInt101111Type }; // R11G11B10: half the bandwidth of RGBA16F where no alpha is needed
    this.main = rt(w, h, { samples: q.aa === 'msaa4' ? 4 : q.aa === 'msaa2' ? 2 : 0, depthBuffer: true, ...(q.ao ? {} : hdr) }); this.main.depthTexture = new F.DepthTexture(w, h, F.UnsignedIntType);
    const aw = q.aoFull ? w : hw, ah = q.aoFull ? h : hh; this.aoA = rt(aw, ah, { format: F.RGFormat, minFilter: F.NearestFilter, magFilter: F.NearestFilter }); this.aoB = rt(aw, ah, { format: F.RGFormat, minFilter: F.NearestFilter, magFilter: F.NearestFilter }); this.pre = rt(hw, hh); this.dof = rt(hw, hh); this.dofB = rt(hw, hh);
    this.bloom = []; for (let i = 0, a = hw, b = hh; i < 5; i++) { a >>= 1; b >>= 1; this.bloom.push(rt(a, b, hdr)); } if (q.aa === 'fxaa') this.ldr = rt(w, h, { type: F.UnsignedByteType }); }
  prepare(w, h) { const q = this.q, key = [w, h, q.aa, q.aoFull, !!q.ao].join(); if (key !== this.key) { this.resize(w, h); this.key = key; } }
  warm() { const go = (m, t) => { this.quad.material = m; this.r.setRenderTarget(t); return this.r.compileAsync(this.scene, this.cam); }, q = this.q, D = this.defs(), p = this.pre, fx = q.aa === 'fxaa', j = [go(this.mat('comp', COMP, this.compDefs()), fx ? this.ldr : null)]; if (fx) j.push(go(this.mat('fxaa', FXAA), null)); if (q.ao) j.push(go(this.mat('ao', AO, { AO_TAPS: q.ao }), p), go(this.mat('aoblur', AOBLUR), p)); if (q.dof || q.bloom) j.push(go(this.mat('pre', PRE, D), p)); if (q.dof) j.push(go(this.mat('dof', DOF, { DOF_TAPS: q.dof }), p), go(this.mat('dofblur', DOFBLUR), p)); if (q.bloom) j.push(go(this.mat('down', DOWN), p), go(this.mat('up', UP, {}, ADD), p)); return j; }
  defs() { const D = {}; if (this.q.fog) D.FOG = 1; if (this.q.ao) D.USE_AO = 1; return D; }
  compDefs() { const C = this.defs(), q = this.q; if (q.dof) C.USE_DOF = 1; if (q.bloom) C.USE_BLOOM = 1; C.LUMA_ALPHA = +(q.aa === 'fxaa'); return C; }
  render(scene, camera, w, h) {
    const q = this.q, U = this.U; this.prepare(w, h);
    U.texel.value.set(1 / w, 1 / h); U.halfTexel.value.set(1 / this.pre.width, 1 / this.pre.height); U.aoTexel.value.set(1 / this.aoA.width, 1 / this.aoA.height); U.invProj.value.copy(camera.projectionMatrixInverse); U.invView.value.copy(camera.matrixWorld); U.camPos.value.setFromMatrixPosition(camera.matrixWorld); U.projScale.value = camera.projectionMatrix.elements[0] / 2;
    this.r.setRenderTarget(this.main); this.r.clear(); this.r.render(scene, camera); U.tColor.value = this.main.texture; U.tDepth.value = this.main.depthTexture;
    const D = this.defs();
    if (q.ao) { this.pass(this.mat('ao', AO, { AO_TAPS: q.ao }), this.aoA); const m = this.mat('aoblur', AOBLUR); U.tAO.value = this.aoA.texture; U.dir.value.set(1, 0); this.pass(m, this.aoB); U.tAO.value = this.aoB.texture; U.dir.value.set(0, 1); this.pass(m, this.aoA); U.tAO.value = this.aoA.texture; }
    if (q.dof || q.bloom) { this.pass(this.mat('pre', PRE, D), this.pre); U.tPre.value = this.pre.texture; }
    if (q.dof) { this.pass(this.mat('dof', DOF, { DOF_TAPS: q.dof }), this.dof); U.tSrc.value = this.dof.texture; this.pass(this.mat('dofblur', DOFBLUR), this.dofB); U.tDof.value = this.dofB.texture; }
    if (q.bloom) { const B = this.bloom; let s = this.pre; U.first.value = 1.1; for (const b of B) { U.tSrc.value = s.texture; U.src.value.set(1 / s.width, 1 / s.height); this.pass(this.mat('down', DOWN), b); s = b; U.first.value = 0; }
      const up = this.mat('up', UP, {}, ADD), ac = this.r.autoClear; this.r.autoClear = false; for (let i = B.length - 1; i > 0; i--) { U.tSrc.value = B[i].texture; U.src.value.set(1 / B[i].width, 1 / B[i].height); this.pass(up, B[i - 1]); } this.r.autoClear = ac; U.tBloom.value = B[0].texture; }
    const fx = q.aa === 'fxaa'; this.pass(this.mat('comp', COMP, this.compDefs()), fx ? this.ldr : null); if (fx) { U.tSrc.value = this.ldr.texture; this.pass(this.mat('fxaa', FXAA), null); }
  }
}
