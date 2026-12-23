// Estudio de utilería: renderiza en alta calidad los elementos 3D del anuncio (PNG con transparencia).
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x000000, 0);

let envMap = null;
async function getEnv() {
  if (envMap) return envMap;
  const hdr = await new HDRLoader().loadAsync('http://studio/ph/christmas_photo_studio_01.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  envMap = pm.fromEquirectangular(hdr).texture;
  return envMap;
}
const tex = (url, srgb = true) => new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; res(t);
}, undefined, rej));

function rand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// ruido de valor 2D con octavas
function makeNoise(seed) {
  const r = rand(seed), N = 256, P = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) P[i] = r();
  const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  return (x, y, oct = 4) => { let s = 0, a = 0.5, f = 1, w = 0; for (let o = 0; o < oct; o++) { s += a * n(x * f, y * f); w += a; a *= 0.5; f *= 2.03; } return s / w; };
}

// ───────── pelaje por capas ─────────
function furMaterial({ layer, len, density, colA, colB, key = new THREE.Vector3(-0.45, 0.65, 0.6), keyCol = '#fff2d8', rim = '#9cff6a', amb = 0.34, gravity = [0, -0.35, 0], thickness = 0.62 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLayer: { value: layer }, uLen: { value: len }, uDensity: { value: density }, uThick: { value: thickness },
      uColA: { value: new THREE.Color(colA) }, uColB: { value: new THREE.Color(colB) },
      uKey: { value: key.clone().normalize() }, uKeyCol: { value: new THREE.Color(keyCol) },
      uRim: { value: new THREE.Color(rim) }, uAmb: { value: amb }, uGravity: { value: new THREE.Vector3(...gravity) },
    },
    vertexShader: /* glsl */ `
      uniform float uLayer, uLen; uniform vec3 uGravity;
      varying vec3 vBase, vObjN, vN, vView;
      void main(){
        vBase = position; vObjN = normal;
        vec3 p = position + normal * uLen * uLayer + uGravity * uLayer * uLayer * uLen;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLayer, uDensity, uAmb, uThick; uniform vec3 uColA, uColB, uKey, uKeyCol, uRim;
      varying vec3 vBase, vObjN, vN, vView;
      vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      void main(){
        vec3 p = vBase * uDensity;
        float best = 9.0; vec3 br = vec3(0.0);
        vec3 n = normalize(vObjN);
        vec3 c0 = floor(p);
        for (int k = 0; k < 2; k++) for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
          vec3 cell = c0 + vec3(i, j, k) - vec3(step(fract(p), vec3(0.5)));
          vec3 r = h33(cell + 17.1);
          vec3 d = p - (cell + 0.2 + r * 0.6);
          d -= n * dot(d, n);
          float l = length(d);
          if (l < best) { best = l; br = h33(cell + 3.7); }
        }
        float len = 0.55 + 0.45 * br.x;
        if (uLayer > 0.001 && (uLayer > len || best > uThick * (1.0 - uLayer / len) + 0.04)) discard;
        vec3 col = mix(uColA, uColB, smoothstep(0.0, 1.0, uLayer)) * (0.82 + 0.36 * br.y);
        vec3 N = normalize(vN);
        float dif = max(dot(N, uKey) * 0.65 + 0.35, 0.0);
        float ao = mix(0.45, 1.0, uLayer);
        float rim = pow(1.0 - abs(dot(N, normalize(vView))), 2.5);
        vec3 lit = col * (uAmb + uKeyCol * dif * 0.95) * ao + uRim * rim * 0.6 * (0.3 + 0.7 * uLayer);
        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
function addFur(group, geo, opts, layers = 36) {
  for (let i = 0; i <= layers; i++) {
    const m = new THREE.Mesh(geo, furMaterial({ ...opts, layer: i / layers }));
    m.renderOrder = i;
    group.add(m);
  }
}

// ───────── luz de estudio ─────────
function studioLights(scene, { key = '#fff0d6', keyI = 2.4, rim = '#8cff6a', rimI = 2.0, fill = '#ffd9b0', fillI = 0.45, shadow = true } = {}) {
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(-4, 6, 5);
  if (shadow) { k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const c = k.shadow.camera; c.left = c.bottom = -6; c.right = c.top = 6; k.shadow.radius = 4; k.shadow.bias = -0.0005; }
  const r = new THREE.DirectionalLight(rim, rimI); r.position.set(6, 2, -3);
  const f = new THREE.DirectionalLight(fill, fillI); f.position.set(2, -1, 4);
  scene.add(k, r, f, new THREE.AmbientLight('#ffffff', 0.15));
  return { k, r, f };
}
function frameCamera(w, h, { fov = 20, pos = [0, 0, 10], look = [0, 0, 0] } = {}) {
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 100);
  cam.position.set(...pos); cam.lookAt(new THREE.Vector3(...look));
  return cam;
}
function shoot(scene, camera, w, h) {
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return canvas.toDataURL('image/png');
}
async function baseScene(envI = 0.55) {
  const scene = new THREE.Scene();
  scene.environment = await getEnv();
  scene.environmentIntensity = envI;
  return scene;
}
function noiseTexture(size, seed, scale, contrast = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const img = g.createImageData(size, size); const n = makeNoise(seed);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = Math.max(0, Math.min(255, 128 + (n(x * scale, y * scale, 4) - 0.5) * 255 * contrast));
    const o = (y * size + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ───────── GORRO DE SANTA ─────────
async function hat() {
  const scene = await baseScene(0.45);
  studioLights(scene, { rim: '#ffb0a0', rimI: 1.6 });
  const g = new THREE.Group();
  const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.05, 1.25, 0), new THREE.Vector3(0.75, 1.9, -0.1), new THREE.Vector3(1.45, 0.72, 0.35));
  const NU = 220, NV = 180, noise = makeNoise(5);
  const frames = curve.computeFrenetFrames(NU, false);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, P = curve.getPointAt(u), N = frames.normals[i], B = frames.binormals[i];
    const base = THREE.MathUtils.lerp(0.98, 0.1, Math.pow(u, 0.72));
    for (let j = 0; j <= NV; j++) {
      const a = (j / NV) * Math.PI * 2;
      const fold = Math.sin(u * 34 + Math.cos(a * 2) * 2 + noise(Math.cos(a) * 3, u * 4) * 6) * 0.045 * Math.exp(-Math.pow((u - 0.6) / 0.16, 2));
      const wr = (noise(Math.cos(a) * 2 + 4, Math.sin(a) * 2 + u * 5, 3) - 0.5) * 0.13;
      const r = base * (1 + fold * 1.6 + wr);
      const d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      pos.push(P.x + d.x * r, P.y + d.y * r, P.z + d.z * r);
      uv.push(j / NV * 4, u * 4);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j, b = a + NV + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const bump = noiseTexture(512, 11, 0.35, 1.6);
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#a8060f', roughness: 0.82, sheen: 1, sheenColor: new THREE.Color('#ff3b30'), sheenRoughness: 0.35, bumpMap: bump, bumpScale: 1.2, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(geo, velvet); cone.castShadow = cone.receiveShadow = true; g.add(cone);
  const trimGeo = new THREE.TorusGeometry(0.95, 0.23, 64, 260);
  trimGeo.rotateX(Math.PI / 2); trimGeo.scale(1, 1.25, 1); trimGeo.translate(0, 0.02, 0);
  addFur(g, trimGeo, { len: 0.13, density: 46, colA: '#cfc6bb', colB: '#ffffff', rim: '#ffd2c2', amb: 0.45, thickness: 0.72 }, 34);
  const pom = new THREE.SphereGeometry(0.26, 96, 64); pom.translate(1.47, 0.66, 0.37);
  addFur(g, pom, { len: 0.17, density: 40, colA: '#d8cfc4', colB: '#ffffff', rim: '#ffd2c2', amb: 0.45, thickness: 0.7 }, 30);
  g.rotation.set(0.12, -0.25, 0);
  scene.add(g);
  const cam = frameCamera(1, 1, { fov: 20, pos: [0.25, 1.9, 11.5], look: [0.25, 0.66, 0] });
  return { out: [{ name: 'hat', url: shoot(scene, cam, 1600, 1400) }] };
}

// ───────── ESFERAS ─────────
function capMesh(scene) {
  const gold = new THREE.MeshStandardMaterial({ color: '#e7b65a', metalness: 1, roughness: 0.28 });
  const prof = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; prof.push(new THREE.Vector2(0.27 - 0.02 * t + (i % 2 ? 0.014 : 0), 0.9 + t * 0.26)); }
  prof.push(new THREE.Vector2(0.05, 1.18), new THREE.Vector2(0, 1.18));
  const cap = new THREE.Mesh(new THREE.LatheGeometry(prof, 80), gold);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 16, 60), gold);
  ring.position.y = 1.29;
  scene.add(cap, ring);
}
async function baubles() {
  const out = [];
  for (const [name, color, rough] of [['ball_red', '#c0101c', 0.07], ['ball_green', '#0d8a3c', 0.08], ['ball_gold', '#e8b04a', 0.14]]) {
    const scene = await baseScene(1.35);
    scene.environmentRotation.y = name === 'ball_red' ? 0.6 : name === 'ball_green' ? 2.2 : 4.1;
    studioLights(scene, { keyI: 1.8, rim: '#fff0c0', rimI: 1.2, shadow: false });
    const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.92, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.05 });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), m));
    capMesh(scene);
    const cam = frameCamera(1, 1, { fov: 18, pos: [0, 0.6, 9.2], look: [0, 0.16, 0] });
    out.push({ name, url: shoot(scene, cam, 900, 1000) });
  }
  return { out };
}

// ───────── BASTÓN DE CARAMELO ─────────
async function candy() {
  const scene = await baseScene(0.8);
  studioLights(scene, { rim: '#fff0e0', rimI: 1.4 });
  const pts = [new THREE.Vector3(0, -2.2, 0), new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0, 0.75, 0)];
  for (let i = 1; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; pts.push(new THREE.Vector3(0.55 + Math.cos(a) * 0.55, 0.75 + Math.sin(a) * 0.55, 0)); }
  pts.push(new THREE.Vector3(1.1, 0.35, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, 400, 0.17, 64, false);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#f8f4ee'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const s = ((x / 256) + (y / 256)) % 1;
    if (s < 0.38) { g.fillStyle = '#c40f1d'; g.fillRect(x, y, 1, 1); } else if (s > 0.55 && s < 0.64) { g.fillStyle = '#c40f1d'; g.fillRect(x, y, 1, 1); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 1); t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
  const tube = new THREE.Mesh(geo, m); scene.add(tube);
  for (const p of [pts[0], pts[pts.length - 1]]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 48, 32), m); cap.position.copy(p); scene.add(cap); }
  const cam = frameCamera(1, 1, { fov: 20, pos: [0.55, 0.2, 13.5], look: [0.55, -0.45, 0] });
  return { out: [{ name: 'candy', url: shoot(scene, cam, 700, 1600) }] };
}

// ───────── LOGO ─────────
function shapesFrom(list, scale = 1) {
  return list.map(({ outer, holes }) => {
    const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x * scale, y * scale)));
    s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x * scale, y * scale))));
    return s;
  });
}
function extrude(shapes, depth, bevel, segments = 5) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.6, bevelSegments: segments, curveSegments: 8 });
  return g;
}
function smoothGeo(g) {
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}
async function logo() {
  const data = await (await fetch('http://studio/gb2/studio/glyphs.json')).json();
  const scene = await baseScene(0.6);
  studioLights(scene, { keyI: 2.3, rim: '#a8ff6a', rimI: 2.2 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#f2bb4e', metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const snowMat = new THREE.MeshPhysicalMaterial({ color: '#f4f9ff', roughness: 0.62, sheen: 1, sheenColor: new THREE.Color('#bcd8ff'), sheenRoughness: 0.4, emissive: '#1d2430' });
  const groups = [];
  const rr = rand(8);
  for (const L of data.grinch.letters) {
    const g = new THREE.Group();
    const back = new THREE.Mesh(extrude(shapesFrom(L.back), 0.12, 0.028), gold); back.position.z = -0.26; back.castShadow = true; g.add(back);
    const geo = smoothGeo(extrude(shapesFrom(L.shape), 0.2, 0.05, 6));
    geo.translate(0, 0, -0.1);
    addFur(g, geo, { len: 0.052, density: 62, colA: '#24600c', colB: '#b8f53d', keyCol: '#fff5d0', rim: '#d6ff7a', amb: 0.3, thickness: 0.66, gravity: [0, -0.5, 0.1] }, 34);
    const snow = new THREE.Mesh(extrude(shapesFrom(L.snow), 0.07, 0.035, 6), snowMat); snow.position.z = 0.13; snow.castShadow = true; snow.receiveShadow = true; g.add(snow);
    // cristales brillantes sobre la nieve
    const sparkGeo = new THREE.OctahedronGeometry(0.006);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    snow.geometry.computeBoundingBox();
    const sp = snow.geometry.attributes.position;
    for (let i = 0; i < 90; i++) {
      const k = Math.floor(rr() * sp.count);
      if (sp.getZ(k) < 0.09) continue;
      const s = new THREE.Mesh(sparkGeo, sparkMat); s.position.set(sp.getX(k), sp.getY(k), sp.getZ(k) + 0.135); g.add(s);
    }
    scene.add(g); groups.push(g);
  }
  const cam = frameCamera(1, 1, { fov: 14, pos: [0, 1.75, 8.6], look: [0, 0.52, 0] });
  const out = [];
  groups.forEach((g, i) => {
    groups.forEach((o, j) => { o.visible = i === j; });
    out.push({ name: `logo_${i}`, url: shoot(scene, cam, 2400, 900), full: true });
  });
  return { out };
}
async function ribbon() {
  const data = await (await fetch('http://studio/gb2/studio/glyphs.json')).json();
  const scene = await baseScene(0.55);
  studioLights(scene, { rim: '#ffb080', rimI: 1.5 });
  const HW = 2.55;
  const bend = (x) => ({ y: 0.14 * (1 - (x / HW) ** 2), z: 0.32 * (1 - (x / HW) ** 2) });
  const mk = (w, h, segX) => {
    const g = new THREE.PlaneGeometry(w, h, segX, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); const b = bend(x); p.setY(i, p.getY(i) + b.y); p.setZ(i, b.z); }
    g.computeVertexNormals(); return g;
  };
  const satin = new THREE.MeshPhysicalMaterial({ color: '#0f5a1f', roughness: 0.4, sheen: 1, sheenColor: new THREE.Color('#7dff6a'), sheenRoughness: 0.3, clearcoat: 0.5, side: THREE.DoubleSide });
  const dark = satin.clone(); dark.color.set('#083312');
  const gold = new THREE.MeshPhysicalMaterial({ color: '#f2bb4e', metalness: 1, roughness: 0.2 });
  const main = new THREE.Mesh(mk(HW * 2, 0.92, 120), satin); main.receiveShadow = true; scene.add(main);
  for (const side of [-1, 1]) {
    const s = new THREE.Shape([[0, 0.42], [0.95, 0.42], [0.62, 0], [0.95, -0.42], [0, -0.42]].map(([x, y]) => new THREE.Vector2(x * side, y)));
    const tail = new THREE.Mesh(new THREE.ShapeGeometry(s), satin); tail.position.set(side * (HW - 0.22), -0.3, -0.25); scene.add(tail);
    const fold = new THREE.Shape([[0, -0.46], [0.24 * side, -0.46], [0.0, -0.74]].map(([x, y]) => new THREE.Vector2(x, y)));
    const f = new THREE.Mesh(new THREE.ShapeGeometry(fold), dark); f.position.set(side * (HW - 0.23), 0.02, -0.12); scene.add(f);
  }
  for (const yy of [0.37, -0.37]) {
    const pts = []; for (let i = 0; i <= 60; i++) { const x = -HW + (i / 60) * HW * 2; const b = bend(x); pts.push(new THREE.Vector3(x, yy + b.y, b.z + 0.01)); }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.016, 8), gold));
  }
  const cream = new THREE.MeshPhysicalMaterial({ color: '#fff3da', roughness: 0.35, clearcoat: 1 });
  const edge = new THREE.MeshPhysicalMaterial({ color: '#d99b35', metalness: 1, roughness: 0.3 });
  const sc = 0.54;
  const totalW = data.burger.width * sc;
  for (const L of data.burger.letters) {
    const cx = L.cx * sc;
    const geo = new THREE.ExtrudeGeometry(shapesFrom(L.shape, sc), { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 3 });
    geo.translate(-cx, -0.5 * sc, 0);
    const m = new THREE.Mesh(geo, [cream, edge]); m.castShadow = true;
    const b = bend(cx); m.position.set(cx, b.y, b.z + 0.02);
    const b2 = bend(cx + 0.01);
    m.rotation.z = Math.atan2(b2.y - b.y, 0.01); m.rotation.y = -Math.atan2(b2.z - b.z, 0.01);
    scene.add(m);
  }
  void totalW;
  const cam = frameCamera(1, 1, { fov: 14, pos: [0, 0.5, 26], look: [0, -0.05, 0] });
  return { out: [{ name: 'ribbon', url: shoot(scene, cam, 2000, 600) }] };
}

// ───────── RAMAS DE ABETO CON ACEBO ─────────
const TWIGS = [[205, 46, 444, 324], [552, 102, 603, 233], [671, 46, 961, 381], [501, 267, 643, 410], [316, 412, 654, 794], [651, 464, 976, 854]];
function twigGeo(rect, h) {
  const [x0, y0, x1, y1] = rect;
  const w = h * (x1 - x0) / (y1 - y0);
  const g = new THREE.PlaneGeometry(w, h, 1, 6);
  g.translate(0, h / 2, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 1024, 1 - (y1 - uv.getY(i) * (y1 - y0)) / 1024);
    const t = p.getY(i) / h; p.setZ(i, t * t * 0.35 * h * 0.3);
  }
  g.computeVertexNormals();
  return g;
}
function hollyShape() {
  const s = new THREE.Shape();
  const spikes = 5;
  s.moveTo(0, 0);
  for (let i = 1; i <= spikes; i++) { const t = i / spikes, w = Math.sin(Math.PI * t) * 0.5 + 0.04; s.quadraticCurveTo(w * 0.55, t - 0.1, w, t - 0.04); s.quadraticCurveTo(w * 0.62, t, w * 0.7, t + 0.02); }
  for (let i = spikes; i >= 1; i--) { const t = i / spikes, w = Math.sin(Math.PI * t) * 0.5 + 0.04; s.quadraticCurveTo(-w * 0.62, t, -w, t - 0.04); s.quadraticCurveTo(-w * 0.55, t - 0.1, -(Math.sin(Math.PI * (t - 1 / spikes)) * 0.3), t - 1 / spikes); }
  return s;
}
async function holly(scene, at, scale, seed) {
  const r = rand(seed);
  const leafMat = new THREE.MeshPhysicalMaterial({ color: '#0f4d1c', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.18, side: THREE.DoubleSide });
  const vein = new THREE.MeshStandardMaterial({ color: '#8fbf5a', roughness: 0.6 });
  for (let k = 0; k < 3; k++) {
    const g = new THREE.ShapeGeometry(hollyShape(), 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.abs(x) * 0.45 - y * y * 0.18 + Math.sin(y * 13) * Math.abs(x) * 0.18); }
    g.computeVertexNormals();
    const leaf = new THREE.Mesh(g, leafMat);
    const grp = new THREE.Group(); grp.add(leaf);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.85, 8), vein); v.position.set(0, 0.42, -0.04); grp.add(v);
    grp.position.copy(at); grp.scale.setScalar(scale * (1.15 + r() * 0.35));
    grp.rotation.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, k * 2.1 + r() * 0.5);
    scene.add(grp);
  }
  const berry = new THREE.MeshPhysicalMaterial({ color: '#c3101a', roughness: 0.12, clearcoat: 1, emissive: '#230000' });
  for (const [dx, dy, dz] of [[0, 0, 0.18], [0.2, 0.08, 0.1], [-0.08, 0.19, 0.12], [0.12, -0.16, 0.14]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 48, 32), berry);
    b.position.set(at.x + dx * scale, at.y + dy * scale, at.z + dz * scale); b.scale.setScalar(scale);
    scene.add(b);
  }
}
async function pine() {
  const diff = await tex('http://studio/ph/fir/twigs_diff.png');
  const alpha = await tex('http://studio/ph/fir/twigs_alpha.png', false);
  const nor = await tex('http://studio/ph/fir/twigs_nor_gl.png', false);
  const out = [];
  const specs = [
    { name: 'pine_tl', seed: 3, curves: [[[-6.2, 5.2, 0], [-3, 3.8, 0.3], [1.2, 3.2, 0]], [[-6.2, 4.8, -0.4], [-4.6, 2, 0], [-3.9, -1.8, 0.2]], [[-6.2, 5.4, -0.8], [-3.5, 2.6, -0.6], [-1.4, 0.8, -0.4]]], holly: [[-4.2, 3.4, 1.1, 1.0]] },
    { name: 'pine_tr', seed: 9, curves: [[[6.2, 5.2, 0], [3.2, 3.6, 0.3], [0.2, 3.4, 0]], [[6.2, 4.6, -0.3], [4.8, 1.8, 0], [3.6, -1.2, 0.2]], [[6.2, 5.4, -0.8], [3.8, 2.4, -0.6], [2.4, 0.4, -0.4]]], holly: [[4.0, 3.2, 1.1, 1.05], [3.2, 3.6, 0.9, 0.55]] },
  ];
  for (const spec of specs) {
    const scene = await baseScene(0.35);
    const L = studioLights(scene, { keyI: 2.6, rim: '#ffd9a0', rimI: 1.4 });
    L.k.position.set(-3, 5, 6);
    const r = rand(spec.seed);
    const wood = new THREE.MeshStandardMaterial({ color: '#3a2815', roughness: 0.9 });
    for (const pts of spec.curves) {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.07, 8), wood); scene.add(tube);
      const n = 34;
      for (let i = 0; i < n; i++) {
        const u = 0.02 + (i / n) * 0.98;
        const P = curve.getPointAt(u), T = curve.getTangentAt(u);
        const rect = TWIGS[[0, 2, 4, 5, 0, 2, 3][Math.floor(r() * 7)]];
        const h = 1.7 + r() * 1.1 - u * 0.6;
        const mat = new THREE.MeshStandardMaterial({ map: diff, alphaMap: alpha, normalMap: nor, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.62, color: new THREE.Color().setHSL(0.26 + r() * 0.06, 0.35, 0.62 + r() * 0.3) });
        const m = new THREE.Mesh(twigGeo(rect, h), mat);
        const side = i % 2 ? 1 : -1;
        const ang = Math.atan2(T.y, T.x) - Math.PI / 2 + side * (0.45 + r() * 0.65) * (u > 0.92 ? 0.3 : 1);
        m.position.set(P.x + (r() - 0.5) * 0.2, P.y + (r() - 0.5) * 0.2, P.z + (r() - 0.5) * 0.9);
        m.rotation.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, ang);
        m.castShadow = true; m.receiveShadow = true;
        scene.add(m);
      }
      // luces cálidas entre las ramas
      for (let i = 0; i < 6; i++) {
        const P = curve.getPointAt(0.15 + r() * 0.8);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(3) }));
        bulb.position.set(P.x + (r() - 0.5) * 1.1, P.y + (r() - 0.5) * 1.1, 0.7 + r() * 0.4);
        scene.add(bulb);
      }
    }
    for (const [x, y, z, s] of spec.holly) await holly(scene, new THREE.Vector3(x, y, z), s, spec.seed + 1);
    const cam = frameCamera(1, 1, { fov: 24, pos: [0, 0, 25.9], look: [0, 0, 0] });
    out.push({ name: spec.name, url: shoot(scene, cam, 1400, 1200) });
  }
  return { out };
}

// ───────── FAROL ─────────
async function lantern() {
  const scene = await baseScene(0.9);
  studioLights(scene, { keyI: 1.4, rim: '#ffb060', rimI: 2.6, shadow: false });
  const gltf = await new GLTFLoader().loadAsync('http://studio/ph/Lantern_01/Lantern_01.gltf');
  const m = gltf.scene;
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  m.position.sub(c); const s = 4 / size.y; const root = new THREE.Group(); root.add(m); root.scale.setScalar(s); scene.add(root);
  m.traverse((o) => { if (o.isMesh && o.material.name && /glass/i.test(o.material.name)) { o.material.transparent = true; o.material.opacity = 0.35; o.material.depthWrite = false; } });
  const names = []; m.traverse((o) => { if (o.isMesh) names.push(`${o.name}:${o.material.name}`); });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb340').multiplyScalar(6) }));
  flame.scale.set(1, 2.2, 1); flame.position.set(0, -0.35, 0); scene.add(flame);
  const pl = new THREE.PointLight('#ff9b30', 14, 6, 1.6); pl.position.set(0, -0.3, 0); scene.add(pl);
  const cam = frameCamera(1, 1, { fov: 16, pos: [0, -0.2, 16.5], look: [0, 0, 0] });
  return { out: [{ name: 'lantern', url: shoot(scene, cam, 700, 1100) }], names };
}

// ───────── GOTAS ─────────
async function drops() {
  const out = [];
  for (const [name, color, rough, emissive] of [['drop_green', '#6aa516', 0.1, '#102000'], ['drop_cheese', '#f39a12', 0.22, '#3a1500']]) {
    const scene = await baseScene(1.1);
    studioLights(scene, { rim: '#d8ff9a', rimI: 2.4, shadow: false });
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, a = t * Math.PI;
      const rr = Math.sin(a) * (1 - t * 0.62), y = -Math.cos(a) * 0.55 + t * t * 1.25;
      pts.push(new THREE.Vector2(Math.max(0, rr) * 0.62, y));
    }
    const geo = new THREE.LatheGeometry(pts, 80);
    geo.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.03, emissive });
    scene.add(new THREE.Mesh(geo, m));
    const cam = frameCamera(1, 1, { fov: 16, pos: [0, 0.5, 9], look: [0, 0.35, 0] });
    out.push({ name, url: shoot(scene, cam, 300, 500) });
  }
  return { out };
}

// ───────── MESA CON NIEVE ─────────
async function table() {
  const [diff, nor, rough] = await Promise.all([tex('http://studio/ph/wood/Diffuse.jpg'), tex('http://studio/ph/wood/nor_gl.jpg', false), tex('http://studio/ph/wood/Rough.jpg', false)]);
  for (const t of [diff, nor, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.25, 1.0); t.rotation = 0; }
  const out = [];
  const noise = makeNoise(21), sparkleR = rand(31);
  for (const [name, sky, key] of [['table_green', '#2e6b30', '#ffe3b8'], ['table_red', '#8a1a18', '#ffe0c0']]) {
    const scene = await baseScene(0.25);
    const hemi = new THREE.HemisphereLight(sky, '#120804', 0.9); scene.add(hemi);
    const k = new THREE.DirectionalLight(key, 2.1); k.position.set(-6, 7, -4); k.target.position.set(0, 0, -10); scene.add(k, k.target);
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const sc = k.shadow.camera; sc.left = sc.bottom = -8; sc.right = sc.top = 8; sc.far = 40; k.shadow.radius = 3;
    const warm = new THREE.PointLight('#ffb45a', 30, 14, 1.4); warm.position.set(1.5, 2.2, -12.6); scene.add(warm);
    const front = new THREE.DirectionalLight('#fff0dd', 0.55); front.position.set(2, 3, 4); scene.add(front);
    const rim = new THREE.PointLight(name === 'table_green' ? '#7dff5a' : '#ff5a3a', 18, 10, 1.3); rim.position.set(5, 1.2, -10); scene.add(rim);
    const Z0 = -13.1, Z1 = -4.4, WX = 7.5;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, Z1 - Z0), new THREE.MeshPhysicalMaterial({ map: diff, normalMap: nor, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: rough, roughness: 0.75, color: '#9a7a62', clearcoat: 0.25, clearcoatRoughness: 0.35 }));
    top.rotation.x = -Math.PI / 2; top.position.set(0, 0, (Z0 + Z1) / 2); top.receiveShadow = true; scene.add(top);
    // canto de la mesa
    const edge = new THREE.Mesh(new THREE.BoxGeometry(WX * 2, 0.18, 0.1), new THREE.MeshStandardMaterial({ color: '#3b2314', roughness: 0.6 }));
    edge.position.set(0, -0.09, Z0); scene.add(edge);
    // capa de nieve: relieve por ruido, despejada alrededor de la hamburguesa
    const NX = 520, NZ = 340;
    const g = new THREE.PlaneGeometry(WX * 2, Z1 - Z0, NX, NZ);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, (Z0 + Z1) / 2);
    const p = g.attributes.position, cov = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const back = THREE.MathUtils.smoothstep(-z, 11.4, 13.0), side = THREE.MathUtils.smoothstep(Math.abs(x), 0.9, 2.2), nearFront = THREE.MathUtils.smoothstep(z, -8.0, -6.2);
      const rr2 = (x / 1.7) ** 2 + ((z + 10) / 0.95) ** 2;
      const clear = Math.exp(-(rr2 * rr2));
      const n = noise(x * 1.15 + 40, z * 1.7 + 11, 5);
      let c = n + back * 0.22 + side * 0.13 + nearFront * 0.06 - 0.6 - clear * 0.4;
      c = THREE.MathUtils.clamp(c * 6, 0, 1);
      cov[i] = c;
      const pile = back * side * 0.35 + THREE.MathUtils.smoothstep(Math.abs(x), 1.9, 2.8) * 0.2;
      p.setY(i, c <= 0 ? -0.02 : c * (0.018 + 0.09 * noise(x * 3.1, z * 3.1, 4) + pile * noise(x * 1.3, z * 1.3, 3)));
    }
    const colors = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const c = cov[i]; const grain = 0.92 + 0.08 * noise(p.getX(i) * 22, p.getZ(i) * 22, 2); colors.set([0.86 * grain, 0.9 * grain, 0.96 * grain, Math.min(1, c * 1.6)], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    g.computeVertexNormals();
    const snowMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#dfe9ff'), emissive: '#0c1016' });
    const snow = new THREE.Mesh(g, snowMat); snow.receiveShadow = true; snow.castShadow = true; scene.add(snow);
    // cristales y migas de nieve
    const flakeGeo = new THREE.IcosahedronGeometry(1, 0);
    const flake = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.4, emissive: '#3a4250' });
    for (let i = 0; i < 1600; i++) {
      const x = (sparkleR() - 0.5) * WX * 1.2, z = Z0 + sparkleR() * (Z1 - Z0);
      if (Math.exp(-((x / 1.5) ** 2 + ((z + 10) / 0.8) ** 2)) > 0.2) continue;
      const m = new THREE.Mesh(flakeGeo, flake); const s = 0.006 + sparkleR() * sparkleR() * 0.03; m.scale.set(s, s * 0.6, s); m.position.set(x, s * 0.5, z); m.castShadow = s > 0.02; scene.add(m);
    }
    const cam = new THREE.PerspectiveCamera(34.2, 1242 / 2208, 0.5, 60);
    cam.position.set(0, 2.464, 0); cam.rotation.set(THREE.MathUtils.degToRad(-8), 0, 0);
    out.push({ name, url: shoot(scene, cam, 1242, 2208), full: true });
  }
  return { out };
}

const JOBS = { hat, baubles, candy, logo, ribbon, pine, lantern, drops, table };
window.render = async (job) => JOBS[job]();
window.studioReady = true;
