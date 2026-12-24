// Every moving wooden thing in the theatre hangs off one bone table: people, props, boats, shutters, clouds, gulls. One draw call.
// Made by stage.js, which calls sync() once a frame. cast.js, beasts.js, sets.js, scenery.js and fixtures.js add bones.
// A bone with `sleep` set is left where it was, and so is everything under it: use it on whatever is not drawn.
import * as THREE from 'three';
export class Rig {
  constructor(rows = 8) {
    this.nodes = []; this.root = new THREE.Object3D(); this.root.matrixAutoUpdate = false; this.data = new Float32Array(768 * rows * 4);
    this.tex = new THREE.DataTexture(this.data, 768, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.room = rows * 256;
    this.awake = 0; this.add();
  }
  add(parent) {
    if (this.nodes.length >= this.room) throw new Error('the bone table is full');
    const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.idx = this.nodes.length; o.sleep = false; (parent ?? this.root).add(o); this.nodes.push(o); return o;
  }
  sync() { this.awake = 0; this.walk(this.root, true); this.tex.needsUpdate = true; }
  walk(up, top) {
    const d = this.data, list = up.children;
    for (let i = 0; i < list.length; i++) {
      const n = list[i]; if (n.sleep) continue; if (n.matrixAutoUpdate) n.updateMatrix();
      if (top) n.matrixWorld.copy(n.matrix); else n.matrixWorld.multiplyMatrices(up.matrixWorld, n.matrix);
      const e = n.matrixWorld.elements, b = n.idx, o = ((b >> 8) * 768 + (b & 255) * 3) * 4; this.awake++;
      d[o] = e[0]; d[o + 1] = e[4]; d[o + 2] = e[8]; d[o + 3] = e[12]; d[o + 4] = e[1]; d[o + 5] = e[5]; d[o + 6] = e[9]; d[o + 7] = e[13];
      d[o + 8] = e[2]; d[o + 9] = e[6]; d[o + 10] = e[10]; d[o + 11] = e[14];
      if (n.children.length) this.walk(n, false);
    }
  }
}
