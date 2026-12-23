// Utilidades deterministas mínimas (sin dependencias): todo es función del tiempo.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const prog = (t, start, dur) => clamp((t - start) / dur);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const easeOutCubic = (p) => 1 - Math.pow(1 - clamp(p), 3);
export const easeInCubic = (p) => clamp(p) ** 3;
export const easeInOutCubic = (p) => { p = clamp(p); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
export const easeOutBack = (p, s = 1.70158) => { p = clamp(p); const c = s + 1; return 1 + c * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); };
export const easeOutElastic = (p) => {
  p = clamp(p);
  if (p === 0 || p === 1) return p;
  return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
};
/** progreso con easing entre start y start+dur */
export const seg = (t, start, dur, ease = easeOutCubic) => ease(clamp((t - start) / dur));
