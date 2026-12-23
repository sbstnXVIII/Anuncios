// Todo el texto y el diseño gráfico 2D, animado como función del tiempo.
import * as THREE from 'three';
import {
  textSprite, letterSprites, sparkleSprite, badgeSprite, ctaSprite, ribbonSprite, tickerSprite, blobSprite,
  snowDriftSprite, doodleSprite, captionSprite, labelSprite, lineSprite, dotSprite, drawSprite, santaHat, snowflakePath, star,
} from '../type/textkit.js';
import { clamp, lerp, tw, ease, mulberry32, smooth, TAU } from '../core/util.js';
import { CUE, W, H } from './cues.js';

const CREAM = [[0, '#fffdf4'], [1, '#f6e6c2']];

export function createTypography(back, front) {
  const rand = mulberry32(8);
  const F = { layer: front };
  const B = { layer: back };

  // ───────── ESCENA 1 ─────────
  const thisW = letterSprites('THIS', { family: 'Anton', size: 180, tracking: 14, fill: CREAM, extrude: 13, extrudeColor: '#0b3a17' }, { ...F, order: 10 });
  const xmasW = letterSprites('CHRISTMAS…', { family: 'Anton', size: 192, tracking: 2, fill: CREAM, extrude: 15, extrudeColor: '#8d0b16', gloss: true }, { ...F, order: 11 });
  const jitter = [...thisW.letters, ...xmasW.letters].map(() => (rand() - 0.5) * 0.6);
  const teaser = textSprite('SOMETHING MISCHIEVOUS IS COOKING', { family: 'Montserrat', weight: 800, size: 30, tracking: 5, fill: '#cfff72', shadow: { blur: 16, y: 4, color: 'rgba(0,0,0,0.9)' }, extrudeColor: 'rgba(0,0,0,0)' }, { ...F, order: 12 });

  // ───────── ESCENA 2 ─────────
  const naughty = letterSprites('NAUGHTY', { family: 'Shrikhand', size: 184, tracking: -2, fill: [[0, '#f6ffb8'], [0.55, '#c8f23e'], [1, '#78c115']], extrude: 20, extrudeColor: '#0a3612', gloss: true, shadow: { blur: 30, y: 14, color: 'rgba(0,0,0,0.55)' } }, { ...F, order: 20 });
  const never = textSprite('NEVER TASTED', { family: 'Anton', size: 146, tracking: 5, fill: CREAM, extrude: 11, extrudeColor: '#0a3612' }, { ...F, order: 21 });
  const soGood = textSprite('So good.', { family: 'Yellowtail', size: 280, fill: [[0, '#ff6b57'], [1, '#d10d1f']], stroke: '#fff4de', strokeWidth: 9, extrude: 12, extrudeColor: '#4a0308', ascent: 1.0, descent: 0.36 }, { ...F, order: 22 });

  // ───────── ESCENA 3 ─────────
  // velo inferior para que los rótulos se lean sobre los ingredientes
  const scrim = drawSprite(1080, 660, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 660);
    gr.addColorStop(0, 'rgba(2,20,9,0)'); gr.addColorStop(0.55, 'rgba(2,20,9,0.55)'); gr.addColorStop(1, 'rgba(1,12,5,0.82)');
    g.fillStyle = gr; g.fillRect(0, 0, 1080, 660);
  }, { ...F, order: 29 });
  const head1 = textSprite('EVERY LAYER IS', { family: 'Anton', size: 92, tracking: 4, fill: CREAM, extrude: 7, extrudeColor: '#062a10' }, { ...F, order: 30 });
  const head2 = textSprite('UP TO NO GOOD.', { family: 'Anton', size: 128, tracking: 2, fill: [[0, '#f0ff9e'], [1, '#9ad81e']], extrude: 10, extrudeColor: '#062a10' }, { ...F, order: 31 });
  const captions = [
    { c: captionSprite('flame-grilled', 'BEEF', { ...F, order: 32 }), a: CUE.focusPatty + 0.1, b: CUE.cheeseLift },
    { c: captionSprite('melting', 'CHEDDAR', { ...F, order: 33 }), a: CUE.cheeseLift + 0.15, b: CUE.focusBacon },
    { c: captionSprite('crispy', 'BACON', { ...F, order: 34 }), a: CUE.focusBacon + 0.05, b: CUE.focusPickles },
    { c: captionSprite('tangy & sweet', 'PICKLES + ONION', { ...F, order: 35 }), a: CUE.focusPickles + 0.03, b: CUE.wide },
  ];
  const labelDefs = [
    ['lettuce', 'CRISP|LETTUCE', -1], ['patty', 'FLAME-GRILLED|BEEF', 1], ['cheese', 'MELTING|CHEDDAR', -1],
    ['bacon', 'CRISPY|BACON', 1], ['onion', 'CARAMELIZED|ONION', -1], ['pickles', 'TANGY|PICKLES', 1], ['sauceTop', 'GREEN|SAUCE', -1],
  ];
  const labels = labelDefs.map(([layer, text, side], i) => ({
    layer, side, i,
    label: labelSprite(text, { ...F, order: 40 }),
    line: lineSprite({ ...F, order: 38 }),
    dot: dotSprite({ ...F, order: 39 }),
  }));

  // ───────── ESCENA 4 ─────────
  const stacked1 = textSprite('STACKED WITH', { family: 'Anton', size: 100, tracking: 10, fill: CREAM, extrude: 8, extrudeColor: '#062a10' }, { ...F, order: 45 });
  const stacked2 = textSprite('MISCHIEF', { family: 'Shrikhand', size: 164, fill: [[0, '#f6ffb8'], [0.6, '#bfee35'], [1, '#6fb712']], extrude: 17, extrudeColor: '#072d0e', gloss: true }, { ...F, order: 46 });
  const tickA = tickerSprite('#b30f1f', '#fff3da', '#ffd36a', { ...B, order: 5 });
  const tickB = tickerSprite('#14652a', '#efffb0', '#fff3da', { ...B, order: 4 });

  // ───────── ESCENA 5 ─────────
  const blobTL = blobSprite(1, { ...B, order: 10 });
  const blobBR = blobSprite(2, { ...B, order: 11 });
  const blobML = blobSprite(3, { ...B, order: 9 });
  const flakes = [0, 1, 2, 3, 4].map(() => drawSprite(200, 200, (g) => {
    g.translate(100, 100); g.strokeStyle = 'rgba(255,240,230,0.9)'; snowflakePath(g, 88, 6);
  }, { ...B, order: 8 }));
  const flakePos = [[150, 640, 0.9], [940, 560, 0.65], [110, 1260, 0.55], [990, 1050, 0.8], [820, 180, 0.5]];
  const drift = snowDriftSprite({ ...B, order: 20 });
  const the = textSprite('THE', { family: 'Montserrat', weight: 800, size: 48, tracking: 22, fill: '#fff4de', extrudeColor: 'rgba(60,0,0,0.5)', extrude: 4 }, { ...F, order: 50 });
  const theStars = [0, 1].map(() => drawSprite(160, 40, (g) => {
    g.fillStyle = '#ffd36a'; star(g, 140, 20, 16); star(g, 100, 20, 9);
    g.fillRect(0, 18, 80, 4);
  }, { ...F, order: 50 }));
  const grinch = letterSprites('GRINCH', {
    family: 'Luckiest Guy', size: 262, tracking: 2, fill: [[0, '#eaff6e'], [0.5, '#a8dd25'], [1, '#4f9b12']],
    stroke: '#fff4de', strokeWidth: 9, extrude: 22, extrudeColor: '#0b3b13', snow: true, gloss: true,
    ascent: 1.0, descent: 0.18, shadow: { blur: 32, y: 16, color: 'rgba(40,0,0,0.55)' },
  }, { ...F, order: 51 });
  const hat = drawSprite(240, 190, (g) => santaHat(g, 112, 120, 128), { ...F, order: 60 });
  const burgerRibbon = ribbonSprite('BURGER', { ...F, order: 55 });
  const tag1 = textSprite('THE MOST UNEXPECTED', { family: 'Anton', size: 72, tracking: 6, fill: CREAM, extrude: 6, extrudeColor: '#4a0308' }, { ...F, order: 56 });
  const tag2 = textSprite('CHRISTMAS BITE.', { family: 'Anton', size: 122, tracking: 3, fill: [[0, '#fff1bd'], [0.55, '#ffd159'], [1, '#f0a224']], extrude: 10, extrudeColor: '#4a0308', gloss: true }, { ...F, order: 57 });
  const cta = ctaSprite({ ...F, order: 62 });
  const badge = badgeSprite({ ...F, order: 61 });
  const doodles = [
    { s: doodleSprite(0, { ...F, order: 49 }), x: 122, y: 704, r: -0.75, k: 0.8, t: 19.4 },
    { s: doodleSprite(1, { ...B, order: 22 }), x: 960, y: 700, r: -0.5, k: 0.85, t: 19.7 },
    { s: doodleSprite(1, { ...B, order: 22 }), x: 90, y: 1440, r: 0.5, k: 0.8, t: 20.0 },
    { s: doodleSprite(0, { ...B, order: 22 }), x: 975, y: 1180, r: 1.2, k: 0.7, t: 20.3 },
    { s: doodleSprite(2, { ...F, order: 49 }), x: 956, y: 168, r: 0.2, k: 0.45, t: 19.6 },
    { s: doodleSprite(2, { ...F, order: 49 }), x: 116, y: 470, r: -0.3, k: 0.36, t: 19.9 },
  ];

  // destellos
  const sparkles = Array.from({ length: 26 }, (_, i) => ({
    s: sparkleSprite(90, i % 3 === 0 ? '#ffe9a0' : i % 3 === 1 ? '#e8ffb0' : '#ffffff', { ...F, order: 70 }),
    x: 0, y: 0, ph: rand() * 10, sp: 0.7 + rand() * 0.8, k: 0.35 + rand() * 0.65, seed: i,
  }));
  const sparkleZones = [
    // [t0, t1, x0, x1, y0, y1, n]
    { a: 1.55, b: 3.0, box: [200, 880, 920, 1420], n: 8, o: 0.8 },
    { a: 3.0, b: 6.9, box: [100, 980, 560, 1420], n: 10, o: 0.9 },
    { a: 4.6, b: 6.7, box: [120, 960, 240, 420], n: 5, o: 1.0 },
    { a: 7.0, b: 13.0, box: [110, 970, 420, 1450], n: 14, o: 0.75 },
    { a: 17.0, b: 18.5, box: [80, 1000, 450, 1500], n: 26, o: 1.0 },
    { a: 18.8, b: 1e9, box: [60, 1020, 130, 1430], n: 18, o: 0.9 },
  ];

  const P = new THREE.Vector3();
  function project(v, camera) {
    P.copy(v).project(camera);
    return [(P.x * 0.5 + 0.5) * W, (0.5 - P.y * 0.5) * H];
  }

  function update(t, ctx) {
    // ── Escena 1 ──
    const s1 = t < 3.02;
    const drawWord = (word, y, start, j0) => {
      word.letters.forEach((l, k) => {
        if (!s1) { l.sprite.hide(); return; }
        const t0 = start + l.index * 0.042;
        const p = clamp((t - t0) / 0.42);
        const e = ease('expo.out', p);
        const q = tw(t, CUE.textExit + l.index * 0.01, 0.3, 'power3.in');
        const s = lerp(3.4, 1, e) * (1 + q * 2.6) * (1 + 0.035 * Math.max(0, t - t0 - 0.4));
        const x = 540 + l.x * (1 + q * 1.7) + l.sprite.cx;
        const yy = y - l.sprite.cy + (1 - ease('back.out(2)', p)) * -90 + q * (y - 700) * 1.6;
        l.sprite.set(x, yy, { s, rot: jitter[j0 + k] * (1 - e), o: clamp(p * 3.5) * (1 - q), flash: (1 - clamp((t - t0 - 0.12) / 0.3)) * 0.7 * (p > 0.2 ? 1 : 0) });
      });
    };
    drawWord(thisW, 520, CUE.wordThis, 0);
    drawWord(xmasW, 752, CUE.wordChristmas, thisW.letters.length);
    {
      const p = tw(t, 1.85, 0.5, 'power2.out'), q = tw(t, CUE.textExit, 0.25, 'power2.in');
      teaser.set(540, 900 + (1 - p) * 30, { o: s1 ? p * (1 - q) : 0, reveal: p });
    }

    // ── Escena 2 ──
    const out2 = tw(t, CUE.s2Out, 0.3, 'power3.in');
    const s2 = t >= CUE.naughty - 0.05 && t < 7.05;
    naughty.letters.forEach((l, k) => {
      if (!s2) { l.sprite.hide(); return; }
      const t0 = CUE.naughty + l.index * 0.055;
      const p = clamp((t - t0) / 0.8);
      const e = ease('elastic.out(1, 0.55)', p);
      const wave = Math.sin((t - t0) * 3.2 - k * 0.5) * 5 * clamp((t - t0 - 0.6) * 2);
      l.sprite.set(540 + l.x * (1 + out2 * 0.5) + l.sprite.cx, 318 - l.sprite.cy + (1 - e) * 120 + wave - out2 * 420, {
        s: e, rot: (1 - e) * (k % 2 ? 0.35 : -0.35), o: clamp(p * 5) * (1 - out2), shine: -1,
      });
    });
    {
      const p = tw(t, CUE.never, 0.45, 'expo.out');
      never.set(540 + never.cx, 494 - never.cy - out2 * 380, {
        s: lerp(2.1, 1, p) * (1 + 0.02 * Math.max(0, t - CUE.never - 0.5)), o: t >= CUE.never && s2 ? clamp((t - CUE.never) * 9) * (1 - out2) : 0,
        flash: 1 - tw(t, CUE.never + 0.08, 0.35, 'power1.out'), shine: tw(t, 5.9, 0.7, 'sine.inOut') * 2.4 - 0.7,
      });
      const q = tw(t, CUE.soGood, 0.55, 'power2.out');
      soGood.set(548 + soGood.cx, 1612 - soGood.cy + out2 * 380, {
        s: lerp(1.25, 1, ease('back.out(2.2)', (t - CUE.soGood) / 0.6)), rot: -0.07, o: t >= CUE.soGood && s2 ? 1 - out2 : 0,
        reveal: q, shine: tw(t, 6.05, 0.6, 'sine.inOut') * 2.4 - 0.7,
      });
    }

    // ── Escena 3 ──
    {
      const p = tw(t, CUE.header, 0.4, 'expo.out'), q = tw(t, CUE.focusPatty - 0.1, 0.25, 'power3.in');
      const p2 = tw(t, CUE.header + 0.12, 0.45, 'expo.out');
      const on = t >= CUE.header && t < CUE.focusPatty + 0.2;
      head1.set(540 + head1.cx - (1 - p) * 500 - q * 900, 176 - head1.cy, { o: on ? p * (1 - q) : 0 });
      head2.set(540 + head2.cx + (1 - p2) * 500 + q * 900, 300 - head2.cy, { o: on && t > CUE.header + 0.12 ? p2 * (1 - q) : 0, flash: 1 - tw(t, CUE.header + 0.2, 0.3) });
    }
    for (const { c, a, b } of captions) {
      const on = t >= a - 0.01 && t < b + 0.12;
      const p = tw(t, a, 0.32, 'expo.out'), p2 = tw(t, a + 0.08, 0.42, 'back.out(1.7)'), q = tw(t, b - 0.12, 0.2, 'power3.in');
      c.big.set(540 + c.big.cx - q * 700, 1698 - c.big.cy + (1 - p) * 90, { o: on ? clamp((t - a) * 8) * (1 - q) : 0, sx: lerp(1.35, 1, p), sy: lerp(0.6, 1, p), shine: tw(t, a + 0.25, 0.6, 'sine.inOut') * 2.4 - 0.7 });
      c.script.set(540 + c.script.cx + q * 700 - 40, 1526 - c.script.cy, { o: on && t > a + 0.08 ? (1 - q) : 0, reveal: p2, rot: -0.09 });
    }
    // etiquetas en el plano general
    const lab = t >= CUE.wide && t < CUE.rebuild + 0.55;
    labels.forEach((L) => {
      if (!lab) { L.label.hide(); L.line.hide(); L.dot.hide(); return; }
      const t0 = CUE.wide + 0.06 + L.i * 0.05;
      const p = tw(t, t0, 0.3, 'power3.out');
      const q = tw(t, CUE.rebuild + 0.2, 0.3, 'power2.in');
      const layer = ctx.burger.layers[L.layer];
      const v = layer.group.getWorldPosition(new THREE.Vector3());
      v.x += L.side * 1.75;
      v.y += L.layer === 'patty' ? 0.3 : L.layer === 'sauceTop' ? -0.05 : L.layer === 'onion' ? 0.05 : 0;
      const [ax, ay] = project(v, ctx.camera);
      const tx = L.side < 0 ? 36 + L.label.textW / 2 : W - 36 - L.label.textW / 2;
      const lineEnd = L.side < 0 ? tx + L.label.textW / 2 + 14 : tx - L.label.textW / 2 - 14;
      const len = Math.max(0, Math.abs(ax - lineEnd)) * p;
      L.line.set(ax + (L.side < 0 ? -len / 2 : len / 2), ay, { sx: len / 64, sy: 1, o: p * (1 - q) });
      L.dot.set(ax, ay, { s: ease('back.out(3)', p), o: clamp(p * 3) * (1 - q) });
      L.label.set(tx + L.side * (1 - p) * 60, ay, { o: p * (1 - q) });
    });

    {
      const so = smooth(CUE.focusPatty - 0.1, CUE.focusPatty + 0.3, t) * (1 - smooth(CUE.wide - 0.15, CUE.wide + 0.2, t));
      scrim.set(540, 1920 - 330, { o: so });
    }

    // ── Escena 4 ──
    {
      const on = t >= 13.3 && t < 17.25;
      const p = tw(t, 13.35, 0.5, 'expo.out'), p2 = tw(t, 13.55, 0.7, 'elastic.out(1, 0.6)');
      const q = tw(t, CUE.bunRise + 0.05, 0.26, 'power3.in'); // despeja antes de la caída del pan
      stacked1.set(540 + stacked1.cx, 140 - stacked1.cy - (1 - p) * 250 - q * 300, { o: on ? p * (1 - q) : 0, s: 1 + q * 0.6 });
      stacked2.set(540 + stacked2.cx, 268 - stacked2.cy, { o: on && t > 13.55 ? (1 - q) : 0, s: p2 * (1 + q * 1.2), rot: -0.03 + Math.sin(t * 3) * 0.012 });
      const pa = tw(t, 13.2, 0.55, 'expo.out'), qa = tw(t, 16.42, 0.35, 'power2.in');
      const onT = t >= 13.2 && t < 17.0;
      tickA.material.uniforms.uOffset.value.x = (t * 0.07) % 1;
      tickB.material.uniforms.uOffset.value.x = -(t * 0.06) % 1;
      tickA.set(540 + (1 - pa) * 1600, 606 - qa * 500, { rot: -0.12, o: onT ? 1 - qa : 0 });
      tickB.set(540 - (1 - pa) * 1600, 1395 + qa * 500, { rot: 0.1, o: onT ? 1 - qa : 0 });
    }

    // ── Escena 5 ──
    const s5 = t >= CUE.festive;
    const inB = (a, d = 0.8, e = 'back.out(1.4)') => tw(t, a, d, e);
    {
      const p = inB(18.25), p2 = inB(18.38), p3 = inB(18.5);
      const drift_ = Math.sin(t * 0.7) * 6;
      blobTL.set(-40 - (1 - p) * 420, 40 - (1 - p) * 420 + drift_, { o: s5 && t > 18.25 ? 1 : 0, rot: 0.2 + t * 0.01 });
      blobBR.set(1140 + (1 - p2) * 420, 1150 + drift_ * -1, { o: s5 && t > 18.38 ? 1 : 0, rot: -0.4 - t * 0.012, s: 0.78 });
      blobML.set(-110 - (1 - p3) * 420, 1180 + drift_, { o: s5 && t > 18.5 ? 1 : 0, rot: 1.9 + t * 0.008, s: 0.62 });
      flakes.forEach((f, i) => {
        const [x, y, k] = flakePos[i];
        const a = 18.5 + i * 0.12;
        f.set(x, y + Math.sin(t * 1.1 + i) * 10, { s: k * inB(a, 0.9), rot: t * (i % 2 ? 0.25 : -0.2), o: s5 && t > a ? 0.22 : 0 });
      });
      const pd = tw(t, 18.35, 0.9, 'power3.out');
      drift.set(540, 1800 + (1 - pd) * 360, { o: s5 && t > 18.35 ? 1 : 0 });
    }
    // GRINCH
    let gPos = null;
    grinch.letters.forEach((l, k) => {
      if (t < CUE.title) { l.sprite.hide(); return; }
      const t0 = CUE.title + l.index * 0.06;
      const p = clamp((t - t0) / 0.55);
      const drop = ease('bounce.out', p);
      const e = ease('power3.out', p);
      const bob = Math.sin(t * 2.4 + k * 0.8) * 3 * clamp(t - t0 - 0.6);
      const x = 540 + l.x + l.sprite.cx;
      const y = 334 - l.sprite.cy - (1 - drop) * 260 + bob;
      const landing = Math.exp(-Math.max(0, t - t0 - 0.2) * 9) * Math.sin(Math.max(0, t - t0 - 0.2) * 30) * 0.12 * (t - t0 > 0.2 ? 1 : 0);
      l.sprite.set(x, y, {
        sx: lerp(1.5, 1, e) * (1 + landing), sy: lerp(1.5, 1, e) * (1 - landing), o: t >= t0 ? clamp(p * 6) : 0,
        flash: 1 - clamp((t - t0 - 0.15) / 0.3), rot: (1 - e) * (k % 2 ? 0.2 : -0.2),
        shine: tw(t, 20.9 + k * 0.06, 0.55, 'sine.inOut') * 2.4 - 0.7 + (t > 23 ? tw(t, 23.0 + k * 0.05, 0.55, 'sine.inOut') * 2.4 : 0),
      });
      if (k === 0) gPos = [x, y];
    });
    {
      const p = tw(t, CUE.the, 0.45, 'expo.out');
      const on = t >= CUE.the;
      the.set(540 + the.cx + 8, 142 - the.cy - (1 - p) * 60, { o: on ? p : 0, s: lerp(1.4, 1, p) });
      theStars[0].set(350 - (1 - p) * 200, 142, { o: on ? p : 0, sx: 1, sy: 1 });
      theStars[1].set(730 + (1 - p) * 200, 142, { o: on ? p : 0, sx: -1, sy: 1 });
      const q = tw(t, CUE.burgerWord, 0.7, 'elastic.out(1, 0.65)');
      burgerRibbon.set(540, 520, { sx: q, sy: lerp(0.3, 1, q), o: t >= CUE.burgerWord ? clamp((t - CUE.burgerWord) * 8) : 0, shine: tw(t, 21.3, 0.8, 'sine.inOut') * 2.4 - 0.7 });
      // gorro sobre la G
      const h = tw(t, CUE.hat, 0.6, 'bounce.out');
      const wob = Math.exp(-Math.max(0, t - CUE.hat - 0.4) * 4) * Math.sin((t - CUE.hat) * 16) * 0.12;
      if (gPos) hat.set(gPos[0] + 8, gPos[1] - 102 - (1 - h) * 420, { rot: -0.22 + wob, o: t >= CUE.hat ? clamp((t - CUE.hat) * 8) : 0, s: 1.04 });
      else hat.hide();
    }
    {
      const p1 = tw(t, CUE.tagline1, 0.55, 'power3.out'), p2 = tw(t, CUE.tagline2, 0.6, 'back.out(2)');
      tag1.set(540 + tag1.cx, 1498 - tag1.cy + (1 - p1) * 40, { o: t >= CUE.tagline1 ? p1 : 0, reveal: p1 });
      tag2.set(540 + tag2.cx, 1612 - tag2.cy, { o: t >= CUE.tagline2 ? clamp((t - CUE.tagline2) * 8) : 0, s: lerp(1.32, 1, p2), flash: 1 - tw(t, CUE.tagline2 + 0.1, 0.4), shine: tw(t, 21.45, 0.7, 'sine.inOut') * 2.4 - 0.7 + (t > 23.2 ? tw(t, 23.25, 0.7, 'sine.inOut') * 2.4 : 0) });
      const c = tw(t, CUE.cta, 0.85, 'elastic.out(1, 0.5)');
      const beat = t > CUE.cta + 1 ? Math.pow(Math.max(0, Math.cos((t - 23.0) * Math.PI * 2)), 6) * 0.045 : 0;
      cta.set(540, 1772, { s: c * (1 + beat), o: t >= CUE.cta ? clamp((t - CUE.cta) * 8) : 0, shine: (((t - CUE.cta - 0.6) % 1.6) / 0.8) * 1.6 - 0.3 });
      const b = tw(t, CUE.badge, 0.3, 'power4.in');
      const bb = Math.exp(-Math.max(0, t - CUE.badge - 0.3) * 8) * Math.sin(Math.max(0, t - CUE.badge - 0.3) * 30) * 0.08;
      badge.set(918, 1318, { s: lerp(2.6, 0.86, b) * (1 + bb), rot: lerp(-1.1, 0.2, b) + Math.sin(t * 1.5) * 0.03, o: t >= CUE.badge ? clamp((t - CUE.badge) * 7) : 0 });
    }
    for (const d of doodles) {
      const p = tw(t, d.t, 0.5, 'back.out(2.5)');
      const wig = Math.sin(Math.floor(t * 6) * 2.3 + d.x) * 0.06;
      d.s.set(d.x, d.y, { s: d.k * p, rot: d.r + wig, o: t >= d.t ? 1 : 0 });
    }

    // destellos
    const zone = sparkleZones.find((z) => t >= z.a && t < z.b);
    sparkles.forEach((sp, i) => {
      let visible = false;
      if (zone && i < zone.n) {
        const cyc = (t * sp.sp + sp.ph);
        const n = Math.floor(cyc), f = cyc - n;
        const r = mulberry32(sp.seed * 7919 + n * 104729);
        const x = lerp(zone.box[0], zone.box[1], r());
        const y = lerp(zone.box[2], zone.box[3], r());
        const a = Math.pow(Math.sin(Math.PI * f), 4);
        const fade = smooth(zone.a, zone.a + 0.3, t) * (1 - smooth(zone.b - 0.3, zone.b, t));
        sp.s.set(x, y, { s: sp.k * (0.4 + a * 0.8), rot: f * 1.2, o: a * zone.o * fade });
        visible = true;
      }
      if (!visible) sp.s.hide();
    });
  }

  return { update };
}
