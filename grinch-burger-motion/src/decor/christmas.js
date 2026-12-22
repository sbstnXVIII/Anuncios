// Adornos 3D estilizados: esferas, bastones de caramelo y acebo.
import * as THREE from 'three';
import { mulberry32, TAU } from '../core/util.js';

const C = (h) => new THREE.Color(h);

function stripeTexture(a, b, n, tilt) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  g.fillStyle = b;
  const step = 256 / n;
  for (let k = -n * 2; k < n * 3; k++) {
    g.beginPath();
    g.moveTo(k * step, 0); g.lineTo(k * step + step * 0.45, 0);
    g.lineTo(k * step + step * 0.45 + 256 * tilt, 256); g.lineTo(k * step + 256 * tilt, 256);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeBauble(color, { stripes = false } = {}) {
  const g = new THREE.Group();
  const params = { color: C(color), metalness: 0.85, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 };
  if (stripes) {
    params.map = stripeTexture('#ffffff', '#e9c46a', 6, 0);
    params.map.repeat.set(1, 1);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 28), new THREE.MeshPhysicalMaterial(params));
  const gold = new THREE.MeshPhysicalMaterial({ color: C('#d9a441'), metalness: 1, roughness: 0.28 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 24), gold);
  cap.position.y = 0.53;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 10, 24), gold);
  ring.position.y = 0.67;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.497, 0.012, 8, 64), gold);
  band.rotation.x = Math.PI / 2;
  g.add(ball, cap, ring, band);
  return g;
}

export function makeCandyCane() {
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(0, -1.3 + (i / 10) * 1.9, 0));
  const R = 0.42;
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    pts.push(new THREE.Vector3(R + Math.cos(a) * R, 0.6 + Math.sin(a) * R, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 120, 0.14, 20, false);
  const tex = stripeTexture('#f6f1ea', '#d50f22', 4, 0.5);
  tex.repeat.set(5, 1);
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 });
  const m = new THREE.Mesh(geo, mat);
  const capMat = new THREE.MeshPhysicalMaterial({ color: C('#f6f1ea'), roughness: 0.2, clearcoat: 1 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), capMat);
  c1.position.copy(pts[0]);
  const c2 = c1.clone();
  c2.position.copy(pts[pts.length - 1]);
  const g = new THREE.Group();
  g.add(m, c1, c2);
  return g;
}

function leafGeometry() {
  const s = new THREE.Shape();
  const n = 4;
  s.moveTo(0, 0);
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * 2, y1 = ((i + 1) / n) * 2;
    const w = 0.42 * Math.sin(Math.PI * ((i + 0.7) / (n + 0.6)));
    s.quadraticCurveTo(w * 0.55, y0 + 0.14, w + 0.1, y0 + 0.36);
    s.quadraticCurveTo(w * 0.55, y1 - 0.1, i === n - 1 ? 0 : w * 0.4, i === n - 1 ? 2.15 : y1);
  }
  for (let i = n - 1; i >= 0; i--) {
    const y0 = (i / n) * 2, y1 = ((i + 1) / n) * 2;
    const w = 0.42 * Math.sin(Math.PI * ((i + 0.7) / (n + 0.6)));
    s.quadraticCurveTo(-w * 0.55, y1 - 0.1, -w - 0.1, y0 + 0.36);
    s.quadraticCurveTo(-w * 0.55, y0 + 0.14, i === 0 ? 0 : -w * 0.4, y0);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 12 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, p.getZ(i) + Math.abs(x) * 0.28 - Math.pow(y - 1, 2) * 0.12 + 0.015 * Math.sin(y * 9) * Math.abs(x));
  }
  g.computeVertexNormals();
  return g;
}

export function makeHolly(seed = 1) {
  const rand = mulberry32(seed);
  const g = new THREE.Group();
  const leafMat = new THREE.MeshPhysicalMaterial({ color: C('#0f5d25'), roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const veinMat = new THREE.MeshStandardMaterial({ color: C('#7fbf4a'), roughness: 0.5 });
  const geo = leafGeometry();
  for (const [a, k] of [[0.9, 1.0], [-0.9, 0.92], [Math.PI, 0.78]]) {
    const leaf = new THREE.Group();
    const m = new THREE.Mesh(geo, leafMat);
    const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.8, 6), veinMat);
    vein.position.set(0, 0.92, 0.07);
    leaf.add(m, vein);
    leaf.rotation.z = a + (rand() - 0.5) * 0.2;
    leaf.rotation.x = -0.15;
    leaf.scale.setScalar(k * 0.75);
    g.add(leaf);
  }
  const berryMat = new THREE.MeshPhysicalMaterial({ color: C('#c00f1f'), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
  for (const [x, y, z, r] of [[0.0, 0.08, 0.2, 0.19], [0.27, -0.08, 0.17, 0.16], [-0.22, -0.13, 0.16, 0.17]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), berryMat);
    b.position.set(x, y, z);
    g.add(b);
  }
  return g;
}

export { TAU };
