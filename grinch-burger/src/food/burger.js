// Ensamblaje de la hamburguesa: capas independientes, fusión del queso, salsa y gotas.
import * as THREE from 'three';
import { createTopBun, createBottomBun } from './buns.js';
import { createPatty, pattyRadius } from './patty.js';
import { createBacon, createPickles, createOnion, createLettuce } from './toppings.js';
import { Drape, dropletGeometry } from './drape.js';
import { foodMaterial } from '../gfx/materials.js';
import { bakeDetail } from '../gfx/bake.js';
import { taperedTube } from './geo.js';
import { clamp, smooth, TAU } from '../core/util.js';

const C = (h) => new THREE.Color(h);

/** altura ensamblada y desplazamiento al desmontarse */
export const LAYERS = {
  bottomBun: { y: 0.0, ex: -2.6, label: null },
  sauceBottom: { y: 0.68, ex: -1.95, label: null },
  lettuce: { y: 0.76, ex: -1.35, label: 'CRISP LETTUCE' },
  patty: { y: 0.8, ex: -0.45, label: 'FLAME-GRILLED BEEF' },
  cheese: { y: 1.58, ex: 0.55, label: 'MELTING CHEDDAR' },
  bacon: { y: 1.66, ex: 1.35, label: 'CRISPY BACON' },
  onion: { y: 1.75, ex: 2.1, label: 'CARAMELIZED ONION' },
  pickles: { y: 1.82, ex: 2.75, label: 'TANGY PICKLES' },
  sauceTop: { y: 2.09, ex: 3.45, label: 'SECRET GREEN SAUCE' },
  topBun: { y: 2.11, ex: 4.25, label: null },
};
export const LAYER_NAMES = Object.keys(LAYERS);

function sauceMaterial(detail) {
  return foodMaterial(
    {
      color: C('#97b72c'), roughness: 0.17, clearcoat: 1.0, clearcoatRoughness: 0.07,
      emissive: C('#101600'), sheen: 0.2, sheenColor: C('#fbffd0'), specularIntensity: 0.7,
    },
    detail,
    { scale: 0.6, albedoFine: 0.04, albedoMid: 0.05, albedoLarge: 0.09, roughVar: 0.05, bump: 0.035, bumpMid: 0.07, spot: { color: '#4f7010', amount: 0.55, lo: 0.73, hi: 0.77 } },
  );
}

export async function createBurger(renderer, progress = async () => {}) {
  const detail = bakeDetail(renderer);
  await progress(0.08);
  const root = new THREE.Group();
  const layers = {};
  const addLayer = (name, obj, extra = {}) => {
    const g = new THREE.Group();
    g.add(obj);
    g.position.y = LAYERS[name].y;
    root.add(g);
    layers[name] = { group: g, ...extra };
    return layers[name];
  };

  const bottom = createBottomBun(renderer, detail);
  addLayer('bottomBun', bottom.group, { materials: bottom.materials });
  await progress(0.16);

  const sauceB = new Drape({
    domain: 'disc', resA: 140, resR: 16, radius: 1.74, outlineNoise: 0.06,
    drips: [{ phi: 1.2, width: 0.12, len: 0.25 }, { phi: 2.3, width: 0.1, len: 0.2 }],
    support: () => 1.86, bend: 0.14, thickness: 0.09, material: sauceMaterial(detail), seed: 61, wobble: 0.04,
  });
  sauceB.update(0.8);
  addLayer('sauceBottom', sauceB.mesh, { materials: [sauceB.mesh.material] });

  const lettuce = createLettuce(renderer, detail);
  addLayer('lettuce', lettuce.group, { materials: lettuce.materials, parts: lettuce.parts });
  await progress(0.24);

  const patty = createPatty(detail);
  addLayer('patty', patty.group, { materials: patty.materials });
  await progress(0.34);

  const cheeseMat = foodMaterial(
    {
      color: C('#f07d04'), roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.22,
      emissive: C('#4a2000'), sheen: 0.3, sheenColor: C('#ffd36b'), sheenRoughness: 0.4,
    },
    detail,
    { scale: 0.55, albedoFine: 0.05, albedoMid: 0.09, albedoLarge: 0.07, roughVar: 0.14, bump: 0.05, bumpMid: 0.35 },
  );
  // lámina redonda (como el cheddar fundido de la foto): sin esquinas cuadradas al desarmar
  const cheese = new Drape({
    domain: 'disc', resA: 190, resR: 24, radius: 2.0, outlineNoise: 0.045,
    drips: [
      { phi: 1.75, width: 0.15, len: 0.62, delay: 0.25 },
      { phi: 1.12, width: 0.1, len: 0.42, delay: 0.4 },
      { phi: 2.6, width: 0.12, len: 0.5, delay: 0.15 },
      { phi: 0.55, width: 0.11, len: 0.44, delay: 0.3 },
      { phi: 3.65, width: 0.1, len: 0.4, delay: 0.2 },
    ],
    support: (phi) => pattyRadius(phi) + 0.1, bend: 0.2, thickness: 0.09, material: cheeseMat, seed: 9,
  });
  cheese.update(0.0);
  const cheeseGroup = new THREE.Group();
  cheeseGroup.add(cheese.mesh);
  const dropGeo = dropletGeometry();
  const cheeseDrops = [0, 2].map((i) => {
    const m = new THREE.Mesh(dropGeo, cheeseMat);
    m.castShadow = true;
    cheeseGroup.add(m);
    return { mesh: m, i };
  });
  addLayer('cheese', cheeseGroup, { materials: [cheeseMat], drape: cheese, drops: cheeseDrops });
  await progress(0.42);

  const bacon = createBacon(renderer, detail);
  addLayer('bacon', bacon.group, { materials: bacon.materials, parts: bacon.parts });
  await progress(0.55);

  const pickles = createPickles(renderer, detail);
  addLayer('pickles', pickles.group, { materials: pickles.materials, parts: pickles.parts });
  await progress(0.64);

  const onion = createOnion(detail);
  addLayer('onion', onion.group, { materials: onion.materials, parts: onion.parts });
  await progress(0.7);

  const sauceMatT = sauceMaterial(detail);
  const sauceT = new Drape({
    domain: 'disc', resA: 220, resR: 26, radius: 1.7, outlineNoise: 0.11, outlineFreq: 1.3,
    drips: [
      { phi: 1.5, width: 0.09, len: 0.95 },
      { phi: 2.22, width: 0.1, len: 0.66, delay: 0.1 },
      { phi: 0.5, width: 0.08, len: 0.55, delay: 0.2 },
      { phi: 3.7, width: 0.1, len: 0.6 },
      { phi: 5.4, width: 0.09, len: 0.5 },
    ],
    support: () => 1.78, bend: 0.16, thickness: 0.07, material: sauceMatT, seed: 71, wobble: 0.028, wobbleFreq: 0.8,
  });
  sauceT.update(1.0);
  const sauceTGroup = new THREE.Group();
  sauceTGroup.add(sauceT.mesh);
  const sauceDrops = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(dropGeo, sauceMatT);
    m.castShadow = true;
    sauceTGroup.add(m);
    return { mesh: m, i };
  });
  // remolino de salsa: se ve al separarse la capa y se aplana al montar (no atraviesa el pan)
  const swirlPts = [];
  for (let i = 0; i <= 96; i++) {
    const k = i / 96, a = k * TAU * 2.7 + 0.4;
    const r = 0.16 + 1.3 * k + Math.sin(a * 3) * 0.07;
    swirlPts.push(new THREE.Vector3(Math.cos(a) * r, 0.03 + Math.sin(a * 5) * 0.01, Math.sin(a) * r));
  }
  const swirl = new THREE.Mesh(
    taperedTube(new THREE.CatmullRomCurve3(swirlPts), 360, 14, (u) => 0.1 * Math.pow(Math.sin(Math.PI * (u * 0.93 + 0.035)), 0.4), 0.66),
    sauceMatT,
  );
  swirl.castShadow = true; swirl.receiveShadow = true;
  sauceTGroup.add(swirl);
  addLayer('sauceTop', sauceTGroup, { materials: [sauceMatT], drape: sauceT, drops: sauceDrops, swirl });

  const top = createTopBun(renderer, detail);
  addLayer('topBun', top.group, { materials: top.materials });
  await progress(0.84);

  function placeDrops(layer, melt, scale) {
    const dr = layer.drape;
    for (const d of layer.drops) {
      const spec = dr.drips[d.i];
      const m = clamp((melt - (spec.delay || 0)) / (1 - (spec.delay || 0)));
      const s = scale * smooth(0.35, 1.0, m);
      d.mesh.visible = s > 0.01;
      if (!d.mesh.visible) continue;
      const tip = dr.tip(d.i, melt);
      d.mesh.position.set(tip.x * 0.995, tip.y - 0.05 * s, tip.z * 0.995);
      d.mesh.scale.set(0.085 * s, 0.11 * s * (1 + 0.5 * m), 0.085 * s);
    }
  }

  /** aplica el estado calculado por el director */
  function apply(S) {
    for (const name of LAYER_NAMES) {
      const l = layers[name];
      const s = S.layers[name];
      const def = LAYERS[name];
      l.group.visible = s.visible !== false;
      l.group.position.set(s.dx, def.y + def.ex * s.explode + s.dy, s.dz);
      l.group.rotation.set(s.rx, s.ry, s.rz);
      l.group.scale.set(s.sx, s.sy, s.sx);
      const ao = clamp(1 - s.explode * 1.6);
      for (const m of l.materials) if (m.userData.u && m.userData.u.uAOFloor.value < 1) m.userData.u.uAOAmt.value = ao;
    }
    layers.cheese.drape.update(S.cheeseMelt);
    placeDrops(layers.cheese, S.cheeseMelt, 1);
    layers.sauceTop.drape.update(S.sauceFlow);
    placeDrops(layers.sauceTop, S.sauceFlow, 0.95);
    const ks = smooth(0.03, 0.55, S.layers.sauceTop.explode);
    layers.sauceTop.swirl.visible = ks > 0.02;
    layers.sauceTop.swirl.scale.set(1, ks, 1);
    layers.sauceTop.swirl.rotation.y = S.time * 0.35 * ks;

    const kp = clamp(S.layers.pickles.explode);
    layers.pickles.parts.forEach((p, i) => {
      p.obj.position.set(p.home.x * (1 + kp * 0.14), p.home.y + Math.sin(i * 2.1 + S.time * 2.2) * 0.12 * kp, p.home.z * (1 + kp * 0.14));
      p.obj.rotation.set(p.rot.x + kp * (0.62 + 0.25 * Math.sin(S.time * 1.3 + i)), p.rot.y + S.pickleSpin * (i % 2 ? -1 : 1), p.rot.z + kp * 0.25 * Math.cos(S.time * 1.7 + i * 2));
    });
    const ko = clamp(S.layers.onion.explode);
    layers.onion.parts.forEach((p, i) => {
      p.obj.rotation.y = ko * Math.sin(S.time * 0.9 + i * 1.7) * 0.35 + S.onionSwirl * (i % 2 ? 1 : -1);
      p.obj.position.y = ko * (Math.sin(S.time * 2.1 + i * 1.9) * 0.12 + (i - 1.5) * 0.09);
    });
    const kl = clamp(S.layers.lettuce.explode);
    layers.lettuce.parts.forEach((p, i) => {
      p.obj.rotation.set(kl * 0.09 * Math.sin(S.time * 1.9 + i * 2), p.rot + kl * (i ? -1 : 1) * (S.time - 7) * 0.22, kl * 0.09 * Math.cos(S.time * 1.6 + i));
      p.obj.position.y = p.y + kl * (i * 0.22 + Math.sin(S.time * 2.4 + i * 1.4) * 0.06);
    });
    const kb = clamp(S.layers.bacon.explode);
    layers.bacon.parts.forEach((p, i) => {
      p.obj.position.set(p.home.x + S.baconSlide * (i === 1 ? -1 : 1) * 2.5 + kb * (i - 1) * 0.12, p.home.y + kb * (i * 0.16 - 0.16) + kb * 0.05 * Math.sin(S.time * 2 + i), p.home.z + S.baconSlide * (i === 2 ? 2 : 0));
      p.obj.rotation.y = p.rot + kb * Math.sin(S.time * 1.1 + i * 2) * 0.16;
      p.obj.rotation.x = kb * Math.sin(S.time * 1.4 + i) * 0.12;
    });
  }

  return { group: root, layers, apply, detail };
}
