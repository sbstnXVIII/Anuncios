// Láminas viscosas que se doblan sobre un soporte y gotean (queso y salsa).
import * as THREE from 'three';
import { angDiff, createNoise, smooth, clamp, TAU } from '../core/util.js';

export class Drape {
  constructor({
    domain = 'square', res = 90, resR = 40, resA = 200,
    half = 1.75, rotation = 0.12, corner = 9, radius = 1.6, outlineNoise = 0.05,
    drips = [], support, bend = 0.2, thickness = 0.09, material, seed = 5, wobble = 0.012, wobbleFreq = 2.1, outlineFreq = 2.3,
  }) {
    this.support = support;
    this.bend = bend;
    this.thickness = thickness;
    this.drips = drips;
    this.wobble = wobble;
    this.wobbleFreq = wobbleFreq;
    this.noise = createNoise(seed);
    this.domain = domain;
    const closed = domain === 'disc';
    this.nu = closed ? resA : res;
    this.nv = closed ? resR : res;
    this.cols = closed ? this.nu : this.nu + 1;
    this.rows = this.nv + 1;
    const count = this.cols * this.rows;
    this.base = new Float32Array(count * 3); // d, phi, edge
    const cr = Math.cos(rotation), sr = Math.sin(rotation);
    for (let j = 0; j < this.rows; j++) {
      for (let i = 0; i < this.cols; i++) {
        let d, phi, edge;
        if (closed) {
          phi = (i / this.nu) * TAU;
          const k = j / this.nv;
          const R0 = radius * (1 + outlineNoise * this.noise(Math.cos(phi) * outlineFreq, Math.sin(phi) * outlineFreq, 0));
          d = k * R0;
          edge = k;
        } else {
          const s = (i / this.nu) * 2 - 1, t = (j / this.nv) * 2 - 1;
          const k = Math.max(Math.abs(s), Math.abs(t));
          let f = 0;
          if (k > 0) f = k / Math.pow(Math.pow(Math.abs(s), corner) + Math.pow(Math.abs(t), corner), 1 / corner);
          const x0 = s * f * half, z0 = t * f * half;
          const x = x0 * cr - z0 * sr, z = x0 * sr + z0 * cr;
          d = Math.hypot(x, z);
          phi = Math.atan2(z, x);
          d *= 1 + outlineNoise * k * k * this.noise(x * 1.4, z * 1.4, 1.5);
          edge = k;
        }
        const o = (j * this.cols + i) * 3;
        this.base[o] = d; this.base[o + 1] = phi; this.base[o + 2] = edge;
      }
    }
    // contorno
    this.boundary = [];
    this.inner = [];
    if (closed) {
      for (let i = 0; i < this.nu; i++) {
        this.boundary.push((this.rows - 1) * this.cols + i);
        this.inner.push((this.rows - 2) * this.cols + i);
      }
    } else {
      const n = this.nu;
      const id = (i, j) => j * this.cols + i;
      for (let i = 0; i < n; i++) { this.boundary.push(id(i, 0)); this.inner.push(id(clamp(i, 1, n - 1), 1)); }
      for (let j = 0; j < n; j++) { this.boundary.push(id(n, j)); this.inner.push(id(n - 1, clamp(j, 1, n - 1))); }
      for (let i = n; i > 0; i--) { this.boundary.push(id(i, n)); this.inner.push(id(clamp(i, 1, n - 1), n - 1)); }
      for (let j = n; j > 0; j--) { this.boundary.push(id(0, j)); this.inner.push(id(1, clamp(j, 1, n - 1))); }
    }
    const L = this.boundary.length;
    this.count = count;
    this.pos = new Float32Array((count * 2 + L * 3) * 3);
    this.tmpN = new Float32Array(count * 3);
    const idx = [];
    const cellsI = closed ? this.nu : this.nu;
    for (let j = 0; j < this.nv; j++) {
      for (let i = 0; i < cellsI; i++) {
        const a = j * this.cols + i, b = j * this.cols + ((i + 1) % this.cols);
        const c = (j + 1) * this.cols + i, d = (j + 1) * this.cols + ((i + 1) % this.cols);
        if (closed) {
          idx.push(a, b, c, b, d, c);
          idx.push(count + a, count + c, count + b, count + b, count + c, count + d);
        } else {
          idx.push(a, c, b, b, c, d);
          idx.push(count + a, count + b, count + c, count + b, count + d, count + c);
        }
      }
    }
    const s0 = count * 2;
    for (let k = 0; k < L; k++) {
      const k2 = (k + 1) % L;
      const t0 = s0 + k * 3, t1 = s0 + k2 * 3;
      idx.push(t0, t0 + 1, t1, t1, t0 + 1, t1 + 1);
      idx.push(t0 + 1, t0 + 2, t1 + 1, t1 + 1, t0 + 2, t1 + 2);
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(idx);
    material.side = THREE.DoubleSide;
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.lastKey = null;
    this.melt = -1;
  }

  extension(phi, melt) {
    let e = 0;
    for (const d of this.drips) {
      const a = angDiff(phi, d.phi) / d.width;
      if (Math.abs(a) > 3) continue;
      const lobe = Math.exp(-a * a * a * a * 0.9 - a * a * 0.2);
      e += d.len * lobe * Math.pow(clamp((melt - (d.delay || 0)) / (1 - (d.delay || 0))), 1.4);
    }
    return e;
  }

  /** punto de la superficie superior para (distancia, ángulo, fusión) */
  place(d, phi, melt, out) {
    const top = 0;
    const R = this.support(phi);
    const k = this.bend;
    const Rr = R - k;
    const bmax = melt * 1.55;
    let radial = d, y = top;
    if (d > Rr && bmax > 1e-4) {
      const e = d - Rr;
      const beta = Math.min(e / k, bmax);
      radial = Rr + k * Math.sin(beta) + (e - k * beta) * Math.cos(beta);
      y = top - k * (1 - Math.cos(beta)) - (e - k * beta) * Math.sin(beta);
    }
    out.x = Math.cos(phi) * radial;
    out.z = Math.sin(phi) * radial;
    out.y = y;
    return out;
  }

  /** punta de un goteo para colocar gotas */
  tip(i, melt, base = 0) {
    const d = this.drips[i];
    const R0 = base || this.baseRadius(d.phi);
    return this.place(R0 + this.extension(d.phi, melt), d.phi, melt, new THREE.Vector3());
  }

  baseRadius(phi) {
    // radio del contorno en esa dirección
    let best = 0, bd = 10;
    for (const b of this.boundary) {
      const o = b * 3;
      const a = Math.abs(angDiff(this.base[o + 1], phi));
      if (a < bd) { bd = a; best = this.base[o]; }
    }
    return best;
  }

  update(melt) {
    if (Math.abs(melt - this.melt) < 1e-4) return;
    this.melt = melt;
    const p = new THREE.Vector3();
    const P = this.pos, B = this.base, N = this.tmpN;
    const th = this.thickness;
    const thickArr = this.thickArr || (this.thickArr = new Float32Array(this.count));
    for (let v = 0; v < this.count; v++) {
      let d = B[v * 3];
      const phi = B[v * 3 + 1], edge = B[v * 3 + 2];
      const w = smooth(0.55, 1.0, edge);
      const ext = this.extension(phi, melt);
      d += ext * w * w;
      this.place(d, phi, melt, p);
      p.y += this.noise(p.x * this.wobbleFreq, p.z * this.wobbleFreq, 0.3) * this.wobble;
      P[v * 3] = p.x; P[v * 3 + 1] = p.y; P[v * 3 + 2] = p.z;
      // grosor: gota abultada en las puntas, canto redondeado
      thickArr[v] = th * (1 + 1.3 * Math.pow(w, 3) * clamp(ext * 2.2) - 0.35 * Math.pow(edge, 10));
    }
    // normales de la malla superior (diferencias finitas)
    const cols = this.cols, rows = this.rows, closed = this.domain === 'disc';
    const u = new THREE.Vector3(), vv = new THREE.Vector3(), n = new THREE.Vector3();
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const il = closed ? (i - 1 + cols) % cols : Math.max(0, i - 1);
        const ir = closed ? (i + 1) % cols : Math.min(cols - 1, i + 1);
        const jl = Math.max(0, j - 1), jr = Math.min(rows - 1, j + 1);
        const a = (j * cols + il) * 3, b = (j * cols + ir) * 3, c = (jl * cols + i) * 3, d = (jr * cols + i) * 3;
        u.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
        vv.set(P[d] - P[c], P[d + 1] - P[c + 1], P[d + 2] - P[c + 2]);
        if (closed) n.crossVectors(u, vv); else n.crossVectors(vv, u);
        if (n.lengthSq() < 1e-10) n.set(0, 1, 0);
        n.normalize();
        const o = (j * cols + i) * 3;
        N[o] = n.x; N[o + 1] = n.y; N[o + 2] = n.z;
      }
    }
    const off = this.count * 3;
    for (let v = 0; v < this.count; v++) {
      const o = v * 3, t = thickArr[v];
      P[off + o] = P[o] - N[o] * t;
      P[off + o + 1] = P[o + 1] - N[o + 1] * t;
      P[off + o + 2] = P[o + 2] - N[o + 2] * t;
    }
    const s0 = this.count * 6;
    for (let k = 0; k < this.boundary.length; k++) {
      const v = this.boundary[k], vi = this.inner[k];
      const o = v * 3, oi = vi * 3, t = thickArr[v];
      let ox = P[o] - P[oi], oy = P[o + 1] - P[oi + 1], oz = P[o + 2] - P[oi + 2];
      const l = Math.hypot(ox, oy, oz) || 1;
      ox /= l; oy /= l; oz /= l;
      const base = s0 + k * 9;
      P[base] = P[o]; P[base + 1] = P[o + 1]; P[base + 2] = P[o + 2];
      P[base + 3] = (P[o] + P[off + o]) / 2 + ox * t * 0.55;
      P[base + 4] = (P[o + 1] + P[off + o + 1]) / 2 + oy * t * 0.55;
      P[base + 5] = (P[o + 2] + P[off + o + 2]) / 2 + oz * t * 0.55;
      P[base + 6] = P[off + o]; P[base + 7] = P[off + o + 1]; P[base + 8] = P[off + o + 2];
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

/** gota en forma de lágrima */
export function dropletGeometry() {
  const pts = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n; // 0 abajo, 1 arriba
    const a = t * Math.PI;
    let r = Math.sin(a) * (1 - t * 0.62);
    const y = -Math.cos(a) * 0.5 + t * t * 1.2;
    pts.push(new THREE.Vector2(Math.max(0, r), y));
  }
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}
