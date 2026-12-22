// Partículas deterministas: todo se calcula a partir de t (sin simulación acumulada).
import * as THREE from 'three';
import { mulberry32, clamp, TAU, smooth } from '../core/util.js';

const C = (h) => new THREE.Color(h);

/** polvo luminoso / bokeh y nieve (shader) */
export function createField({ count, seed, box, size, color1, color2, rise = 0.15, sway = 0.3, additive = true, hard = 0.0 }) {
  const rand = mulberry32(seed);
  const pos = new Float32Array(count * 3), prm = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = box[0] + rand() * (box[1] - box[0]);
    pos[i * 3 + 1] = box[2] + rand() * (box[3] - box[2]);
    pos[i * 3 + 2] = box[4] + rand() * (box[5] - box[4]);
    prm[i * 4] = rand(); prm[i * 4 + 1] = rand(); prm[i * 4 + 2] = Math.pow(rand(), 3); prm[i * 4 + 3] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('prm', new THREE.BufferAttribute(prm, 4));
  const uniforms = {
    uTime: { value: 0 }, uOpacity: { value: 0 }, uSize: { value: size }, uH: { value: new THREE.Vector2(box[2], box[3]) },
    uRise: { value: rise }, uSway: { value: sway }, uPx: { value: 1 }, uC1: { value: C(color1) }, uC2: { value: C(color2) }, uHard: { value: hard },
  };
  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute vec4 prm; uniform float uTime, uSize, uRise, uSway, uPx; uniform vec2 uH;
      varying float vTw; varying float vMix;
      void main(){
        vec3 p = position;
        float span = uH.y - uH.x;
        p.y = uH.x + mod(p.y - uH.x + uTime*uRise*(0.4 + prm.y*1.2), span);
        p.x += sin(uTime*(0.3+prm.x) + prm.w*6.28)*uSway;
        p.z += cos(uTime*(0.25+prm.y) + prm.x*6.28)*uSway*0.6;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.35 + prm.z*2.2) * uPx * (20.0 / -mv.z);
        vTw = 0.55 + 0.45*sin(uTime*(1.5 + prm.x*4.0) + prm.y*30.0);
        vMix = prm.w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uHard; uniform vec3 uC1, uC2; varying float vTw; varying float vMix;
      void main(){
        float d = length(gl_PointCoord - 0.5)*2.0;
        float a = mix(smoothstep(1.0, 0.0, d), smoothstep(1.0, 0.55, d), uHard);
        a *= uOpacity * vTw;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(uC1, uC2, step(0.5, vMix)), a);
      }`,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  return { mesh: points, uniforms };
}

/** ráfagas balísticas instanciadas (salsa, migas, confeti) */
export function createBursts(geometry, material, events, seed) {
  const rand = mulberry32(seed);
  const items = [];
  for (const ev of events) {
    for (let i = 0; i < ev.count; i++) {
      const a = rand() * TAU;
      const el = ev.elMin + rand() * (ev.elMax - ev.elMin);
      const sp = ev.speed * (0.45 + rand() * 0.75);
      const r = ev.radius * (0.6 + rand() * 0.5);
      items.push({
        t0: ev.t + rand() * (ev.spread || 0.06),
        life: ev.life * (0.6 + rand() * 0.6),
        p: new THREE.Vector3(Math.cos(a) * r, ev.y + (rand() - 0.5) * (ev.dy || 0.2), Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp),
        g: ev.gravity,
        s: ev.size * (0.45 + rand() * 0.9),
        spin: new THREE.Vector3(rand() * 8 - 4, rand() * 8 - 4, rand() * 8 - 4),
        stretch: ev.stretch ?? 1,
        color: C(ev.colors[(rand() * ev.colors.length) | 0]),
        drag: ev.drag ?? 0,
      });
    }
  }
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  mesh.frustumCulled = false;
  items.forEach((it, i) => mesh.setColorAt(i, it.color));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), s = new THREE.Vector3(), vel = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    mesh,
    update(t) {
      let any = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const tau = t - it.t0;
        if (tau < 0 || tau > it.life) { mesh.setMatrixAt(i, zero); continue; }
        any = true;
        const k = it.drag ? (1 - Math.exp(-it.drag * tau)) / it.drag : tau;
        pos.copy(it.p).addScaledVector(it.v, k);
        pos.y -= 0.5 * it.g * tau * tau;
        const fade = smooth(0, 0.07, tau) * (1 - smooth(it.life * 0.6, it.life, tau));
        if (it.stretch > 1) {
          vel.copy(it.v).multiplyScalar(it.drag ? Math.exp(-it.drag * tau) : 1);
          vel.y -= it.g * tau;
          const sp = vel.length();
          q.setFromUnitVectors(up, vel.normalize());
          const st = 1 + clamp(sp * 0.12) * (it.stretch - 1);
          s.set((it.s * fade) / Math.sqrt(st), it.s * fade * st, (it.s * fade) / Math.sqrt(st));
        } else {
          e.set(it.spin.x * tau, it.spin.y * tau, it.spin.z * tau);
          q.setFromEuler(e);
          s.setScalar(it.s * fade);
        }
        m.compose(pos, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.visible = any;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** onda expansiva: anillos aditivos horizontales + destello */
export function createShockwave() {
  const group = new THREE.Group();
  const make = (color, inner) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: C(color) }, uA: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uA; varying vec2 vUv;
        void main(){ float r = length(vUv-0.5)*2.0;
          float a = smoothstep(${inner.toFixed(2)}, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
          a += 0.18*smoothstep(0.2, 1.0, r)*(1.0-smoothstep(0.97,1.0,r));
          gl_FragColor = vec4(uColor, a*uA); }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  };
  const a = make('#d6ff6a', 0.82), b = make('#ffcf5a', 0.9);
  return {
    group,
    update(t, t0, y) {
      for (const [mesh, delay, max, k] of [[a, 0, 8.5, 1.9], [b, 0.09, 6.2, 1.4]]) {
        const p = (t - t0 - delay) / 0.75;
        mesh.visible = p > 0 && p < 1;
        if (!mesh.visible) continue;
        const e = 1 - Math.pow(1 - p, 3);
        mesh.position.y = y;
        mesh.scale.setScalar(1.2 + e * max);
        mesh.material.uniforms.uA.value = (1 - p) * (1 - p) * k;
      }
    },
  };
}

function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rand = mulberry32(12);
  for (let i = 0; i < 60; i++) {
    const x = 128 + (rand() - 0.5) * 90, y = 128 + (rand() - 0.5) * 150, r = 18 + rand() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** vapor y humo (sprites) */
export function createPuffs({ count, seed, color, additive = false }) {
  const tex = puffTexture();
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const items = Array.from({ length: count }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: C(color), transparent: true, depthWrite: false, opacity: 0, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    group.add(s);
    return { s, phase: i / count + rand() * 0.05, x: rand() - 0.5, z: rand() - 0.5, rot: rand() * TAU, spd: 0.8 + rand() * 0.5 };
  });
  return {
    group,
    /** origen, ancho, altura, tamaño, opacidad */
    update(t, { origin, width = 2, rise = 2.5, size = 1.6, opacity = 0.3, period = 3.2 }) {
      group.visible = opacity > 0.001;
      if (!group.visible) return;
      for (const it of items) {
        const p = ((t * it.spd) / period + it.phase) % 1;
        it.s.position.set(origin.x + it.x * width + Math.sin(t * 1.3 + it.rot) * 0.2 * p, origin.y + p * rise, origin.z + it.z * width * 0.5);
        const k = size * (0.55 + p * 1.1);
        it.s.scale.set(k, k * 1.25, 1);
        it.s.material.opacity = opacity * Math.sin(Math.PI * p) * (1 - p * 0.35);
        it.s.material.rotation = it.rot + t * 0.2;
      }
    },
  };
}
