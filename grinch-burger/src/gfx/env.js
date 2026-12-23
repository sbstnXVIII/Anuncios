// Iluminación de estudio: entorno HDR procedural (cajas de luz) + luces de la escena.
import * as THREE from 'three';

function softbox(scene, color, intensity, w, h, pos) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  const geo = new THREE.PlaneGeometry(w, h, 8, 8);
  const colors = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w, v = p.getY(i) / h;
    const f = Math.max(0, 1 - Math.pow(Math.hypot(u, v) * 1.55, 3));
    colors.push(c.r * f, c.g * f, c.b * f);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  mesh.position.set(...pos);
  mesh.lookAt(0, 0, 0);
  scene.add(mesh);
}

export function createEnvironment(renderer) {
  const env = new THREE.Scene();
  const room = new THREE.SphereGeometry(20, 48, 32);
  const colors = [];
  const p = room.attributes.position;
  const top = new THREE.Color('#2a3326'), mid = new THREE.Color('#10180d'), bot = new THREE.Color('#2a1c10');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 20;
    c.copy(mid).lerp(y > 0 ? top : bot, Math.abs(y));
    colors.push(c.r, c.g, c.b);
  }
  room.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(room, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  softbox(env, '#fff4e6', 4.2, 10, 8, [2, 12, 5]);
  softbox(env, '#fff8f0', 2.6, 6, 10, [-10, 3, 7]);
  softbox(env, '#ffe2b8', 2.0, 2.5, 12, [11, 2, 5]);
  softbox(env, '#cbff7a', 2.3, 5, 9, [-9, 4, -9]);
  softbox(env, '#ff5a2a', 2.6, 5, 9, [10, 3, -8]);
  softbox(env, '#ffffff', 1.4, 12, 3, [0, 5, -12]);
  softbox(env, '#ffcf9a', 0.55, 14, 6, [0, -9, 6]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.015);
  pmrem.dispose();
  return rt.texture;
}

export function createLights(scene) {
  const key = new THREE.DirectionalLight('#fff0da', 2.4);
  key.position.set(5.5, 10, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -7; sc.right = 7; sc.top = 9; sc.bottom = -7; sc.near = 2; sc.far = 32;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 3.5;
  key.target.position.set(0, 1.6, 0);

  const rimL = new THREE.DirectionalLight('#bfff66', 1.9);
  rimL.position.set(-8, 4.5, -6);
  const rimR = new THREE.DirectionalLight('#ff8a45', 2.2);
  rimR.position.set(8.5, 3, -5.5);
  const hemi = new THREE.HemisphereLight('#fff4e2', '#1d2e0c', 0.45);
  const sweep = new THREE.PointLight('#8dff3a', 0, 14, 1.6);
  sweep.position.set(-6, 3, 3);
  const fillFront = new THREE.DirectionalLight('#ffe9cf', 0.45);
  fillFront.position.set(-4, 1.5, 8);

  scene.add(key, key.target, rimL, rimR, hemi, sweep, fillFront);
  return { key, rimL, rimR, hemi, sweep, fillFront };
}
