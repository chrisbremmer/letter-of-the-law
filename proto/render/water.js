// Harbour water. Depth tint and foam come from the height texture, so it needs no scene depth copy and stays in the main opaque pass.
import * as THREE from 'three';
import { SIZE } from './town.js';
export class Water {
  constructor(U, heightTex) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }); this.cam = new THREE.PerspectiveCamera(); this.tm = { value: new THREE.Matrix4() };
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...U, hTex: { value: heightTex }, tRef: { value: this.rt.texture }, tm: this.tm, sunDir: U.sunDir }, blending: THREE.NoBlending, defines: { REFLECT: 1 },
      vertexShader: 'uniform mat4 tm; varying vec3 w; varying vec4 r; void main() { vec4 p = modelMatrix * vec4( position, 1. ); w = p.xyz; r = tm * p; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray detailTex; uniform sampler2D hTex, tRef; uniform float uTime, night; uniform vec3 sunDir; varying vec3 w; varying vec4 r;
      void main() { vec2 a = w.xz * .045 + uTime * vec2( .012, .017 ), b = w.zx * .11 - uTime * vec2( .02, .011 ); vec2 n2 = ( texture( detailTex, vec3( a, 0. ) ).gb + texture( detailTex, vec3( b, 5. ) ).gb - 1. ); vec3 n = normalize( vec3( n2.x * .5, 1., n2.y * .5 ) ), v = normalize( cameraPosition - w );
        vec2 huv = w.xz / ${SIZE.toFixed(1)} + .5; float dep = - texture2D( hTex, clamp( huv, 0., 1. ) ).r; if ( any( greaterThan( abs( huv - .5 ), vec2( .5 ) ) ) ) dep = 6.;
        vec3 body = mix( vec3( .10, .30, .30 ), vec3( .012, .07, .11 ), 1. - exp( - dep * .55 ) ) * ( 1. - night * .92 ); float F = .02 + .98 * pow( 1. - max( dot( n, v ), 0. ), 5. ); vec3 sky = mix( vec3( .5, .62, .75 ), vec3( .02, .03, .06 ), night );
        #ifdef REFLECT
          sky = texture2D( tRef, r.xy / r.w + n2 * .035 ).rgb;
        #endif
        vec3 c = mix( body, sky, clamp( F * 1.6 + .05, 0., 1. ) ) + vec3( 1., .8, .55 ) * pow( max( dot( reflect( - v, n ), sunDir ), 0. ), 220. ) * 6. * ( 1. - night );
        float wave = sin( dep * 7. - uTime * 1.6 + n2.x * 5. ) * .5 + .5, foam = smoothstep( .9, .05, dep ) * smoothstep( .35, .8, wave * .6 + n2.y + .35 ); gl_FragColor = vec4( mix( c, vec3( .85 ) * ( 1. - night * .9 ), foam ), 0. ); }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 500).rotateX(-Math.PI / 2).translate(0, 0, 280), this.mat);
  }
  reflect(renderer, scene, camera, w, h) { // mirror the camera in y = 0; surface() clips below-water fragments when CLIP_WATER is set
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); const c = this.cam, d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); camera.getWorldDirection(d);
    c.position.copy(camera.position); c.position.y *= -1; d.y *= -1; up.y *= -1; c.up.copy(up).negate(); c.lookAt(d.add(c.position)); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.tm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); this.mesh.visible = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); this.mesh.visible = true; renderer.setRenderTarget(null);
  }
}
