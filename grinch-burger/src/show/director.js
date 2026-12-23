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
    [0, 27], [2.98, 24, 'sine.out'], [3.0, 23, 'none'], [4.3, 18.3, 'expo.out'], [6.7, 17.7],
    [7.0, 17.7], [8.0, 26.5, 'expo.out'], [8.75, 16.6, 'power3.inOut'], [9.15, 16.4], [9.95, 17.2, 'sine.inOut'],
    [10.6, 15.6], [11.25, 15.4], [11.95, 15.8], [12.1, 16], [12.75, 27.5, 'power3.inOut'], [13.0, 27.5],
    [14.3, 22.5, 'power2.inOut'], [16.9, 18.8], [17.0, 18.2, 'none'], [17.3, 20.6, 'power4.out'], [18.4, 19.4], [19.2, 19.1], [25, 18.5, 'sine.out'],
  ]);
  track(tl, cam, 'ty', [
    [0, 3.45], [2.98, 3.25], [3.0, 2.3, 'none'], [4.3, 2.22, 'expo.out'], [6.7, 2.2],
    [7.0, 2.2], [8.0, 3.2, 'expo.out'], [8.75, 0.5, 'power3.inOut'], [9.15, 0.55], [9.45, 1.5, 'power2.inOut'], [10.05, 0.85, 'power2.in'],
    [10.55, 0.9], [11.0, 2.75, 'power3.inOut'], [11.35, 2.8], [11.75, 4.2, 'power3.inOut'], [12.1, 4.3], [12.75, 2.95, 'power3.inOut'],
    [13.0, 2.9], [13.7, 3.1], [15.2, 2.75], [16.45, 2.75], [16.95, 2.15, 'power3.in'], [18.0, 2.15], [19.2, 2.08], [25, 2.08],
  ]);
  track(tl, cam, 'az', [
    [0, -0.6], [2.98, -0.35, 'sine.out'], [3.0, -0.55, 'none'], [4.3, -0.05, 'expo.out'], [6.7, 0.3],
    [7.0, 0.3], [8.0, 0.02, 'expo.out'], [8.75, -0.34, 'power3.inOut'], [9.15, -0.25], [10.6, 0.3], [11.25, -0.12, 'power2.inOut'],
    [11.95, -0.3], [12.75, 0.0, 'power2.inOut'], [13.0, 0.0], [14.3, 0.4, 'power2.inOut'], [16.9, -0.3],
    [17.1, -0.3], [18.8, 0.14, 'power2.inOut'], [21.5, 0.0], [25, 0.08],
  ]);
  track(tl, cam, 'el', [
    [0, 0.04], [2.98, 0.08], [3.0, 0.26, 'none'], [4.3, 0.17, 'expo.out'], [6.7, 0.14],
    [8.0, 0.13], [8.75, 0.46, 'power3.inOut'], [9.15, 0.44], [10.05, 0.34], [10.6, 0.34], [11.0, 0.36], [11.75, 0.38],
    [12.75, 0.16, 'power2.inOut'], [13.0, 0.16], [14.3, 0.26], [16.9, 0.16], [17.3, 0.22, 'power2.out'], [18.8, 0.17], [25, 0.16],
  ]);
  track(tl, cam, 'roll', [
    [0, 0], [2.98, 0], [3.0, -0.06, 'none'], [4.3, 0, 'expo.out'], [7.0, 0], [8.0, 0.025], [8.75, -0.03], [10.6, 0.03], [11.95, -0.02], [12.75, 0],
    [16.9, 0], [17.0, 0.055, 'none'], [17.6, 0, 'power3.out'],
  ]);

  // ───── Luces y exposición ─────
  track(tl, L, 'key', [[0, 0], [2.98, 0], [3.0, 3.6, 'none'], [3.7, 2.4, 'power2.out'], [8, 2.4], [13.0, 2.4], [16.3, 1.6], [16.98, 1.5], [17.0, 3.2, 'none'], [17.8, 2.5, 'power2.out'], [25, 2.5]]);
  track(tl, L, 'fill', [[0, 0], [2.98, 0], [3.0, 0.5, 'none'], [25, 0.5]]);
  track(tl, L, 'hemi', [[0, 0.01], [2.98, 0.03], [3.0, 0.5, 'none'], [13, 0.45], [16.3, 0.3], [17.0, 0.6, 'none'], [18, 0.55], [25, 0.55]]);
  track(tl, L, 'rimL', [[0, 0], [1.45, 0], [2.9, 1.7, 'power2.in'], [3.0, 2.6, 'none'], [3.8, 1.9], [8, 2.1], [13, 2.0], [16.4, 2.8], [17.0, 3.4, 'none'], [18, 1.6], [25, 1.6]]);
  track(tl, L, 'rimR', [[0, 0], [1.7, 0], [2.9, 0.7, 'power2.in'], [3.0, 2.6, 'none'], [3.8, 2.1], [13, 2.0], [16.4, 2.8], [17.0, 3.2, 'none'], [18, 2.4], [25, 2.4]]);
  track(tl, L, 'env', [[0, 0.02], [2.0, 0.02], [2.95, 0.06], [3.0, 1.15, 'none'], [3.8, 0.9, 'power2.out'], [16.0, 0.9], [16.6, 0.65], [17.0, 1.2, 'none'], [18, 1.0], [25, 1.0]]);

  // ───── Fondo ─────
  const u = bg.uniforms;
  colorTrack(tl, u.uInner.value, [[0, '#0a3017'], [2.9, '#0b3a1b'], [3.0, '#155a33', 'none'], [7.0, '#0f4a2a'], [8.5, '#0d3f26'], [13.0, '#0c3723'], [15.0, '#2a3a1c'], [16.9, '#54140f'], [17.0, '#7a2414', 'none'], [18.0, '#8c141c'], [25, '#8c141c']]);
  colorTrack(tl, u.uOuter.value, [[0, '#010501'], [3.0, '#021209', 'none'], [13, '#03110a'], [16.9, '#180403'], [18.0, '#2a0205'], [25, '#2a0205']]);
  colorTrack(tl, u.uGlow.value, [[0, '#2dff6a'], [2.9, '#4dff5e'], [3.0, '#c3ff4d', 'none'], [8.0, '#9dff55'], [13, '#8dff6a'], [15.5, '#d9e24a'], [17.0, '#ffd24a', 'none'], [18, '#ff9a4a'], [25, '#ff9a4a']]);
  track(tl, BG, 'glow', [[0, 0], [1.0, 0.03], [1.5, 0.05], [2.95, 0.3, 'power2.in'], [3.0, 0.48, 'none'], [4.0, 0.2, 'power2.out'], [7.0, 0.2], [8.0, 0.2], [13, 0.18], [16.9, 0.35, 'power2.in'], [17.0, 0.8, 'none'], [18.0, 0.34, 'power2.out'], [25, 0.3]]);
  track(tl, BG, 'glowSize', [[0, 0.2], [2.95, 0.22], [3.0, 0.34, 'none'], [25, 0.34]]);
  track(tl, BG, 'rays', [[0, 0], [2.98, 0], [3.0, 0.16, 'none'], [3.9, 0.065], [7.0, 0.06], [8.2, 0.03], [13, 0.03], [16.9, 0.12, 'power2.in'], [17.0, 0.26, 'none'], [18, 0.12], [25, 0.1]]);
  track(tl, BG, 'smoke', [[0, 0.35], [1.2, 0.5], [3.0, 0.45], [4.0, 0.14], [7.0, 0.12], [8.0, 0.1], [13, 0.18], [17, 0.3], [18.5, 0.0], [25, 0]]);
  track(tl, BG, 'wipe', [[0, 0], [CUE.festive - 0.02, 0], [CUE.festive + 0.85, 1.0, 'power2.inOut'], [25, 1]]);

  // ───── Efectos ─────
  track(tl, F, 'flash', [[0, 0], [2.86, 0], [2.99, 0.35, 'power2.in'], [3.0, 0.9, 'none'], [3.5, 0, 'power2.out'], [6.98, 0], [7.0, 0.35, 'none'], [7.3, 0], [16.98, 0], [17.0, 0.28, 'none'], [17.3, 0, 'power2.out'], [19.0, 0], [19.06, 0.42, 'none'], [19.45, 0, 'power2.out']]);
  track(tl, F, 'fade', [[0, 1], [0.45, 0, 'power1.out'], [25, 0]]);
  track(tl, F, 'vignette', [[0, 0.7], [2.98, 0.7], [3.0, 0.45, 'none'], [17.9, 0.45], [19, 0.32]]);
  track(tl, F, 'aperture', [[0, 0], [2.98, 0], [3.0, 0.22, 'none'], [7.0, 0.22], [8.0, 0.08], [8.75, 0.3], [12.1, 0.3], [12.75, 0.08], [16.9, 0.1], [18.2, 0.22], [25, 0.22]]);
  track(tl, F, 'range', [[0, 3], [7.0, 2.6], [8.0, 4.0], [8.75, 1.7], [12.1, 1.7], [12.75, 4.0], [17, 2.6], [25, 2.7]]);

  const shakes = [[CUE.reveal, 0.16], [CUE.explode, 0.1], [CUE.cheeseLand, 0.05], [CUE.land.patty, 0.09], [CUE.impact, 0.34], [CUE.title + 0.25, 0.07], [CUE.badge + 0.3, 0.05]];
  const whips = [[2.86, 3.3, 0.42], [6.86, 7.35, 0.65], [7.92, 8.35, 0.22], [10.7, 11.0, 0.18], [11.4, 11.7, 0.16], [12.15, 12.55, 0.2], [16.98, 17.5, 0.38], [17.98, 18.45, 0.25], [18.95, 19.35, 0.3]];

  const target = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // ───── Estado de la hamburguesa ─────
  // las capas más lejanas parten primero para que ninguna cruce a otra
  const explodeStart = { topBun: 7.0, bottomBun: 7.0, sauceTop: 7.04, sauceBottom: 7.04, pickles: 7.08, lettuce: 7.09, onion: 7.12, bacon: 7.16, patty: 7.16, cheese: 7.2 };
  const landings = Object.entries(CUE.land);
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
      // las capas superiores descienden juntas (mantienen el orden: nada se cruza)
      if (UPPER.has(name)) e *= 1 - 0.2 * tw(t, 12.2, 2.0, 'sine.inOut');
      if (name === 'topBun') {
        e += 0.09 * tw(t, CUE.bunRise, 0.4, 'sine.out') * (t < land ? 1 : 0);
        e *= 1 - tw(t, 16.66, land - 16.66, 'power4.in');
      } else {
        const dur = name === 'bacon' || name === 'onion' ? 0.5 : 0.42;
        e *= 1 - tw(t, land - dur, dur, 'power3.in');
      }
      if (t >= land) e = 0;
      let sx = 1, sy = 1, dy = base * (1 - e), dx = 0, dz = 0, rx = 0, ry = 0, rz = 0;
      const k = clamp(e);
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
      Object.assign(s, { explode: e, dx, dy, dz, rx, ry, rz, sx, sy, visible: true });
    });

    // carne girando lentamente
    S.layers.patty.ry = TAU * tw(t, 7.3, 6.0, 'sine.inOut');
    S.layers.patty.rx += -0.12 * tw(t, 8.0, 0.8, 'sine.inOut') * (1 - tw(t, 12.1, 0.8));
    // queso: se eleva, cae sobre la carne (y queda pegado a ella), se despega al reconstruir
    const ch = S.layers.cheese, pt = S.layers.patty;
    const ec = ch.explode;
    const lift = 0.6 * tw(t, CUE.cheeseLift, 0.3, 'sine.out');
    const fall = tw(t, CUE.cheeseFall, CUE.cheeseLand - CUE.cheeseFall, 'power3.in');
    const peel = tw(t, CUE.rebuild + 0.1, 0.7, 'power2.inOut');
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

    let flow = lerp(0.62, 1.0, tw(t, 3.3, 3.4, 'sine.inOut'));
    flow = lerp(flow, 0.45, tw(t, CUE.explode, 0.6, 'power2.out'));
    flow = lerp(flow, 1.0, tw(t, CUE.land.sauceTop, 1.4, 'sine.out'));
    S.sauceFlow = flow;

    S.pickleSpin = TAU * 2 * tw(t, 7.0, 6.2, 'sine.inOut') + TAU * tw(t, 15.35, 0.5, 'power3.out');
    S.onionSwirl = TAU * tw(t, 7.0, 8.0, 'sine.inOut');
    S.baconSlide = 0.3 * Math.sin(Math.PI * tw(t, 14.75, 0.55, 'none'));

    // grupo completo
    const g = burger.group;
    let ry = lerp(-0.3, 0.14, tw(t, 3.0, 4.0, 'sine.inOut'));
    ry += TAU * tw(t, CUE.orbit, 1.85, 'power3.inOut');
    if (t > 19) ry += Math.sin((t - 19) * 0.85) * 0.09;
    g.rotation.set(0, ry, 0);
    const floatY = (t > 3 && t < 7 ? Math.sin((t - 3) * 2.0) * 0.09 : 0) + (t > 18.5 ? Math.sin((t - 18.5) * 1.6) * 0.05 * smooth(18.5, 19.5, t) : 0);
    // la silueta asciende entre el humo
    const rise = t < 3.0 ? -7.5 * (1 - ease('power3.out', (t - 1.1) / 1.7)) : 0;
    g.position.set(0, floatY + rise, 0);
    const pop = t >= 3.0 && t < 4.5 ? lerp(0.9, 1, ease('elastic.out(1, 0.45)', (t - 3.0) / 1.2)) : 1;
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
    const beams = [[CUE.lightSweep, 1.2, 0.85], [CUE.greenSweep, 1.5, 0.45], [12.85, 0.8, 0.35], [21.2, 1.0, 0.18]];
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
    fx.uFlashColor.value.set(t > 16 ? '#fff1c4' : '#e8ffc8');
    fx.uFade.value = F.fade;
    fx.uVignette.value = F.vignette;
    let radial = 0;
    for (const [a, b, amp] of whips) if (t > a && t < b) radial = Math.max(radial, Math.sin(Math.PI * (t - a) / (b - a)) * amp);
    fx.uRadial.value = radial;
    fx.uCA.value = radial * 0.3 + (t > 17 && t < 17.7 ? (17.7 - t) * 0.26 : 0);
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
