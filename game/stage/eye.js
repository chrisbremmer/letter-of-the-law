// The shots that have no place of their own: `act` and `hero`, and `close` on the square. The director works out where they stand and
// writes it here;
// stage/camera.js goes there. Plain numbers, no three.js, so that show/ can use it and still run in Node.
export const LIMITS = { az: [-0.72, 0.46], el: [0.17, 1.02], d: [6.5, 74], x: [-23, 29], z: [-17, 13] };
/** t: what is in the middle. az, el: turn and height in radians. d: distance. fov: the lens. ap: blur. */
const view = (d, fov, ap) => ({ x: 15, y: 1.6, z: 3, az: -0.14, el: 0.26, d, fov, ap });
export const EYE = {
  act: view(11, 30, 0.22), hero: view(6.5, 28, 0.3),
  /** The front row: the fullest company on the square, looked for every other second. on: false until there has been one. */
  close: { ...view(11, 30, 0.3), on: false },
  /** Where the camera really is: written by stage/camera.js at every picture. at: false until there has been one. */
  now: { at: false, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, az: 0, el: 0, d: 40 },
  /** How far the journey under way climbs in the middle, to pass over what stands between: radians, and a share of the distance. */
  climb: 0 };
export const FREE = new Set(['act', 'hero']);
