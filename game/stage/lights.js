// Lighting plots. DAY and NIGHT are baked into the light volumes; WEATHER only scales, tints and wets what is there.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), C = (r, g, b) => new THREE.Color(r, g, b);
export const DAY = { keyDir: V(-0.80, 0.50, 0.33), keyCol: C(3.85, 3.06, 2.24), rimDir: V(0.55, 0.42, -0.72), rimCol: C(0.22, 0.34, 0.52), top: C(0.40, 0.58, 1.0), hor: C(0.64, 0.62, 0.80), front: C(0.66, 0.54, 0.62), low: C(0.10, 0.15, 0.18), sky: C(0.36, 0.46, 0.56), floor: C(0.15, 0.11, 0.10), foot: C(0.30, 0.18, 0.08), pool: [6, 0, 46, 0.34], exp: 0.90, fog: [0.44, 0.47, 0.56, 74], lamps: false };
export const NIGHT = { keyDir: V(0.52, 0.55, -0.30), keyCol: C(0.30, 0.52, 0.94), rimDir: V(-0.75, 0.42, 0.25), rimCol: C(0.06, 0.13, 0.26), top: C(0.032, 0.072, 0.18), hor: C(0.034, 0.064, 0.13), front: C(0.05, 0.042, 0.075), low: C(0.004, 0.012, 0.02), sky: C(0.035, 0.07, 0.15), floor: C(0.025, 0.014, 0.012), foot: C(0.30, 0.14, 0.05), pool: [4, 0, 48, 0.4], exp: 1.16, fog: [0.034, 0.062, 0.115, 70], lamps: true };
// What dawn and dusk add while the light changes. keyDir: where the sun stands
// as it goes; key: tints it; rim: afterglow from behind the roofs; glow: band on the painted sky;
// x: where on the sky it is strongest
export const GLOW = {
  dawn: { keyDir: V(-0.62, 0.27, 0.72), key: C(1.02, 0.66, 0.58), rimDir: V(0.30, 0.20, -0.93), rim: C(0.80, 0.40, 0.40),
    sky: C(0.24, 0.20, 0.32), fog: C(0.36, 0.25, 0.31), glow: C(0.95, 0.56, 0.46), top: C(0.17, 0.29, 0.46), x: 14 },
  dusk: { keyDir: V(-0.93, 0.26, 0.32), key: C(1.06, 0.54, 0.24), rimDir: V(-0.42, 0.20, -0.88), rim: C(1.30, 0.50, 0.16),
    sky: C(0.22, 0.15, 0.27), fog: C(0.33, 0.18, 0.16), glow: C(1.00, 0.42, 0.12), top: C(0.055, 0.075, 0.20), x: -16 },
};
// The follow spot: light falls to `day` or `night` of its strength away from the middle of the shot. Radius: r0 + k times the distance.
export const POOL = { day: 0.5, night: 0.5, r0: 4, k: 0.52 };
// key: strength of sun or moon; amb: skylight; lamp: how far shop lamps come on by day; over: greyed sky
export const WEATHER = {
  fair: { key: 1, amb: 1, lamp: 0, wet: 0, snow: 0, fall: 0, mist: 0.0, over: 0, autumn: 0, exp: 1 },
  rain: { key: 0.07, amb: 0.95, lamp: 0.8, wet: 1, snow: 0, fall: 1, mist: 0.12, over: 0.85, autumn: 0, exp: 1.12 },
  snow: { key: 0.42, amb: 0.82, lamp: 0.5, wet: 0, snow: 1, fall: 0.9, mist: 0.06, over: 0.6, autumn: 0, exp: 0.92 },
  autumn: { key: 0.95, amb: 0.95, lamp: 0.08, wet: 0, snow: 0, fall: 0, mist: 0.05, over: 0.08, autumn: 1, exp: 1 },
  mist: { key: 0.3, amb: 0.95, lamp: 0.35, wet: 0.25, snow: 0, fall: 0, mist: 1.1, over: 0.7, autumn: 0, exp: 1.05 },
};
