// Lighting plots. DAY and NIGHT are baked into the light volumes; WEATHER only scales, tints and wets what is there.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), C = (r, g, b) => new THREE.Color(r, g, b);
export const DAY = { keyDir: V(-0.80, 0.50, 0.33), keyCol: C(3.85, 3.06, 2.24), rimDir: V(0.55, 0.42, -0.72), rimCol: C(0.22, 0.34, 0.52), top: C(0.40, 0.58, 1.0), hor: C(0.64, 0.62, 0.80), front: C(0.66, 0.54, 0.62), low: C(0.10, 0.15, 0.18), sky: C(0.36, 0.46, 0.56), floor: C(0.15, 0.11, 0.10), foot: C(0.30, 0.18, 0.08), pool: [6, 0, 46, 0.34], exp: 0.98, fog: [0.44, 0.47, 0.56, 74], lamps: false };
export const NIGHT = { keyDir: V(0.52, 0.55, -0.30), keyCol: C(0.30, 0.52, 0.94), rimDir: V(-0.75, 0.42, 0.25), rimCol: C(0.06, 0.13, 0.26), top: C(0.032, 0.072, 0.18), hor: C(0.034, 0.064, 0.13), front: C(0.05, 0.042, 0.075), low: C(0.004, 0.012, 0.02), sky: C(0.035, 0.07, 0.15), floor: C(0.025, 0.014, 0.012), foot: C(0.30, 0.14, 0.05), pool: [4, 0, 48, 0.4], exp: 1.16, fog: [0.034, 0.062, 0.115, 70], lamps: true };
// key: strength of sun or moon; amb: skylight; lamp: how far shop lamps come on by day; over: greyed sky
export const WEATHER = {
  fair: { key: 1, amb: 1, lamp: 0, wet: 0, snow: 0, fall: 0, mist: 0.0, over: 0, autumn: 0, exp: 1 },
  rain: { key: 0.10, amb: 1.12, lamp: 0.55, wet: 1, snow: 0, fall: 1, mist: 0.24, over: 0.85, autumn: 0, exp: 1.12 },
  snow: { key: 0.62, amb: 0.95, lamp: 0.3, wet: 0, snow: 1, fall: 0.7, mist: 0.1, over: 0.45, autumn: 0, exp: 0.94 },
  autumn: { key: 0.95, amb: 0.95, lamp: 0.08, wet: 0, snow: 0, fall: 0, mist: 0.05, over: 0.08, autumn: 1, exp: 1 },
  mist: { key: 0.3, amb: 0.95, lamp: 0.35, wet: 0.25, snow: 0, fall: 0, mist: 1.1, over: 0.7, autumn: 0, exp: 1.05 },
};
