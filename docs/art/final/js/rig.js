// Every moving wooden thing in the theatre hangs off one bone table: people, boats, gears, clouds, gulls. One draw call.
import * as THREE from 'three';
export class Rig {
  constructor(rows = 8) { this.nodes = []; this.root = new THREE.Object3D(); this.root.matrixAutoUpdate = false; this.data = new Float32Array(768 * rows * 4); this.tex = new THREE.DataTexture(this.data, 768, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.add(); }
  add(parent) { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.idx = this.nodes.length; (parent ?? this.root).add(o); this.nodes.push(o); return o; }
  sync() { this.root.updateMatrixWorld(true); const d = this.data; for (let i = 0; i < this.nodes.length; i++) { const e = this.nodes[i].matrixWorld.elements, o = ((i >> 8) * 768 + (i & 255) * 3) * 4; d[o] = e[0]; d[o + 1] = e[4]; d[o + 2] = e[8]; d[o + 3] = e[12]; d[o + 4] = e[1]; d[o + 5] = e[5]; d[o + 6] = e[9]; d[o + 7] = e[13]; d[o + 8] = e[2]; d[o + 9] = e[6]; d[o + 10] = e[10]; d[o + 11] = e[14]; } this.tex.needsUpdate = true; }
}
