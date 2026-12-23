// Director: coreografía completa como función pura de t (GSAP para pistas y easings).
import gsap from 'gsap';
import * as THREE from 'three';
import { CUE, DURATION } from './cues.js';
import { LAYERS, LAYER_NAMES } from '../food/burger.js';
import { clamp, lerp, tw, ease, smooth, TAU } from '../core/util.js';

/** pista de keyframes [t, valor, ease] sobre una propiedad */
function track(tl, obj, prop, keys) {
  obj[prop] = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1];
    const [t1, v1, e = 'sine.inOut'] = keys[i];
    tl.fromTo(obj, { [prop]: v0 }, { [prop]: v1, duration: Math.max(0.001, t1 - t0), ease: e, immediateRender: false }, t0);
  }
}
function colorTrack(tl, color, keys) {
  const cols = keys.map(([t, hex, e]) => [t, new THREE.Color(hex), e]);
  color.copy(cols[0][1]);
  for (let i = 1; i < cols.length; i++) {
    const [t0, c0] = cols[i - 1];
    const [t1, c1, e = 'sine.inOut'] = cols[i];
    tl.fromTo(color, { r: c0.r, g: c0.g, b: c0.b }, { r: c1.r, g: c1.g, b: c1.b, duration: Math.max(0.001, t1 - t0), ease: e, immediateRender: false }, t0);
  }
}

export function createDirector({ renderer, scene, camera, burger, lights, bg, post }) {
  const tl = gsap.timeline({ paused: true });
  // niebla: la silueta emerge del humo en la escena 1
  scene.fog = new THREE.Fog('#0b3a1b', 200, 300);
  const cam = {}, L = {}, F = {}, BG = {};

  // ───── Cámara ─────
  track(tl, cam, 'dist', [
    [0, 27], [2.98, 24, 'sine.out'], [3.0, 23.5, 'none'], [4.3, 18.5, 'expo.out'], [5.55, 18.2],
    [5.6, 19.5, 'none'], [6.15, 16.8, 'power3.out'], [7.15, 15.4], [7.8, 14.6], [8.7, 13.6],
    [9.5, 14.4, 'sine.inOut'], [10.5, 15.0], [11.1, 15.8], [11.9, 17.6], [12.75, 20.5],
    [13.6, 26.5, 'expo.out'], [16.4, 27.5], [18.2, 26.0], [19.55, 18.8, 'power3.inOut'], [20.0, 10.6, 'power3.inOut'],
    [22.2, 10.0], [24.0, 9.8], [25.8, 10.6], [27.2, 17.8, 'power2.inOut'], [28.6, 18.6], [36.4, 17.9, 'sine.out'],
  ]);
  track(tl, cam, 'ty', [
    [0, 3.45], [2.98, 3.25], [3.0, 2.3, 'none'], [4.3, 2.22, 'expo.out'], [5.55, 2.18],
    [5.6, 2.05, 'none'], [6.15, 0.35, 'power3.out'], [7.15, 0.75], [7.8, 0.55], [8.7, 0.8],
    [9.5, 1.2, 'sine.inOut'], [10.5, 1.55], [11.1, 1.95], [11.9, 2.15], [12.75, 2.4],
    [13.6, 2.9, 'expo.out'], [16.4, 3.0], [18.2, 2.95], [19.55, 2.15, 'power3.inOut'], [20.0, 1.2, 'power3.inOut'],
    [22.2, 0.85], [24.0, 1.3], [25.8, 1.75], [27.2, 2.1, 'power2.inOut'], [36.4, 2.08],
  ]);
  track(tl, cam, 'az', [
    [0, -0.6], [2.98, -0.35, 'sine.out'], [3.0, -0.55, 'none'], [4.3, -0.05, 'expo.out'], [5.55, -0.02],
    [5.6, 0.3, 'none'], [6.15, -0.05, 'power3.out'], [7.8, 0.14], [8.7, -0.3, 'power3.inOut'], [9.5, -0.05],
    [10.5, 0.24], [11.9, 0.05, 'power2.inOut'], [12.75, -0.1], [13.6, 0.15, 'expo.out'], [16.4, 0.55],
    [18.2, 0.3, 'power3.inOut'], [19.55, 0.05], [20.0, -0.28, 'power3.inOut'], [22.2, 0.2], [24.0, -0.16],
    [25.8, 0.12], [27.2, 0.0, 'power2.inOut'], [36.4, 0.12],
  ]);
  track(tl, cam, 'el', [
    [0, 0.04], [2.98, 0.08], [3.0, 0.26, 'none'], [4.3, 0.17, 'expo.out'], [5.55, 0.16],
    [5.6, 0.15, 'none'], [6.15, 0.12, 'power3.out'], [7.8, 0.18], [8.7, 0.44, 'power3.inOut'], [9.5, 0.3],
    [10.5, 0.22], [11.9, 0.15, 'power2.inOut'], [12.75, 0.18], [13.6, 0.16, 'expo.out'], [16.4, 0.2],
    [18.2, 0.17], [19.55, 0.16, 'power3.inOut'], [20.0, 0.26, 'power3.inOut'], [22.2, 0.12], [24.0, 0.18],
    [25.8, 0.3], [27.2, 0.16, 'power2.inOut'], [36.4, 0.16],
  ]);
  track(tl, cam, 'roll', [
    [0, 0], [2.98, 0], [3.0, -0.06, 'none'], [4.3, 0, 'expo.out'], [12.75, 0], [12.9, 0.05, 'none'], [13.6, 0, 'power3.out'], [36.4, 0],
  ]);

  // ───── Luces y exposición ─────
  track(tl, L, 'key', [[0, 0], [2.98, 0], [3.0, 3.6, 'none'], [3.7, 2.4, 'power2.out'], [18.9, 2.4], [19.5, 1.5], [19.55, 3.0, 'none'], [20.2, 2.5, 'power2.out'], [36.4, 2.5]]);
  track(tl, L, 'fill', [[0, 0], [2.98, 0], [3.0, 0.5, 'none'], [36.4, 0.5]]);
  track(tl, L, 'hemi', [[0, 0.01], [2.98, 0.03], [3.0, 0.5, 'none'], [18.9, 0.45], [19.5, 0.3], [19.55, 0.6, 'none'], [20.5, 0.55], [36.4, 0.55]]);
  track(tl, L, 'rimL', [[0, 0], [1.45, 0], [2.9, 1.7, 'power2.in'], [3.0, 2.6, 'none'], [3.8, 1.9], [18.9, 2.0], [19.5, 2.8], [19.55, 3.4, 'none'], [20.5, 1.6], [36.4, 1.6]]);
  track(tl, L, 'rimR', [[0, 0], [1.7, 0], [2.9, 0.7, 'power2.in'], [3.0, 2.6, 'none'], [3.8, 2.1], [18.9, 2.0], [19.5, 2.8], [19.55, 3.2, 'none'], [20.5, 2.4], [36.4, 2.4]]);
  track(tl, L, 'env', [[0, 0.02], [2.0, 0.02], [2.95, 0.06], [3.0, 1.15, 'none'], [3.8, 0.9, 'power2.out'], [18.9, 0.9], [19.5, 0.65], [19.55, 1.2, 'none'], [20.5, 1.0], [36.4, 1.0]]);

  // ───── Fondo ─────
  const u = bg.uniforms;
  colorTrack(tl, u.uInner.value, [[0, '#0a3017'], [2.9, '#0b3a1b'], [3.0, '#155a33', 'none'], [12.75, '#0f4a2a'], [16.4, '#0d3f26'], [19.55, '#0e4429'], [27.6, '#3d120c', 'power2.in'], [27.8, '#8c141c', 'none'], [36.4, '#8c141c']]);
  colorTrack(tl, u.uOuter.value, [[0, '#010501'], [3.0, '#021209', 'none'], [19.55, '#03110a'], [27.7, '#180403'], [27.9, '#2a0205', 'none'], [36.4, '#2a0205']]);
  colorTrack(tl, u.uGlow.value, [[0, '#2dff6a'], [2.9, '#4dff5e'], [3.0, '#c3ff4d', 'none'], [12.15, '#9dff55'], [19.55, '#8dff6a'], [23.0, '#d9e24a'], [27.8, '#ffd24a', 'none'], [29.0, '#ff9a4a'], [36.4, '#ff9a4a']]);
  track(tl, BG, 'glow', [[0, 0], [1.0, 0.03], [1.5, 0.05], [2.95, 0.3, 'power2.in'], [3.0, 0.48, 'none'], [4.0, 0.2, 'power2.out'], [19.55, 0.2], [27.6, 0.35, 'power2.in'], [27.8, 0.8, 'none'], [29.0, 0.34, 'power2.out'], [36.4, 0.3]]);
  track(tl, BG, 'glowSize', [[0, 0.2], [2.95, 0.22], [3.0, 0.34, 'none'], [36.4, 0.34]]);
  track(tl, BG, 'rays', [[0, 0], [2.98, 0], [3.0, 0.16, 'none'], [3.9, 0.065], [19.55, 0.05], [27.6, 0.12, 'power2.in'], [27.8, 0.26, 'none'], [29.0, 0.12, 'power2.out'], [36.4, 0.1]]);
  track(tl, BG, 'smoke', [[0, 0.35], [1.2, 0.5], [3.0, 0.45], [4.0, 0.14], [19.55, 0.15], [27.8, 0.25], [29.2, 0], [36.4, 0]]);
  track(tl, BG, 'wipe', [[0, 0], [CUE.festive - 0.02, 0], [CUE.festive + 0.85, 1.0, 'power2.inOut'], [25, 1]]);

  // ───── Efectos ─────
  track(tl, F, 'flash', [[0, 0], [2.86, 0], [2.99, 0.35, 'power2.in'], [3.0, 0.9, 'none'], [3.5, 0, 'power2.out'], [5.55, 0], [5.6, 0.85, 'none'], [6.0, 0, 'power2.out'], [12.1, 0], [12.15, 0.45, 'none'], [12.55, 0, 'power2.out'], [19.5, 0], [19.55, 0.32, 'none'], [19.9, 0, 'power2.out'], [34.05, 0], [34.12, 0.38, 'none'], [34.5, 0, 'power2.out']]);
  track(tl, F, 'fade', [[0, 1], [0.45, 0, 'power1.out'], [36.4, 0]]);
  track(tl, F, 'vignette', [[0, 0.7], [2.98, 0.7], [3.0, 0.45, 'none'], [27.7, 0.45], [36.4, 0.32]]);
  track(tl, F, 'aperture', [[0, 0], [2.98, 0], [3.0, 0.22, 'none'], [19.55, 0.08], [20.0, 0.34, 'power3.inOut'], [27.2, 0.1], [27.8, 0.22, 'power2.out'], [36.4, 0.22]]);
  track(tl, F, 'range', [[0, 3], [19.55, 4.0], [20.0, 1.6, 'power3.inOut'], [27.2, 4.0, 'power2.inOut'], [27.8, 2.6], [36.4, 2.7]]);

  const shakes = [[CUE.reveal, 0.16], [CUE.explode, 0.1], [CUE.cheeseLand, 0.05], [CUE.land.patty, 0.09], [CUE.impact, 0.34], [CUE.title + 0.25, 0.07], [CUE.badge + 0.3, 0.05]];
  const whips = [[2.86, 3.3, 0.42], [5.5, 6.0, 0.55], [7.7, 8.05, 0.22], [10.45, 10.75, 0.18], [11.05, 11.35, 0.16], [12.65, 13.4, 0.35], [19.55, 20.3, 0.4], [27.6, 28.4, 0.3]];

  const target = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // ───── Estado de la hamburguesa ─────
  // las capas más lejanas parten primero para que ninguna cruce a otra
  const explodeStart = { bottomBun: 12.75, topBun: 12.75, sauceBottom: 12.79, sauceTop: 12.79, pickles: 12.83, lettuce: 12.84, onion: 12.87, bacon: 12.91, patty: 12.91, cheese: 12.95 };
  const landings = [...Object.entries(CUE.land), ...Object.entries(CUE.land2)];
  // Escena B: cada capa llega desde su propia direccion y aterriza en CUE.land
  // [dx, dy, rz, spinRy, ease]
  const ENT = {
    bottomBun: [0, 7, 0, 0, 'power2.in'], sauceBottom: [0, 2.5, 0, 0, 'back.out(1.8)'],
    lettuce: [-6, 4, 0.5, TAU, 'power3.out'], patty: [7, 1.2, 0, 1.1, 'power4.in'],
    cheese: [0, 6, 0, -0.5, 'power3.in'], bacon: [-6, 2, -0.25, 0.5, 'power3.out'],
    onion: [5, 5, 0.4, TAU, 'back.out(1.3)'], pickles: [3, 7, 0.6, TAU, 'bounce.out'],
    sauceTop: [0, 5, 0, 0, 'power2.in'], topBun: [0, 8, 0, Math.PI, 'power3.inOut'],
  };
  const UPPER = new Set(['cheese', 'bacon', 'onion', 'pickles', 'sauceTop', 'topBun']);
  const S = { time: 0, layers: {}, cheeseMelt: 0, sauceFlow: 1, pickleSpin: 0, onionSwirl: 0, baconSlide: 0 };
  for (const n of LAYER_NAMES) S.layers[n] = {};

  const stackAt = (t) => {
    const k = CUE.stack;
    if (t < CUE.rebuild) return 0;
    if (t <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) {
      const [t1, v1] = k[i];
      if (t <= t1) return lerp(k[i - 1][1], v1, (t - k[i - 1][0]) / (t1 - k[i - 1][0]));
    }
    return 0;
  };

  function burgerState(t) {
    S.time = t;
    const base = stackAt(t);
    LAYER_NAMES.forEach((name, i) => {
      const s = S.layers[name];
      const land = CUE.land[name];
      let e = 0;
      if (t >= explodeStart[name]) e = ease('back.out(1.5)', (t - explodeStart[name]) / 0.85);
      // las capas superiores se asientan juntas en el plano abierto (nada se cruza)
      if (UPPER.has(name)) e *= 1 - 0.2 * tw(t, 16.3, 1.8, 'sine.inOut');
      const land2 = CUE.land2[name];
      if (name === 'topBun') {
        e += 0.09 * tw(t, CUE.bunRise, 0.4, 'sine.out') * (t < land2 ? 1 : 0);
        e *= 1 - tw(t, land2 - 0.55, 0.55, 'power4.in');
      } else {
        const dur = name === 'bacon' || name === 'onion' ? 0.5 : 0.42;
        e *= 1 - tw(t, land2 - dur, dur, 'power3.in');
      }
      if (t >= land2) e = 0;
      let sx = 1, sy = 1, dy = base * (1 - e), dx = 0, dz = 0, rx = 0, ry = 0, rz = 0;
      const k = clamp(e);
      // Escena B: antes del armado la capa no existe; entra volando hasta su pila
      let vis = true;
      if (t >= CUE.asmStart) {
        const [ex0, ey0, ez0, spin0, ease0] = ENT[name];
        const en = tw(t, land - 0.55, 0.55, ease0);
        dx += ex0 * (1 - en); dy += ey0 * (1 - en); rz += ez0 * (1 - en); ry += spin0 * (1 - en);
        if (en <= 0.002) vis = false;
      }
      // flotación mientras está separado
      dy += Math.sin(t * 1.8 + i * 1.37) * 0.07 * k;
      rz += Math.sin(t * 1.15 + i * 0.9) * 0.045 * k;
      rx += Math.cos(t * 0.95 + i * 2.1) * 0.035 * k;
      // rebote al aterrizar (la capa y las que tiene debajo)
      for (const [other, lt] of landings) {
        const d = t - lt;
        if (d < 0 || d > 0.9) continue;
        const own = other === name;
        const above = LAYER_NAMES.indexOf(other) > i;
        if (!own && !above) continue;
        const amp = other === 'topBun' ? (own ? 0.16 : 0.09) : own ? 0.13 : 0.03;
        const w = amp * Math.exp(-9 * d) * Math.cos(24 * d);
        sy -= w;
        sx += w * 0.45;
      }
      Object.assign(s, { explode: e, dx, dy, dz, rx, ry, rz, sx, sy, visible: vis });
    });

    // carne girando lentamente en el exploded view
    S.layers.patty.ry += TAU * tw(t, 13.0, 3.6, 'sine.inOut');
    S.layers.patty.rx += -0.12 * tw(t, 13.4, 0.8, 'sine.inOut') * (1 - tw(t, 17.6, 0.8));
    // queso: se eleva, cae sobre la carne (y queda pegado a ella), se despega al reconstruir
    const ch = S.layers.cheese, pt = S.layers.patty;
    const ec = ch.explode;
    const lift = 0.6 * tw(t, CUE.cheeseLift, 0.3, 'sine.out');
    const fall = tw(t, CUE.cheeseFall, CUE.cheeseLand - CUE.cheeseFall, 'power3.in');
    const peel = tw(t, CUE.explode - 0.05, 0.55, 'power2.inOut');
    const glue = fall * (1 - peel);
    ch.dy += ec * lift * (1 - fall);
    ch.ry = -0.5 * ec * (1 - fall);
    if (glue > 0) {
      const gap = pt.dy + LAYERS.patty.ex * pt.explode - LAYERS.cheese.ex * ec; // carne + grosor exacto
      ch.dy = lerp(ch.dy, gap, glue);
      ch.rx = lerp(ch.rx, pt.rx, glue);
      ch.rz = lerp(ch.rz, pt.rz, glue);
      ch.ry = lerp(ch.ry, pt.ry, glue);
    }
    if (t > CUE.cheeseLand && t < CUE.cheeseLand + 0.6) {
      const d = t - CUE.cheeseLand;
      const w = 0.2 * Math.exp(-8 * d) * Math.cos(22 * d);
      ch.sy -= w; ch.sx += w * 0.25;
    }
    // pan superior gira al volver a caer
    S.layers.topBun.ry = 0.35 * clamp(S.layers.topBun.explode) * Math.sin(t * 0.7);

    let melt = 0.22;
    melt = lerp(melt, 0.72, tw(t, CUE.meltStart, 3.1, 'sine.inOut'));
    melt = lerp(melt, 0.3, tw(t, CUE.explode, 0.7, 'power2.out'));
    melt = lerp(melt, 0.46, tw(t, CUE.cheeseFall - 0.15, 0.7, 'sine.inOut'));
    melt = lerp(melt, 0.86, tw(t, CUE.cheeseLand - 0.08, 1.15, 'power1.inOut'));
    melt = lerp(melt, 0.55, tw(t, CUE.rebuild + 0.05, 0.6, 'sine.inOut'));
    melt = lerp(melt, 1.0, tw(t, CUE.land.cheese - 0.1, 1.6, 'sine.inOut'));
    S.cheeseMelt = melt;

    let flow = lerp(0.62, 1.0, tw(t, 6.0, 3.0, 'sine.inOut'));
    flow = lerp(flow, 0.45, tw(t, CUE.explode, 0.6, 'power2.out'));
    flow = lerp(flow, 1.0, tw(t, CUE.land.sauceTop, 1.4, 'sine.out'));
    S.sauceFlow = flow;

    S.pickleSpin = TAU * tw(t, 10.15, 0.55, 'power3.out') + TAU * tw(t, 13.2, 4.4, 'sine.inOut');
    S.onionSwirl = TAU * tw(t, 9.7, 0.6, 'power2.out') + TAU * tw(t, 13.1, 4.8, 'sine.inOut');
    S.baconSlide = 0.3 * Math.sin(Math.PI * tw(t, 9.25, 0.5, 'none'));

    // grupo completo
    const g = burger.group;
    let ry = lerp(-0.3, 0.14, tw(t, 3.0, 2.6, 'sine.inOut'));
    ry += TAU * tw(t, CUE.orbit, 3.4, 'power3.inOut');
    if (t > 27.8) ry += Math.sin((t - 27.8) * 0.85) * 0.09;
    g.rotation.set(0, ry, 0);
    const floatY = (t > 3 && t < 5.6 ? Math.sin((t - 3) * 2.0) * 0.09 : 0)
      + (t > 20 && t < 27.8 ? Math.sin((t - 20) * 1.4) * 0.03 : 0)
      + (t > 27.8 ? Math.sin((t - 27.8) * 1.6) * 0.05 * smooth(27.8, 28.8, t) : 0);
    // la silueta asciende entre el humo
    const rise = t < 3.0 ? -7.5 * (1 - ease('power3.out', (t - 1.1) / 1.7)) : 0;
    g.position.set(0, floatY + rise, 0);
    // rebote elastico cuando el pan superior completa la hamburguesa
    const pop = t >= CUE.land.topBun && t < CUE.land.topBun + 1.2 ? lerp(0.92, 1, ease('elastic.out(1, 0.45)', (t - CUE.land.topBun) / 1.2)) : 1;
    g.scale.setScalar(pop);
  }

  function update(t) {
    t = Math.max(0, t); // tras el final el plano se mantiene, con vida ambiental
    tl.time(Math.min(t, DURATION), false);
    burgerState(t);
    burger.apply(S);

    // cámara + sacudida
    target.set(0, cam.ty, 0);
    const d = cam.dist;
    camera.position.set(
      Math.sin(cam.az) * Math.cos(cam.el) * d,
      cam.ty + Math.sin(cam.el) * d,
      Math.cos(cam.az) * Math.cos(cam.el) * d,
    );
    let sx = 0, sy = 0;
    for (const [t0, a] of shakes) {
      const dt = t - t0;
      if (dt < 0 || dt > 1) continue;
      const k = a * Math.exp(-dt * 7);
      sx += k * Math.sin(dt * 83);
      sy += k * Math.sin(dt * 67 + 1.3);
    }
    camera.position.x += sx; camera.position.y += sy; target.x += sx; target.y += sy;
    camera.lookAt(target);
    camera.rotateZ(cam.roll);
    camera.updateMatrixWorld();

    const emerge = ease('power2.in', (t - 1.35) / 1.6);
    const clear = t >= 2.98;
    scene.fog.near = clear ? 200 : lerp(d - 12, d + 1, emerge);
    scene.fog.far = clear ? 300 : lerp(d - 2.6, d + 24, emerge);
    scene.fog.color.copy(u.uInner.value).multiplyScalar(1.15);

    // luces
    lights.key.intensity = L.key;
    lights.fillFront.intensity = L.fill;
    lights.hemi.intensity = L.hemi;
    lights.rimL.intensity = L.rimL;
    lights.rimR.intensity = L.rimR;
    scene.environmentIntensity = L.env;
    const sw = (t - CUE.greenSweep) / 1.7;
    lights.sweep.intensity = sw > 0 && sw < 1 ? Math.sin(Math.PI * sw) * 22 : 0;
    lights.sweep.position.set(lerp(-6, 6, sw), 3.6, 3.4);

    // fondo
    u.uTime.value = t;
    u.uGlowI.value = BG.glow;
    u.uGlowSize.value = BG.glowSize;
    u.uRays.value = BG.rays;
    u.uSmoke.value = BG.smoke;
    u.uWipe.value = BG.wipe;
    tmp.set(0, 1.9 + burger.group.position.y, 0).project(camera);
    u.uGlowPos.value.set(clamp(tmp.x * 0.5 + 0.5, 0.1, 0.9), clamp(tmp.y * 0.5 + 0.5, 0.15, 0.85));
    // barridos de luz
    let sweep = -1, sweepI = 0;
    const beams = [[CUE.lightSweep, 1.2, 0.85], [CUE.greenSweep, 1.5, 0.45], [12.05, 0.8, 0.35], [28.0, 1.0, 0.18]];
    for (const [t0, dur, amp] of beams) {
      const p = (t - t0) / dur;
      if (p > 0 && p < 1) { sweep = lerp(-0.4, 1.6, ease('sine.inOut', p)); sweepI = Math.sin(Math.PI * p) * amp; }
    }
    u.uSweep.value = sweep;
    u.uSweepI.value = sweepI;

    // efectos finales
    const fx = post.fx;
    fx.uTime.value = t;
    fx.uFlash.value = F.flash;
    fx.uFlashColor.value.set(t > 27.6 ? '#fff1c4' : '#e8ffc8');
    fx.uFade.value = F.fade;
    fx.uVignette.value = F.vignette;
    let radial = 0;
    for (const [a, b, amp] of whips) if (t > a && t < b) radial = Math.max(radial, Math.sin(Math.PI * (t - a) / (b - a)) * amp);
    fx.uRadial.value = radial;
    fx.uCA.value = radial * 0.3 + (t > 19.55 && t < 20.25 ? (20.25 - t) * 0.26 : 0);
    fx.uCenter.value.copy(u.uGlowPos.value);
    const sh = (t - CUE.impact) / 0.85;
    const sh0 = (t - CUE.reveal) / 0.7;
    if (sh > 0 && sh < 1) { fx.uShockR.value = sh * 1.1; fx.uShockA.value = 1 - sh; }
    else if (sh0 > 0 && sh0 < 1) { fx.uShockR.value = sh0 * 0.9; fx.uShockA.value = (1 - sh0) * 0.6; }
    else fx.uShockA.value = 0;

    const du = post.dof.material.uniforms;
    du.uAperture.value = F.aperture;
    du.uRange.value = F.range;
    du.uFocus.value = d;
    return { cam, t };
  }

  return { update, tl };
}
