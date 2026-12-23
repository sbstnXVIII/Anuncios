// Tocino, pepinillos, cebolla caramelizada y lechuga.
import * as THREE from 'three';
import { createNoise, fbm, mulberry32, smooth, lerp, TAU } from '../core/util.js';
import { taperedTube, mergeGeometries } from './geo.js';
import { foodMaterial } from '../gfx/materials.js';

const C = (h) => new THREE.Color(h);

function canvasTexture(w, h, draw, renderer) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// ---------------- TOCINO ----------------
function baconTexture(renderer, seed) {
  const rand = mulberry32(seed);
  const noise = createNoise(seed);
  return canvasTexture(1024, 256, (g, W, H) => {
    const img = g.createImageData(W, H);
    const meat = [118, 30, 14], meatDark = [70, 16, 8], meatLight = [152, 48, 20], fat = [226, 168, 118], fatHot = [196, 120, 60], crisp = [60, 18, 6];
    const bands = [[0.2, 0.07], [0.5, 0.055], [0.77, 0.085]];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const n1 = fbm(noise, u * 9, v * 3, 0, 4);
        const n2 = fbm(noise, u * 30, v * 10, 2, 3);
        let col = mix(meat, meatDark, smooth(0.0, 0.4, n1));
        col = mix(col, meatLight, smooth(0.05, 0.4, -n1));
        for (const [c, w] of bands) {
          const wob = noise(u * 5 + c * 10, c * 3, 0) * 0.08 + noise(u * 17, c * 7, 0) * 0.03;
          const d = Math.abs(v - c - wob);
          const ww = w * (0.8 + 0.6 * noise(u * 4, c, 1));
          const f = 1 - smooth(ww * 0.45, ww, d);
          let fc = mix(fat, fatHot, smooth(0.0, 0.5, n2 + n1 * 0.5));
          col = mix(col, fc, f * 0.95);
        }
        col = mix(col, crisp, smooth(0.28, 0.55, n2) * 0.6);
        const edge = Math.max(smooth(0.86, 1.0, v), 1 - smooth(0.0, 0.14, v));
        col = mix(col, crisp, edge * 0.65);
        const i = (y * W + x) * 4;
        img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    for (let k = 0; k < 260; k++) {
      g.fillStyle = rand() > 0.5 ? 'rgba(40,8,0,0.35)' : 'rgba(255,190,120,0.25)';
      g.beginPath();
      g.ellipse(rand() * W, rand() * H, 2 + rand() * 6, 1 + rand() * 3, rand() * 3, 0, TAU);
      g.fill();
    }
  }, renderer);
}

function baconGeometry({ len, wid, thick, freq, amp, phase, seed }) {
  const noise = createNoise(seed);
  const nu = 130, nv = 16;
  const top = [], bot = [], uv = [];
  const P = (u, v) => {
    const x = (u - 0.5) * len;
    const taper = 1 - 0.22 * smooth(0.86, 1.0, Math.abs(2 * u - 1));
    const w = wid * (1 + 0.13 * noise(u * 7, 1, 0)) * taper;
    const wave = Math.sin(u * len * freq * TAU + phase) * amp * (1 + 0.4 * noise(u * 3, 0, 0));
    const ripple = 0.022 * Math.sin(v * 9 + u * 23) + 0.028 * noise(u * 11, v * 4, 0) + 0.09 * Math.pow(Math.abs(2 * v), 3) * noise(u * 6, v > 0 ? 3 : 7, 0);
    const z = v * w + 0.05 * noise(u * 2.5, 4, 0) + 0.012 * noise(u * 30, v * 2, 5) * (Math.abs(v) > 0.45 ? 4 : 1);
    return [x, wave + ripple, z];
  };
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv - 0.5;
      const [x, y, z] = P(u, v);
      const t = thick * (1 - 0.3 * Math.pow(Math.abs(2 * v), 6));
      top.push(x, y + t / 2, z);
      bot.push(x, y - t / 2, z);
      uv.push(u, v + 0.5);
    }
  }
  const nTop = top.length / 3;
  const pos = top.concat(bot);
  const uvs = uv.concat(uv);
  const idx = [];
  const id = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
      idx.push(nTop + a, nTop + b, nTop + c, nTop + b, nTop + d, nTop + c);
    }
  }
  // cantos
  const side = (list) => {
    for (let k = 0; k < list.length - 1; k++) {
      const a = list[k], b = list[k + 1];
      const s = pos.length / 3;
      for (const q of [a, b, a + nTop, b + nTop]) {
        pos.push(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]);
        uvs.push(uvs[q * 2], uvs[q * 2 + 1]);
      }
      idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
    }
  };
  side(Array.from({ length: nu + 1 }, (_, i) => id(i, 0)));
  side(Array.from({ length: nu + 1 }, (_, i) => id(nu - i, nv)));
  side(Array.from({ length: nv + 1 }, (_, j) => id(0, nv - j)));
  side(Array.from({ length: nv + 1 }, (_, j) => id(nu, j)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createBacon(renderer, detail) {
  const group = new THREE.Group();
  const materials = [];
  const strips = [
    { len: 4.75, wid: 0.72, thick: 0.075, freq: 0.62, amp: 0.095, phase: 0.4, seed: 3, pos: [0.12, 0.03, 0.78], rot: 0.3 },
    { len: 4.6, wid: 0.66, thick: 0.075, freq: 0.7, amp: 0.085, phase: 2.2, seed: 8, pos: [-0.05, 0.0, -0.45], rot: -0.5 },
    { len: 4.5, wid: 0.68, thick: 0.075, freq: 0.66, amp: 0.095, phase: 4.1, seed: 15, pos: [-0.2, 0.06, -0.1], rot: 2.65 },
  ];
  const parts = [];
  for (const s of strips) {
    const mat = foodMaterial(
      { map: baconTexture(renderer, s.seed + 100), roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.18, side: THREE.DoubleSide, specularIntensity: 0.9 },
      detail,
      { scale: 1.1, albedoFine: 0.25, albedoMid: 0.15, albedoLarge: 0.1, roughVar: 0.3, bump: 0.9, bumpMid: 0.5, pores: 0.12, poreBump: 0.25 },
    );
    materials.push(mat);
    const mesh = new THREE.Mesh(baconGeometry(s), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.set(...s.pos);
    holder.rotation.y = s.rot;
    group.add(holder);
    parts.push({ obj: holder, home: holder.position.clone(), rot: s.rot });
  }
  return { group, materials, parts };
}

// ---------------- PEPINILLOS ----------------
function pickleTexture(renderer, seed) {
  const rand = mulberry32(seed);
  return canvasTexture(512, 512, (g, W) => {
    const c = W / 2;
    const skin = g.createRadialGradient(c, c, W * 0.36, c, c, W * 0.5);
    skin.addColorStop(0, '#8f9e2e'); skin.addColorStop(0.55, '#4f6413'); skin.addColorStop(1, '#2e3f0a');
    g.fillStyle = '#2e3f0a'; g.fillRect(0, 0, W, W);
    g.fillStyle = skin; g.beginPath(); g.arc(c, c, c, 0, TAU); g.fill();
    const flesh = g.createRadialGradient(c, c, 10, c, c, W * 0.42);
    flesh.addColorStop(0, '#c9c35a'); flesh.addColorStop(0.55, '#b3b442'); flesh.addColorStop(0.85, '#a0a836'); flesh.addColorStop(1, '#6e8020');
    g.fillStyle = flesh; g.beginPath(); g.arc(c, c, W * 0.42, 0, TAU); g.fill();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.3;
      g.save(); g.translate(c, c); g.rotate(a);
      const lobe = g.createRadialGradient(W * 0.14, 0, 5, W * 0.14, 0, W * 0.17);
      lobe.addColorStop(0, 'rgba(226,216,120,0.95)'); lobe.addColorStop(1, 'rgba(180,180,60,0.2)');
      g.fillStyle = lobe;
      g.beginPath(); g.ellipse(W * 0.15, 0, W * 0.17, W * 0.1, 0, 0, TAU); g.fill();
      for (let i = 0; i < 16; i++) {
        const x = W * (0.07 + rand() * 0.19), y = W * (rand() - 0.5) * 0.14;
        g.save(); g.translate(x, y); g.rotate(rand() * 0.8 - 0.4);
        g.fillStyle = '#efe6a8'; g.strokeStyle = 'rgba(100,110,30,0.7)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(0, 0, 10, 6, 0, 0, TAU); g.fill(); g.stroke();
        g.restore();
      }
      g.restore();
    }
    g.strokeStyle = 'rgba(225,230,150,0.28)'; g.lineWidth = 3;
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU, r0 = W * (0.1 + rand() * 0.2), r1 = r0 + W * (0.05 + rand() * 0.12);
      g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      g.quadraticCurveTo(c + Math.cos(a + 0.08) * (r0 + r1) / 2, c + Math.sin(a + 0.08) * (r0 + r1) / 2, c + Math.cos(a) * Math.min(r1, W * 0.41), c + Math.sin(a) * Math.min(r1, W * 0.41));
      g.stroke();
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = rand() > 0.5 ? 'rgba(255,255,200,0.18)' : 'rgba(40,60,0,0.18)';
      g.beginPath(); g.arc(rand() * W, rand() * W, 1 + rand() * 3, 0, TAU); g.fill();
    }
  }, renderer);
}

function pickleGeometry(R, T, seed) {
  const noise = createNoise(seed);
  const nr = 18, na = 80;
  const pos = [], uv = [], idx = [];
  const outline = (a) => R * (1 + 0.025 * noise(Math.cos(a) * 2, Math.sin(a) * 2, 0) + 0.012 * Math.sin(a * 17));
  const crinkle = (x, z, k) => 0.034 * Math.sin(x * 17 + z * 2) * (1 - smooth(0.9, 1.0, k));
  const layer = (top) => {
    const start = pos.length / 3;
    for (let j = 0; j <= nr; j++) {
      const k = j / nr;
      for (let i = 0; i < na; i++) {
        const a = (i / na) * TAU;
        const r = outline(a) * k;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const bevel = smooth(0.88, 1.0, k) * T * 0.22;
        const y = (top ? T / 2 - bevel : -T / 2 + bevel) + crinkle(x, z, k);
        pos.push(x, y, z);
        uv.push(x / (2 * R) + 0.5, z / (2 * R) + 0.5);
      }
    }
    for (let j = 0; j < nr; j++) {
      for (let i = 0; i < na; i++) {
        const a = start + j * na + i, b = start + j * na + ((i + 1) % na);
        const c = a + na, d = b + na;
        if (top) idx.push(a, b, c, b, d, c);
        else idx.push(a, c, b, b, c, d);
      }
    }
    return start + nr * na;
  };
  const t0 = layer(true), b0 = layer(false);
  const s = pos.length / 3;
  for (let i = 0; i < na; i++) {
    const a = (i / na) * TAU;
    for (const [ring, off] of [[t0, 0], [null, 1], [b0, 2]]) {
      if (ring === null) {
        const r = outline(a) * 1.035;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      } else {
        pos.push(pos[(ring + i) * 3], pos[(ring + i) * 3 + 1], pos[(ring + i) * 3 + 2]);
      }
      uv.push(Math.cos(a) * 0.49 + 0.5, Math.sin(a) * 0.49 + 0.5);
    }
  }
  for (let i = 0; i < na; i++) {
    const a = s + i * 3, b = s + ((i + 1) % na) * 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createPickles(renderer, detail) {
  const group = new THREE.Group();
  const materials = [];
  const parts = [];
  const places = [
    { p: [0.8, 0.0, 1.44], r: [0.14, 0.4, -0.05] },
    { p: [-0.95, 0.02, 1.36], r: [0.1, 2.0, 0.1] },
    { p: [-1.6, -0.02, -0.35], r: [-0.05, 4.1, 0.14] },
    { p: [1.55, 0.02, -0.5], r: [-0.06, 1.1, -0.15] },
  ];
  places.forEach((pl, k) => {
    const tex = pickleTexture(renderer, 200 + k);
    const mat = foodMaterial(
      { map: tex, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.12, emissive: C('#1d2400'), emissiveMap: tex, emissiveIntensity: 0.3 },
      detail,
      { scale: 1.6, albedoFine: 0.2, albedoMid: 0.12, albedoLarge: 0.05, bump: 0.5, bumpMid: 0.25 },
    );
    materials.push(mat);
    const mesh = new THREE.Mesh(pickleGeometry(0.56, 0.11, 60 + k), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.set(...pl.p);
    holder.rotation.set(...pl.r);
    group.add(holder);
    parts.push({ obj: holder, home: holder.position.clone(), rot: new THREE.Euler(...pl.r), mesh });
  });
  return { group, materials, parts };
}

// ---------------- CEBOLLA CARAMELIZADA ----------------
export function createOnion(detail) {
  const rand = mulberry32(31);
  const buckets = [[], [], [], []];
  const golden = C('#dc9230'), amber = C('#9f4c08'), caramel = C('#4f1e02'), pale = C('#f0bd6a');
  const N = 46;
  for (let i = 0; i < N; i++) {
    const front = i < 18;
    const a = front ? Math.PI / 2 + (rand() - 0.5) * 2.5 : rand() * TAU;
    const rr = front ? 1.15 + rand() * 0.5 : Math.sqrt(rand()) * 1.5;
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    const rad = 0.2 + rand() * 0.26;
    const a0 = rand() * TAU, span = 2.6 + rand() * 2.6;
    const y0 = rand() * 0.16 + (1.6 - rr) * 0.03;
    const tiltX = (rand() - 0.5) * 0.55, tiltZ = (rand() - 0.5) * 0.45;
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const th = a0 + span * t;
      const x = Math.cos(th) * rad, z = Math.sin(th) * rad * (0.75 + 0.25 * Math.sin(i));
      pts.push(new THREE.Vector3(cx + x, y0 + x * tiltX + z * tiltZ + Math.sin(t * 7 + i) * 0.028, cz + z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const base = 0.072 + rand() * 0.04;
    const tone = rand();
    const g = taperedTube(curve, 56, 10, (t) => base * Math.pow(Math.sin(Math.PI * (t * 0.92 + 0.04)), 0.4), 0.3, (c, t) => {
      c.copy(golden).lerp(amber, smooth(0.2, 0.8, tone + Math.sin(t * 9 + i) * 0.25));
      c.lerp(caramel, smooth(0.62, 1.0, tone * 0.85 + Math.abs(t - 0.5) * 0.8));
      c.lerp(pale, smooth(0.55, 0.95, Math.sin(t * 13 + i * 3)) * 0.35 * (1 - tone));
    });
    buckets[i % 4].push(g);
  }
  const mat = foodMaterial(
    { vertexColors: true, roughness: 0.24, clearcoat: 0.85, clearcoatRoughness: 0.12, emissive: C('#220b00'), specularIntensity: 0.9, transparent: true, opacity: 0.94 },
    detail,
    { scale: 1.3, albedoFine: 0.3, albedoMid: 0.25, albedoLarge: 0.1, roughVar: 0.15, bump: 0.35, bumpMid: 0.4 },
  );
  mat.transparent = false;
  mat.opacity = 1;
  const group = new THREE.Group();
  const parts = buckets.map((list) => {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    group.add(holder);
    return { obj: holder };
  });
  return { group, materials: [mat], parts };
}

// ---------------- LECHUGA ----------------
function lettuceTexture(renderer, seed) {
  const rand = mulberry32(seed);
  const noise = createNoise(seed);
  return canvasTexture(1024, 512, (g, W, H) => {
    // v=0 centro (abajo en textura) -> v=1 borde
    const grad = g.createLinearGradient(0, H, 0, 0);
    grad.addColorStop(0, '#dfe99c');
    grad.addColorStop(0.35, '#aacb4c');
    grad.addColorStop(0.72, '#77a928');
    grad.addColorStop(1, '#4f8414');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      const x = rand() * W, y = rand() * H;
      const n = noise(x * 0.012, y * 0.012, 0);
      g.fillStyle = n > 0 ? 'rgba(40,90,0,0.12)' : 'rgba(220,250,140,0.12)';
      g.beginPath(); g.ellipse(x, y, 4 + rand() * 14, 3 + rand() * 9, rand() * 3, 0, TAU); g.fill();
    }
    const vein = (x, y, len, width, angle, depth) => {
      let px = x, py = y, a = angle;
      const steps = 12;
      for (let s = 0; s < steps; s++) {
        const nx = px + Math.sin(a) * (len / steps), ny = py - Math.cos(a) * (len / steps);
        g.strokeStyle = `rgba(232,245,180,${0.55 - depth * 0.15})`;
        g.lineWidth = Math.max(0.7, width * (1 - s / steps * 0.8));
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        px = nx; py = ny;
        a += (rand() - 0.5) * 0.3;
        if (depth < 2 && s > 2 && rand() > 0.55) vein(px, py, len * (0.35 + rand() * 0.2), width * 0.45, a + (rand() > 0.5 ? 0.8 : -0.8), depth + 1);
      }
    };
    for (let k = 0; k < 11; k++) vein((k + 0.5) * (W / 11) + rand() * 30 - 15, H, H * (0.7 + rand() * 0.25), 11, (rand() - 0.5) * 0.3, 0);
  }, renderer);
}

function lettuceGeometry(RL, seed) {
  const noise = createNoise(seed);
  const nr = 40, na = 320;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nr; j++) {
    const r = j / nr;
    for (let i = 0; i <= na; i++) {
      const th = (i / na) * TAU;
      const thw = th + 0.0001;
      const cx = Math.cos(thw), cz = Math.sin(thw);
      let R = RL * (1 + 0.07 * noise(cx * 2.4, cz * 2.4, 0) + 0.035 * Math.sin(th * 9 + 2 * noise(cx, cz, 4)));
      const edge = smooth(0.5, 1.0, r);
      const warp = noise(cx * 3, cz * 3, 1) * 2.6;
      const ruffle = edge * edge * (0.17 * Math.sin(th * 13 + warp) + 0.045 * Math.sin(th * 27 + warp * 2) + 0.08 * noise(cx * 7 * r, cz * 7 * r, 2));
      const rr = r * R * (1 + edge * 0.045 * Math.sin(th * 13 + warp + 1.6));
      let y = ruffle - 0.26 * smooth(0.74, 1.0, r) + noise(cx * r * 4, cz * r * 4, 7) * 0.05 * r + 0.02;
      pos.push(cx * rr, y, cz * rr);
      uv.push(i / na, r);
    }
  }
  const cols = na + 1;
  for (let j = 0; j < nr; j++) {
    for (let i = 0; i < na; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // costura
  const N = g.attributes.normal;
  for (let j = 0; j <= nr; j++) {
    const a = j * cols, b = j * cols + na;
    const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

export function createLettuce(renderer, detail) {
  const group = new THREE.Group();
  const materials = [];
  const parts = [];
  [[2.14, 5, 0, 0.0, 1], [1.92, 9, 1.3, 0.07, 1]].forEach(([R, seed, rot, y]) => {
    const mat = foodMaterial(
      {
        map: lettuceTexture(renderer, seed + 40), side: THREE.DoubleSide, roughness: 0.58, clearcoat: 0.18, clearcoatRoughness: 0.4,
        emissive: C('#0d1600'), sheen: 0.3, sheenColor: C('#efffc0'), sheenRoughness: 0.45, specularIntensity: 0.6,
      },
      detail,
      { scale: 0.9, albedoFine: 0.18, albedoMid: 0.16, albedoLarge: 0.1, roughVar: 0.2, bump: 0.45, bumpMid: 0.5, ao: { y0: -0.25, y1: 0.18, floor: 0.6 } },
    );
    materials.push(mat);
    const mesh = new THREE.Mesh(lettuceGeometry(R, seed), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.position.y = y;
    holder.rotation.y = rot;
    group.add(holder);
    parts.push({ obj: holder, rot, y });
  });
  return { group, materials, parts };
}
