// Decorado y partículas en 3D, coordinados con la línea de tiempo.
import * as THREE from 'three';
import { makeBauble, makeCandyCane, makeHolly } from '../decor/christmas.js';
import { createField, createBursts, createShockwave, createPuffs } from '../decor/particles.js';
import { CUE } from './cues.js';
import { clamp, ease, smooth, tw, lerp } from '../core/util.js';

const C = (h) => new THREE.Color(h);

export function createStage(scene) {
  // ───── adornos ─────
  const decor = [];
  const add = (obj, p, s, a, b, rot = [0, 0, 0], spin = 0.3, delay = 0) => {
    obj.position.set(...p);
    obj.rotation.set(...rot);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    scene.add(obj);
    decor.push({ obj, p, s, a: a + delay, b, rot, spin, ph: decor.length * 1.7 });
  };
  // Escena 2
  add(makeBauble('#c3101f'), [-2.4, 4.95, -1.8], 0.78, 9.6, 16.4, [0, 0, 0.25], 0.4);
  add(makeBauble('#e0a52e'), [2.28, -0.6, 2.3], 0.72, 9.6, 16.4, [0.2, 0, -0.3], 0.5, 0.15);
  add(makeBauble('#1e8b3a', { stripes: true }), [-2.2, -1.15, 2.6], 0.6, 9.6, 16.4, [0, 0, 0.4], -0.6, 0.25);
  add(makeBauble('#d4141f', { stripes: true }), [2.9, 5.8, -4.0], 1.05, 9.6, 16.4, [0, 0, -0.35], 0.3, 0.1);
  add(makeCandyCane(), [2.65, 3.9, -2.2], 0.95, 9.6, 16.4, [0.2, 0.3, 0.6], 0.2, 0.2);
  add(makeCandyCane(), [-3.0, 0.8, -3.2], 1.0, 9.6, 16.4, [0, -0.4, -0.5], -0.2, 0.3);
  add(makeHolly(3), [2.35, 4.75, -0.6], 0.72, 9.6, 16.4, [0, -0.2, -0.6], 0, 0.35);
  // Escena 3 (fondo, desenfocados)
  add(makeBauble('#c3101f'), [-3.4, 6.6, -6], 1.2, 10.5, 18.1, [0, 0, 0.3], 0.3);
  add(makeBauble('#e0a52e'), [3.7, 1.0, -7], 1.3, 10.55, 18.1, [0, 0, -0.3], 0.3);
  add(makeCandyCane(), [-3.6, 1.0, -6], 1.3, 10.6, 18.1, [0, 0, -0.7], 0.2);
  add(makeBauble('#1e8b3a'), [3.4, 7.6, -5.5], 1.0, 10.65, 18.1, [0, 0, 0.2], -0.3);
  // Escena 4
  add(makeBauble('#c3101f', { stripes: true }), [-2.8, 4.6, -2.6], 0.8, 18.3, 27.7, [0, 0, 0.4], 0.8);
  add(makeBauble('#e0a52e'), [2.9, -0.2, -2.0], 0.72, 18.45, 27.7, [0, 0, -0.3], -0.8);
  add(makeCandyCane(), [2.85, 4.4, -3.2], 0.9, 18.6, 27.7, [0, 0, 0.7], 0.4);
  // Escena 5
  add(makeHolly(5), [-2.2, -0.35, 1.5], 0.82, 28.1, 1e9, [-0.2, 0.2, 0.45], 0);
  add(makeHolly(9), [2.3, -0.15, 0.9], 0.68, 28.25, 1e9, [-0.2, -0.2, -0.7], 0);
  add(makeBauble('#e0a52e'), [-2.55, 0.9, 2.1], 0.44, 28.35, 1e9, [0, 0, 0.3], 0.4);
  add(makeBauble('#1d7d35', { stripes: true }), [2.75, 4.35, -3.6], 0.8, 28.45, 1e9, [0, 0, -0.35], 0.3);
  add(makeBauble('#f1c04c'), [-2.75, 3.75, -3.0], 0.86, 28.2, 1e9, [0, 0, 0.25], 0.35);
  add(makeCandyCane(), [-3.55, 1.5, -5.4], 0.95, 28.55, 1e9, [0, 0.3, 0.55], 0.15);
  add(makeCandyCane(), [3.6, 0.8, -5.2], 0.9, 28.65, 1e9, [0, -0.3, -0.55], -0.15);

  // ───── partículas ─────
  const dust = createField({ count: 240, seed: 2, box: [-7, 7, -4, 11, -9, 5], size: 7, color1: '#c9ff5e', color2: '#ffd36a', rise: 0.25, sway: 0.4 });
  const bokeh = createField({ count: 34, seed: 7, box: [-5, 5, -3, 9, -8, -3], size: 46, color1: '#9bdd3a', color2: '#ffb94d', rise: 0.12, sway: 0.5, hard: 1 });
  const snow = createField({ count: 750, seed: 9, box: [-8, 8, -5, 13, -8, 7], size: 6.5, color1: '#ffffff', color2: '#dce8ff', rise: -0.85, sway: 0.45, additive: false, hard: 0.4 });
  const embers = createField({ count: 90, seed: 13, box: [-2.6, 2.6, 0.2, 4.2, -1.8, 2.6], size: 5, color1: '#ff8a1f', color2: '#ffd36a', rise: 1.4, sway: 0.18 });
  scene.add(dust.mesh, bokeh.mesh, snow.mesh, embers.mesh);

  const sauceColors = ['#cfe07a', '#a9c83a', '#e4f09a', '#8fb32a'];
  const dropGeo = new THREE.SphereGeometry(1, 12, 9);
  const dropMat = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: C('#161c00') });
  const drops = createBursts(dropGeo, dropMat, [
    { t: CUE.explode, y: 2.0, radius: 1.9, dy: 0.8, count: 110, speed: 5.5, elMin: -0.2, elMax: 1.0, gravity: 7, life: 1.2, size: 0.09, colors: sauceColors, stretch: 2.6, drag: 1.1 },
    { t: CUE.cheeseLand, y: 1.05, radius: 1.9, count: 34, speed: 3.2, elMin: 0.15, elMax: 0.8, gravity: 8, life: 0.8, size: 0.065, colors: ['#ffa200', '#ffbe2e'], stretch: 2 },
    { t: 13.15, y: 4.5, radius: 1.8, count: 40, speed: 3.0, elMin: -0.3, elMax: 0.7, gravity: 6, life: 1.0, size: 0.075, colors: sauceColors, stretch: 2.4 },
    { t: CUE.land.sauceBottom, y: 0.68 + CUE.stack[1][1], radius: 1.8, count: 60, speed: 4.2, elMin: 0.05, elMax: 0.55, gravity: 9, life: 0.75, size: 0.075, colors: sauceColors, stretch: 2.4 },
    { t: CUE.land.sauceTop, y: 2.0, radius: 1.95, count: 46, speed: 3.6, elMin: 0.0, elMax: 0.6, gravity: 9, life: 0.75, size: 0.07, colors: sauceColors, stretch: 2.4 },
    { t: CUE.impact, y: 1.3, radius: 2.3, dy: 1.4, count: 60, speed: 10, elMin: 0.0, elMax: 1.1, gravity: 9, life: 1.1, size: 0.068, colors: sauceColors, stretch: 2.2, drag: 1.5 },
  ], 21);
  const confGeo = new THREE.PlaneGeometry(1, 0.55);
  const confMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide });
  const confetti = createBursts(confGeo, confMat, [
    { t: CUE.impact, y: 1.7, radius: 1.9, count: 220, speed: 13, elMin: 0.15, elMax: 1.35, gravity: 4.6, life: 2.2, size: 0.19, colors: ['#b6ff3c', '#ffd36a', '#e01f2f', '#fff4de', '#22a547'], drag: 1.9 },
    { t: CUE.finale, y: 3.2, radius: 1.4, count: 110, speed: 9, elMin: 0.5, elMax: 1.35, gravity: 3.6, life: 2.4, size: 0.15, colors: ['#ffd36a', '#ffe9a8', '#fff4de', '#e01f2f'], drag: 1.6 },
  ], 33);
  const crumbGeo = new THREE.SphereGeometry(1, 8, 6);
  crumbGeo.scale(1, 0.35, 0.6);
  const crumbs = createBursts(crumbGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), [
    { t: CUE.explode, y: 3.4, radius: 1.2, count: 60, speed: 4.5, elMin: 0.0, elMax: 1.2, gravity: 5, life: 1.4, size: 0.085, colors: ['#f4e3b8', '#e9cf95', '#6fa325'], drag: 0.8 },
    { t: CUE.explode + 0.3, y: 0.0, radius: 1.8, count: 40, speed: 3.0, elMin: -0.4, elMax: 0.5, gravity: 4, life: 1.2, size: 0.1, colors: ['#9fd13c', '#c9e86a'], drag: 1 },
    { t: CUE.impact, y: 3.4, radius: 1.2, count: 46, speed: 6.5, elMin: 0.3, elMax: 1.2, gravity: 7, life: 1.3, size: 0.085, colors: ['#f4e3b8', '#e9cf95'], drag: 0.8 },
  ], 44);
  scene.add(drops.mesh, confetti.mesh, crumbs.mesh);

  const shock = createShockwave();
  scene.add(shock.group);
  const steam = createPuffs({ count: 9, seed: 4, color: '#fff3e0' });
  const smoke = createPuffs({ count: 16, seed: 17, color: '#2f5a3a' });
  const smokeFront = createPuffs({ count: 9, seed: 27, color: '#5a8a5f', additive: true });
  scene.add(steam.group, smoke.group, smokeFront.group);

  const origin = new THREE.Vector3();

  function update(t, pixelScale) {
    for (const d of decor) {
      const on = t >= d.a && t < d.b;
      d.obj.visible = on;
      if (!on) continue;
      const pin = ease('back.out(2)', (t - d.a) / 0.7);
      const pout = 1 - tw(t, d.b - 0.35, 0.35, 'back.in(2)');
      const k = d.s * pin * (d.b < 1e8 ? pout : 1);
      d.obj.scale.setScalar(Math.max(0.0001, k));
      d.obj.position.set(d.p[0] + Math.sin(t * 0.7 + d.ph) * 0.1, d.p[1] + Math.sin(t * 1.1 + d.ph) * 0.14 - (1 - pin) * 0.6, d.p[2]);
      d.obj.rotation.set(d.rot[0] + Math.sin(t * 0.8 + d.ph) * 0.08, d.rot[1] + d.spin * (t - d.a), d.rot[2] + Math.sin(t * 1.3 + d.ph) * 0.07);
    }

    for (const f of [dust, bokeh, snow, embers]) { f.uniforms.uTime.value = t; f.uniforms.uPx.value = pixelScale; }
    dust.uniforms.uOpacity.value = smooth(0.2, 1.4, t) * (t < 3 ? 0.55 : t < 18 ? 0.5 : 0.35);
    bokeh.uniforms.uOpacity.value = t < 3 ? 0.12 * smooth(0.3, 2, t) : t < 18 ? 0.16 : 0.13;
    snow.uniforms.uOpacity.value = t < 3 ? 0.18 : t < 10.2 ? 0.35 : t < 16.4 ? 0.1 : t < 27.8 ? 0.16 : smooth(27.8, 28.8, t) * 0.8;
    embers.uniforms.uOpacity.value = smooth(7.85, 8.25, t) * (1 - smooth(10.9, 11.5, t)) * 0.85 + smooth(22.2, 22.5, t) * (1 - smooth(23.9, 24.2, t)) * 0.8;

    drops.update(t);
    confetti.update(t);
    crumbs.update(t);
    shock.update(t, CUE.impact, 0.2);

    // vapor
    if (t >= 7.85 && t < 11.6) steam.update(t, { origin: origin.set(0, 1.1, 0.1), width: 3.0, rise: 2.0, size: 1.4, opacity: 0.2 * smooth(7.85, 8.45, t) * (1 - smooth(11.2, 11.6, t)) });
    else if (t >= 20.4 && t < 27.2) steam.update(t, { origin: origin.set(0, 1.5, -0.2), width: 2.8, rise: 2.2, size: 1.5, opacity: 0.15 * smooth(20.4, 21.2, t) * (1 - smooth(26.8, 27.2, t)) });
    else if (t >= 28.3) steam.update(t, { origin: origin.set(0, 3.2, -0.6), width: 2.8, rise: 2.0, size: 1.4, opacity: 0.09 * smooth(28.3, 29.5, t) });
    else steam.update(t, { origin, opacity: 0 });

    // humo del misterio
    const sm = t < 3 ? smooth(0.1, 0.9, t) * (1 - smooth(2.55, 3.0, t)) : 0;
    smoke.update(t, { origin: origin.set(0, -0.8, -1.5), width: 8, rise: 4.0, size: 3.6, opacity: sm * 0.55, period: 4.2 });
    smokeFront.update(t, { origin: origin.set(0, -1.2, 2.4), width: 5, rise: 2.6, size: 2.4, opacity: sm * 0.12 * (1 - smooth(2.0, 2.8, t)), period: 3.4 });
  }

  return { update };
}
