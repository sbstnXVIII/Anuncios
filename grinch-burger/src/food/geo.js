// Constructores de geometría compartidos.
import * as THREE from 'three';
import { TAU } from '../core/util.js';

/** Superficie de revolución con perfil (r,y), modulación angular, desplazamiento y color por vértice. */
export function latheSurface({ nu = 160, profile, radiusMod, displace, color, uvPlanar = 0 }) {
  const rings = [];
  const pos = [];
  const meta = []; // [theta, j, r, y]
  for (let j = 0; j < profile.length; j++) {
    const { x: r, y } = profile[j];
    const ring = [];
    if (r < 1e-4) {
      const idx = pos.length / 3;
      pos.push(0, y, 0);
      meta.push([0, j, 0, y]);
      for (let i = 0; i < nu; i++) ring.push(idx);
    } else {
      for (let i = 0; i < nu; i++) {
        const th = (i / nu) * TAU;
        const m = radiusMod ? radiusMod(th, r, y) : 1;
        ring.push(pos.length / 3);
        pos.push(Math.cos(th) * r * m, y, Math.sin(th) * r * m);
        meta.push([th, j, r, y]);
      }
    }
    rings.push(ring);
  }
  const index = [];
  for (let j = 0; j < rings.length - 1; j++) {
    const A = rings[j], B = rings[j + 1];
    for (let i = 0; i < nu; i++) {
      const a = A[i], b = A[(i + 1) % nu], c = B[i], d = B[(i + 1) % nu];
      if (a !== b) index.push(a, c, b);
      if (c !== d) index.push(b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal;
  if (displace) {
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    const out = new Float32Array(P.array.length);
    for (let k = 0; k < P.count; k++) {
      p.fromBufferAttribute(P, k);
      n.fromBufferAttribute(N, k);
      const d = displace(p, n, meta[k][0], meta[k][1], meta[k][2], meta[k][3]);
      p.addScaledVector(n, d);
      out[k * 3] = p.x; out[k * 3 + 1] = p.y; out[k * 3 + 2] = p.z;
    }
    P.array.set(out);
    P.needsUpdate = true;
    g.computeVertexNormals();
  }
  if (color) {
    const col = new Float32Array(P.count * 3);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    for (let k = 0; k < P.count; k++) {
      p.fromBufferAttribute(P, k);
      n.fromBufferAttribute(g.attributes.normal, k);
      color(c, p, n, meta[k][0], meta[k][1]);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (uvPlanar) {
    const uv = new Float32Array(P.count * 2);
    for (let k = 0; k < P.count; k++) {
      uv[k * 2] = P.getX(k) / (2 * uvPlanar) + 0.5;
      uv[k * 2 + 1] = P.getZ(k) / (2 * uvPlanar) + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return g;
}

export function splineProfile(points, n = 80) {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = curve.getSpacedPoints(n);
  for (const p of pts) p.x = Math.max(0, p.x);
  return pts;
}

/** Tubo con radio variable y sección elíptica (hebras de cebolla, etc.) */
export function taperedTube(curve, segments, radial, radiusFn, flat = 0.6, colorFn) {
  const frames = curve.computeFrenetFrames(segments, false);
  const pos = [], nor = [], col = [], idx = [];
  const P = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T);
    side.crossVectors(up, T);
    if (side.lengthSq() < 1e-4) side.copy(frames.normals[i]);
    side.normalize();
    B.crossVectors(T, side).normalize();
    const r = radiusFn(t);
    if (colorFn) colorFn(c, t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      v.copy(side).multiplyScalar(Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r * flat);
      n.copy(side).multiplyScalar(Math.cos(a) * flat).addScaledVector(B, Math.sin(a)).normalize();
      pos.push(P.x + v.x, P.y + v.y, P.z + v.z);
      nor.push(n.x, n.y, n.z);
      if (colorFn) col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export function mergeGeometries(list) {
  let vCount = 0, iCount = 0;
  for (const g of list) { vCount += g.attributes.position.count; iCount += g.index.count; }
  const names = Object.keys(list[0].attributes);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = list[0].attributes[name].itemSize;
    const arr = new Float32Array(vCount * size);
    let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const index = new Uint32Array(iCount);
  let io = 0, vo = 0;
  for (const g of list) {
    const ia = g.index.array;
    for (let k = 0; k < ia.length; k++) index[io + k] = ia[k] + vo;
    io += ia.length; vo += g.attributes.position.count;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
