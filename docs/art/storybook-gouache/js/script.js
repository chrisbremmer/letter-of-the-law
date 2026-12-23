// Colour script. One entry per time of day; every light and every shadow is a chosen mixture.
const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const SCRIPT = {
  day: {
    uSun: n3(-0.68, 0.57, 0.42), uSunCol: [1.15, 1.05, 0.87], uShadeUp: [0.60, 0.62, 0.84], uShadeSide: [0.56, 0.50, 0.72], uShadeAdd: [0.015, 0.02, 0.06], uBounce: [0.20, 0.13, 0.05], uAo: [0.62, 0.50, 0.62],
    uFog: [0.67, 0.86, 0.84], uFogHi: [0.86, 0.90, 0.82], uLampCol: [1.0, 0.72, 0.40], uRim: [0.06, 0.05, 0.03], uFogDen: 0.0088, uFogNear: 158, uNight: 0, uLamp: 0.0,
    uSeaDeep: [0.07, 0.38, 0.50], uSeaMid: [0.14, 0.52, 0.60], uSeaShoal: [0.36, 0.73, 0.70], uSeaLight: [0.52, 0.80, 0.78], uFoam: [0.97, 0.96, 0.89], uSmoke: [0.83, 0.85, 0.85],
    uGradeLo: [1.0, 0.98, 1.04], uGradeHi: [1.03, 1.0, 0.96], uVig: [0.87, 0.82, 0.88],
  },
  night: {
    uSun: n3(0.66, 0.58, -0.34), uSunCol: [0.56, 0.76, 1.02], uShadeUp: [0.26, 0.34, 0.60], uShadeSide: [0.21, 0.24, 0.49], uShadeAdd: [0.014, 0.028, 0.080], uBounce: [0.02, 0.02, 0.05], uAo: [0.55, 0.50, 0.70],
    uFog: [0.16, 0.31, 0.49], uFogHi: [0.24, 0.40, 0.56], uLampCol: [1.0, 0.86, 0.66], uRim: [0.05, 0.08, 0.13], uFogDen: 0.0060, uFogNear: 155, uNight: 1, uLamp: 1.6,
    uSeaDeep: [0.045, 0.15, 0.29], uSeaMid: [0.095, 0.27, 0.45], uSeaShoal: [0.12, 0.32, 0.44], uSeaLight: [0.20, 0.42, 0.56], uFoam: [0.50, 0.66, 0.80], uSmoke: [0.46, 0.52, 0.66],
    uGradeLo: [0.96, 0.98, 1.08], uGradeHi: [1.05, 1.0, 0.94], uVig: [0.70, 0.70, 0.80],
  },
};
