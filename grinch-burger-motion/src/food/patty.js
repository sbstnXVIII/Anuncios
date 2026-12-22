// Carne: disco grueso con corteza sellada, bordes crujientes irregulares y grasa brillante.
import * as THREE from 'three';
import { createNoise, fbm, smooth } from '../core/util.js';
import { latheSurface, splineProfile } from './geo.js';
import { foodMaterial } from '../gfx/materials.js';

const C = (h) => new THREE.Color(h);
const noise = createNoise(41);

export const PATTY_R = 2.0;
export const PATTY_H = 0.6;

/** radio de apoyo de la carne según el ángulo (lo usan el queso y la salsa) */
export function pattyRadius(th) {
  return PATTY_R * (1 + 0.045 * noise(Math.cos(th) * 1.9, Math.sin(th) * 1.9, 0.5) + 0.022 * noise(Math.cos(th) * 6, Math.sin(th) * 6, 2.0));
}

export function createPatty(detail) {
  const profile = splineProfile([
    [0, 0.02], [0.8, 0.0], [1.55, 0.005], [1.86, 0.035], [1.99, 0.12], [2.03, 0.27], [2.01, 0.42], [1.9, 0.53], [1.62, 0.575], [0.85, 0.585], [0, 0.575],
  ], 110);

  const ridged = (x, y, z) => 1 - Math.abs(noise(x, y, z));
  const geo = latheSurface({
    nu: 260,
    profile,
    radiusMod: (th, r) => 1 + (pattyRadius(th) / PATTY_R - 1) * smooth(0.5, 1.9, r),
    displace: (p, n, th, j, r, y) => {
      if (r < 0.05) return fbm(noise, p.x * 2, p.y * 2, p.z * 2, 3) * 0.05;
      const low = fbm(noise, p.x * 1.7, p.y * 2.2, p.z * 1.7, 3) * 0.085;
      const crust = (ridged(p.x * 4.2, p.y * 4.2, p.z * 4.2) - 0.72) * 0.09;
      const grain = noise(p.x * 11, p.y * 11, p.z * 11) * 0.022 + noise(p.x * 24, p.y * 24, p.z * 24) * 0.008;
      const side = smooth(0.06, 0.18, y) * (1 - smooth(0.42, 0.55, y));
      const fringe = smooth(1.85, 2.0, r) * Math.max(0, noise(Math.cos(th) * 14, Math.sin(th) * 14, y * 7)) * 0.08;
      const pits = -Math.max(0, noise(p.x * 6 + 4, p.y * 6, p.z * 6) - 0.35) * 0.08 * side;
      return low + crust + grain + fringe + pits;
    },
    color: (c, p, n) => {
      const a = fbm(noise, p.x * 1.5 + 11, p.y * 2, p.z * 1.5, 4);
      const b = fbm(noise, p.x * 5, p.y * 5, p.z * 5, 3);
      const e = noise(p.x * 13, p.y * 13, p.z * 13);
      c.set('#5a2a12');
      c.lerp(C('#2a1208'), smooth(0.02, 0.35, a));
      c.lerp(C('#7a3d1a'), smooth(0.05, 0.45, -b));
      c.lerp(C('#8a4a22'), smooth(0.35, 0.7, e) * 0.45);
      const topness = smooth(0.55, 0.95, n.y);
      const sear = fbm(noise, p.x * 1.15 + 3, 5, p.z * 1.15, 3);
      c.lerp(C('#1c0b04'), topness * smooth(0.02, 0.28, sear) * 0.85);
      const rim = smooth(1.8, 2.04, Math.hypot(p.x, p.z));
      c.lerp(C('#3a1808'), rim * smooth(-0.1, 0.3, b) * 0.7);
    },
  });

  const mat = foodMaterial(
    { vertexColors: true, roughness: 0.54, clearcoat: 0.42, clearcoatRoughness: 0.26, specularIntensity: 0.55 },
    detail,
    { scale: 0.95, albedoFine: 0.55, albedoMid: 0.3, albedoLarge: 0.15, roughVar: 0.35, bump: 0.9, bumpMid: 0.75, pores: 0.35, poreBump: 0.45, ao: { y0: 0.0, y1: 0.34, floor: 0.45 }, specTint: '#ffa56e' },
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  group.scale.set(1, 1.22, 1); // carne más gruesa y jugosa en el hero (las capas superiores ya se compensaron en burger.js)
  return { group, materials: [mat] };
}
