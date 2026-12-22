// Pan brioche verde: corteza glaseada, miga del corte y ajonjolí.
import * as THREE from 'three';
import { createNoise, fbm, mulberry32, smooth, TAU } from '../core/util.js';
import { latheSurface, splineProfile } from './geo.js';
import { foodMaterial } from '../gfx/materials.js';
import { bakeCrumb } from '../gfx/bake.js';

const C = (h) => new THREE.Color(h);

function crustMaterial(detail, ao) {
  return foodMaterial(
    {
      vertexColors: true,
      roughness: 0.52,
      clearcoat: 0.32,
      clearcoatRoughness: 0.3,
      specularIntensity: 0.75,
      sheen: 0.45,
      sheenRoughness: 0.55,
      sheenColor: C('#b9e65a'),
    },
    detail,
    { scale: 0.5, albedoFine: 0.14, albedoMid: 0.14, albedoLarge: 0.14, roughVar: 0.16, bump: 0.22, bumpMid: 0.55, pores: 0.05, poreBump: 0.12, ao },
  );
}

function crumbMaterial(renderer, detail, seed, ao) {
  const tex = bakeCrumb(renderer, '#cfe08a', '#7e9c3c', '#8a8f22', seed);
  return foodMaterial(
    { map: tex.map, normalMap: tex.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.74, sheen: 0.3, sheenColor: C('#e8f5b0'), sheenRoughness: 0.8 },
    detail,
    { scale: 0.9, albedoFine: 0.1, albedoMid: 0.06, albedoLarge: 0.04, bump: 0.3, bumpMid: 0.1, ao },
  );
}

export function createTopBun(renderer, detail) {
  const noise = createNoise(11);
  const H = 1.6;
  const profile = splineProfile([
    [1.66, 0.0], [1.9, 0.025], [2.05, 0.15], [2.1, 0.34], [2.07, 0.57], [1.96, 0.83],
    [1.74, 1.09], [1.42, 1.31], [1.0, 1.48], [0.52, 1.575], [0.0, 1.6],
  ], 90);

  const top = C('#285c08'), mid = C('#428612'), band = C('#b7cf62'), low = C('#7a9e2a'), toast = C('#1c4006'), warm = C('#7a8a0e');
  const geo = latheSurface({
    nu: 200,
    profile,
    radiusMod: (th) => 1 + 0.018 * Math.cos(th * 2 + 0.6) + 0.012 * noise(Math.cos(th) * 1.7, Math.sin(th) * 1.7, 3),
    displace: (p, n, th, j) => {
      const w = smooth(0, 6, j);
      return w * (fbm(noise, p.x * 0.85, p.y * 0.85, p.z * 0.85, 3) * 0.07 + noise(p.x * 2.4, p.y * 2.4, p.z * 2.4) * 0.016 + noise(p.x * 8, p.y * 8, p.z * 8) * 0.0035);
    },
    color: (c, p) => {
      const h = p.y / H;
      c.copy(low);
      c.lerp(band, smooth(0.04, 0.14, h) * (1 - smooth(0.2, 0.34, h + noise(p.x * 1.3, 0, p.z * 1.3) * 0.05)));
      c.lerp(mid, smooth(0.2, 0.42, h + fbm(noise, p.x * 1.4, p.y * 1.4, p.z * 1.4, 3) * 0.12));
      c.lerp(top, smooth(0.5, 0.95, h + fbm(noise, p.x * 1.1 + 7, p.y, p.z * 1.1, 3) * 0.25));
      const t = fbm(noise, p.x * 0.8 + 3, p.y * 0.8, p.z * 0.8, 4);
      c.lerp(toast, smooth(0.08, 0.45, t) * smooth(0.45, 0.9, h) * 0.65);
      c.lerp(warm, smooth(0.15, 0.5, -t) * 0.35);
    },
  });
  const crust = crustMaterial(detail, { y0: -0.05, y1: 0.42, floor: 0.55 });
  const mesh = new THREE.Mesh(geo, crust);
  mesh.castShadow = true; mesh.receiveShadow = true;

  const face = latheSurface({
    nu: 200,
    profile: Array.from({ length: 24 }, (_, i) => new THREE.Vector2((1.66 * i) / 23, 0)),
    radiusMod: (th) => 1 + 0.018 * Math.cos(th * 2 + 0.6) + 0.012 * noise(Math.cos(th) * 1.7, Math.sin(th) * 1.7, 3),
    displace: (p, n, th, j) => (1 - smooth(18, 23, j)) * (fbm(noise, p.x * 2, 0, p.z * 2, 3) * 0.04 + noise(p.x * 6, 1, p.z * 6) * 0.012),
    uvPlanar: 1.72,
  });
  const crumb = crumbMaterial(renderer, detail, 0.13, { y0: -1, y1: 0.0, floor: 0.6 });
  const faceMesh = new THREE.Mesh(face, crumb);
  faceMesh.receiveShadow = true; faceMesh.castShadow = true;

  const group = new THREE.Group();
  group.add(mesh, faceMesh, createSeeds(geo));
  return { group, materials: [crust, crumb] };
}

function seedGeometry() {
  const g = new THREE.SphereGeometry(1, 12, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const taper = 1 - 0.45 * Math.max(0, x);
    y *= taper; z *= taper;
    p.setXYZ(i, x * 0.082, y * 0.026, z * 0.047);
  }
  g.computeVertexNormals();
  return g;
}

function createSeeds(bunGeo) {
  const rand = mulberry32(77);
  const P = bunGeo.attributes.position, N = bunGeo.attributes.normal;
  const cand = [];
  for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.86) cand.push(i);
  const chosen = [];
  let guard = 0;
  while (chosen.length < 170 && guard++ < 40000) {
    const k = cand[(rand() * cand.length) | 0];
    const x = P.getX(k), y = P.getY(k), z = P.getZ(k);
    // menos densidad hacia abajo
    if (rand() > 0.35 + smooth(0.9, 1.45, y) * 0.65) continue;
    if (chosen.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 + (c.z - z) ** 2 < 0.034)) continue;
    chosen.push({ x, y, z, k });
  }
  const mat = new THREE.MeshPhysicalMaterial({ color: '#f4e3b8', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: C('#fff6d8') });
  const inst = new THREE.InstancedMesh(seedGeometry(), mat, chosen.length);
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), pos = new THREE.Vector3(), s = new THREE.Vector3();
  const col = new THREE.Color();
  chosen.forEach((c, i) => {
    n.fromBufferAttribute(N, c.k).normalize();
    q.setFromUnitVectors(up, n);
    q2.setFromAxisAngle(n, rand() * TAU);
    q.premultiply(q2);
    pos.set(c.x, c.y, c.z).addScaledVector(n, 0.012);
    const k = 0.85 + rand() * 0.3;
    s.set(k, k, k);
    m.compose(pos, q, s);
    inst.setMatrixAt(i, m);
    col.set('#f2dfb0').lerp(C('#d8ae64'), rand() * 0.55);
    inst.setColorAt(i, col);
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  return inst;
}

export function createBottomBun(renderer, detail) {
  const noise = createNoise(23);
  const profile = splineProfile([
    [0, 0.0], [0.9, 0.0], [1.55, 0.005], [1.84, 0.05], [1.99, 0.18], [2.03, 0.34], [1.98, 0.5], [1.86, 0.595], [1.74, 0.62],
  ], 56);
  const base = C('#4f8414'), under = C('#38590b'), band = C('#b0c95a'), side = C('#458012'), toast = C('#2b4f09');
  const radiusMod = (th) => 1 + 0.015 * Math.cos(th * 2 - 0.3) + 0.014 * noise(Math.cos(th) * 1.5, Math.sin(th) * 1.5, 9);
  const geo = latheSurface({
    nu: 200,
    profile,
    radiusMod,
    displace: (p, n, th, j, r) => {
      if (r < 0.2) return 0;
      const w = 1 - smooth(50, 56, j);
      return w * (fbm(noise, p.x * 0.9, p.y * 2, p.z * 0.9, 3) * 0.05 + noise(p.x * 3, p.y * 3, p.z * 3) * 0.012);
    },
    color: (c, p) => {
      c.copy(under);
      c.lerp(side, smooth(0.04, 0.2, p.y + noise(p.x, 0, p.z) * 0.05));
      c.lerp(base, smooth(0.2, 0.4, p.y));
      c.lerp(band, smooth(0.42, 0.55, p.y + noise(p.x * 1.2, 2, p.z * 1.2) * 0.05));
      const t = fbm(noise, p.x * 1.1, p.y, p.z * 1.1, 4);
      c.lerp(toast, smooth(0.1, 0.45, t) * 0.6 * (1 - smooth(0.4, 0.55, p.y)));
    },
  });
  const crust = crustMaterial(detail, { y0: -0.1, y1: 0.55, floor: 0.75 });
  const mesh = new THREE.Mesh(geo, crust);
  mesh.castShadow = true; mesh.receiveShadow = true;

  const face = latheSurface({
    nu: 200,
    profile: Array.from({ length: 24 }, (_, i) => new THREE.Vector2(1.74 * (1 - i / 23), 0.62)),
    radiusMod,
    displace: (p, n, th, j) => smooth(0, 4, j) * (fbm(noise, p.x * 2.2, 0, p.z * 2.2, 3) * 0.035 + noise(p.x * 7, 1, p.z * 7) * 0.01),
    uvPlanar: 1.8,
  });
  const crumb = crumbMaterial(renderer, detail, 0.57, { y0: 0.0, y1: 1.3, floor: 0.45 });
  const faceMesh = new THREE.Mesh(face, crumb);
  faceMesh.receiveShadow = true; faceMesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh, faceMesh);
  return { group, materials: [crust, crumb] };
}
