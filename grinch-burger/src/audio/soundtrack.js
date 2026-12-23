// Banda sonora original: música (120 BPM) + efectos sincronizados con CUE.
// Se sintetiza con Web Audio en tramos paralelos y se mezcla con reverb y compresor propios.
import { CUE, DURATION } from '../show/cues.js';
import { mulberry32 } from '../core/util.js';
import { createKit, hz } from './synth.js';

const ch = (...n) => n.map(hz);
const CHUNK = 3.2, TAIL = 4.2;

export async function renderSoundtrack(sampleRate = 44100) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const total = Math.ceil((DURATION + 0.6) * sampleRate);
  const mix = [0, 1, 2, 3].map(() => new Float32Array(total)); // directo L/R, envío L/R
  const jobs = [];
  let host = null;
  for (let i = 0; i * CHUNK < DURATION; i++) {
    const offset = i * CHUNK;
    const start = Math.round(offset * sampleRate);
    const ac = new Offline(4, Math.min(total - start, Math.ceil((CHUNK + TAIL) * sampleRate)), sampleRate);
    host = ac;
    arrange(createKit(ac, { offset, from: offset, to: offset + CHUNK >= DURATION ? Infinity : offset + CHUNK }));
    jobs.push(ac.startRendering().then((buf) => {
      for (let c = 0; c < 4; c++) {
        const src = buf.getChannelData(c), dst = mix[c];
        for (let j = 0; j < src.length; j++) dst[start + j] += src[j];
      }
    }));
  }
  await Promise.all(jobs);
  const [L, R, sL, sR] = mix;
  addReverb(sL, L, sampleRate, 0);
  addReverb(sR, R, sampleRate, 23);
  // ecualización de bus: menos subgrave y más presencia para altavoces de móvil
  for (const d of [L, R]) {
    biquad(d, sampleRate, 'lowshelf', 110, -5.5);
    biquad(d, sampleRate, 'peak', 2600, 3, 0.7);
    biquad(d, sampleRate, 'highshelf', 7500, 2);
  }
  compress(L, R, sampleRate);
  finalize(L, R);
  const out = host.createBuffer(2, total, sampleRate);
  out.getChannelData(0).set(L);
  out.getChannelData(1).set(R);
  return out;
}

/** reverb tipo Schroeder/Freeverb: 8 peines + 4 pasa-todo */
function addReverb(input, output, sr, spread) {
  const k = sr / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({ b: new Float32Array(Math.round((n + spread) * k)), i: 0, lp: 0 }));
  const alls = [556, 441, 341, 225].map((n) => ({ b: new Float32Array(Math.round((n + spread) * k)), i: 0 }));
  for (let n = 0; n < input.length; n++) {
    const x = input[n] * 0.022;
    let y = 0;
    for (const c of combs) {
      const d = c.b[c.i];
      c.lp = d * 0.72 + c.lp * 0.28;
      c.b[c.i] = x + c.lp * 0.82;
      if (++c.i === c.b.length) c.i = 0;
      y += d;
    }
    for (const a of alls) {
      const d = a.b[a.i];
      a.b[a.i] = y + d * 0.5;
      if (++a.i === a.b.length) a.i = 0;
      y = d - y;
    }
    output[n] += y * 1.6;
  }
}

/** filtro biquad (RBJ) sobre un canal */
function biquad(d, sr, type, f, gainDb, q = 0.707) {
  const A = 10 ** (gainDb / 40), w = (2 * Math.PI * f) / sr, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'peak') {
    b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
  } else {
    const s = type === 'lowshelf' ? 1 : -1, k = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 - s * (A - 1) * cos + k); b1 = 2 * s * A * (A - 1 - s * (A + 1) * cos); b2 = A * (A + 1 - s * (A - 1) * cos - k);
    a0 = A + 1 + s * (A - 1) * cos + k; a1 = -2 * s * (A - 1 + s * (A + 1) * cos); a2 = A + 1 + s * (A - 1) * cos - k;
  }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    d[i] = y;
  }
}

/** compresor de bus (ataque 6 ms, relajación 200 ms, codo suave) */
function compress(L, R, sr) {
  const thr = -15, ratio = 3, knee = 8;
  const atk = Math.exp(-1 / (sr * 0.006)), rel = Math.exp(-1 / (sr * 0.2));
  let env = 0, g = 1;
  for (let i = 0; i < L.length; i++) {
    const x = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    env = x + (x > env ? atk : rel) * (env - x);
    if ((i & 15) === 0) {
      const over = 20 * Math.log10(env + 1e-9) - thr;
      const cut = over > knee / 2 ? over : over > -knee / 2 ? (over + knee / 2) ** 2 / (2 * knee) : 0;
      g = 10 ** ((-cut * (1 - 1 / ratio)) / 20);
    }
    L[i] *= g; R[i] *= g;
  }
}

/** normalización suave: sonoridad alta sin recorte duro */
function finalize(L, R) {
  const sample = [];
  for (let i = 0; i < L.length; i += 23) sample.push(Math.abs(L[i]));
  sample.sort((a, b) => a - b);
  const ref = sample[Math.floor(sample.length * 0.995)] || 0.5;
  const g = 0.64 / Math.max(0.02, ref);
  const knee = 0.66, top = 0.93;
  for (const d of [L, R]) {
    for (let i = 0; i < d.length; i++) {
      let x = d[i] * g;
      const a = Math.abs(x);
      if (a > knee) x = Math.sign(x) * (knee + (top - knee) * Math.tanh((a - knee) / (top - knee)));
      d[i] = x;
    }
  }
}

function arrange(k) {
  const {
    kick, clap, snare, hat, sleigh, taiko, crash, bass, drone, stab, pad, bell, marimba, pluck,
    reverseCym, riser, whoosh, impact, textHit, sparkle, shimmer, bubble, squelch, pour, splat, sizzle,
    crunch, spin, thud, pop, boing, stamp, music, drums, master, automate,
  } = k;
  const duck = k.duck;
  const rand = mulberry32(99); // misma secuencia en todos los tramos

  const mel = (t, n, v = 0.1, d = 0.7, pan = 0) => bell(t, hz(n), v, d, pan, 0.35, duck);
  const sleighRun = (t0, t1, step, v0, v1) => {
    let i = 0;
    for (let t = t0; t < t1 - 0.01; t += step, i++) sleigh(t, (v0 + (v1 - v0) * ((t - t0) / (t1 - t0))) * (i % 2 ? 1.25 : 0.8));
  };
  const hats = (t0, t1, step, v) => {
    let i = 0;
    for (let t = t0; t < t1 - 0.01; t += step, i++) hat(t, v * [0.9, 0.45, 0.7, 0.45][i % 4]);
  };
  const roll = (t0, t1, v0, v1) => {
    let t = t0, step = 0.125;
    while (t < t1) {
      snare(t, v0 + (v1 - v0) * ((t - t0) / (t1 - t0)));
      step = Math.max(0.036, step * 0.9);
      t += step;
    }
  };

  // ═════════ ESCENA 1 · misterio (0 – 3 s) ═════════
  drone(0, 2.98, hz('D2'), 0.17);
  pad(0.02, ch('D3', 'A3'), 2.9, 0.016, 160, 900);
  pad(1.0, ch('F3', 'E4'), 1.85, 0.012, 300, 1700);
  whoosh(CUE.lightSweep - 0.12, 1.15, 0.2, -0.95, 0.95, 220, 2600);
  shimmer(CUE.lightSweep + 0.05, 0.9, 0.14);
  // campanitas traviesas
  [[0.75, 'A5'], [1.0, 'D6'], [1.375, 'C#6'], [1.5, 'D6'], [2.0, 'A#5'], [2.375, 'A5'], [2.625, 'F5']]
    .forEach(([t, n], i) => bell(t, hz(n), 0.085, 0.8, i % 2 ? 0.35 : -0.35, 0.55, music));
  // bajo en pizzicato, de puntillas
  [[1.0, 'D2'], [1.5, 'F2'], [2.0, 'G2'], [2.25, 'G#2'], [2.5, 'A2'], [2.75, 'A2']]
    .forEach(([t, n]) => { pluck(t, hz(n), 0.3); pluck(t, hz(n) * 2, 0.1); });
  kick(1.0, 0.45); kick(2.0, 0.55);
  sleighRun(1.5, 2.75, 0.25, 0.05, 0.2);

  // texto “THIS CHRISTMAS…”
  whoosh(CUE.wordThis - 0.26, 0.36, 0.22, -0.6, 0.2, 400, 3600);
  textHit(CUE.wordThis + 0.05, 0.6, 73);
  whoosh(CUE.wordChristmas - 0.26, 0.42, 0.3, 0.7, -0.2, 350, 4200);
  textHit(CUE.wordChristmas + 0.08, 0.95, 98);
  impact(CUE.wordChristmas + 0.08, 0.35);
  sparkle(CUE.wordChristmas + 0.12, 7, 0.45, 0.05);
  // silueta entre humo
  taiko(CUE.silhouette, 55, 0.4);
  squelch(CUE.silhouette + 0.1, 0.25, 0.25);
  riser(CUE.riser, 2.97, 0.2);
  roll(2.25, 2.94, 0.12, 0.6);
  reverseCym(2.985, 1.1, 0.34);
  whoosh(CUE.textExit - 0.04, 0.4, 0.34, 0.6, -0.6, 300, 4800);

  // ═════════ ESCENA 2 · revelación (3 – 7 s) ═════════
  impact(CUE.reveal, 0.9, true);
  crash(CUE.reveal, 0.85, 1.9);
  taiko(CUE.reveal, 73, 0.65);
  stab(CUE.reveal, ch('D3', 'A3', 'D4', 'F4', 'A4'), 0.55, 0.028, 4600);
  pad(3.0, ch('D3', 'F3', 'A3', 'D4'), 1.9, 0.011, 900, 2600);
  pad(5.0, ch('A#2', 'F3', 'A#3', 'D4'), 0.9, 0.012, 900, 2400);
  pad(6.0, ch('C3', 'G3', 'C4', 'E4'), 0.9, 0.012, 900, 3200);
  for (const s of [3, 5]) {
    kick(s, 1); kick(s + 0.75, 0.6); kick(s + 1.0, 0.95); kick(s + 1.75, 0.5);
    clap(s + 0.5, 0.75); clap(s + 1.5, 0.8);
  }
  hats(3.25, 6.75, 0.125, 0.55);
  sleighRun(3.0, 6.75, 0.25, 0.17, 0.2);
  // bajo
  [[3.0, 'D2', 0.3], [3.5, 'D2', 0.14], [3.75, 'D3', 0.14], [4.0, 'D2', 0.3], [4.5, 'A1', 0.2], [4.75, 'C2', 0.2],
    [5.0, 'A#1', 0.3], [5.5, 'A#1', 0.14], [5.75, 'A#2', 0.14], [6.0, 'C2', 0.3], [6.5, 'C3', 0.12], [6.75, 'C#2', 0.18]]
    .forEach(([t, n, d]) => bass(t, hz(n), d, 0.9));
  // tema (campanas)
  [[3.0, 'A5'], [3.25, 'F5'], [3.5, 'D5'], [4.0, 'E5'], [4.25, 'F5'], [4.5, 'A5'], [4.75, 'G5'],
    [5.0, 'F5'], [5.25, 'D5'], [5.5, 'A#5'], [6.0, 'E5'], [6.25, 'G5'], [6.5, 'C6'], [6.75, 'C#6']]
    .forEach(([t, n], i) => mel(t, n, 0.1, 0.65, i % 2 ? 0.2 : -0.2));
  // destello verde y partículas
  whoosh(CUE.greenSweep, 1.2, 0.18, -0.9, 0.9, 900, 5200);
  shimmer(CUE.greenSweep + 0.15, 1.1, 0.12);
  sparkle(3.1, 10, 0.8, 0.045);
  sparkle(4.5, 9, 2.0, 0.028);
  // queso que se derrite y carne a la parrilla
  sizzle(3.1, 6.9, 0.13);
  squelch(CUE.meltStart + 0.05, 0.5, 0.55);
  squelch(4.9, 0.45, 0.4);
  for (let i = 0; i < 22; i++) bubble(CUE.meltStart + rand() * 3.0, 150 + rand() * 330, 0.04 + rand() * 0.05, rand() * 1.2 - 0.6);
  // textos
  textHit(CUE.naughty + 0.05, 0.75, 87);
  stab(CUE.naughty, ch('F4', 'A4', 'D5'), 0.2, 0.022, 4000);
  textHit(CUE.never + 0.04, 0.95, 73);
  impact(CUE.never + 0.04, 0.4);
  stab(CUE.never, ch('D4', 'F4', 'A#4'), 0.25, 0.024, 4200);
  ['A#5', 'D6', 'F6', 'A#6'].forEach((n, i) => bell(CUE.soGood + 0.04 + i * 0.07, hz(n), 0.11 - i * 0.012, 0.9, -0.4 + i * 0.27, 0.6));
  textHit(CUE.soGood + 0.05, 0.55, 116);
  stab(6.0, ch('E4', 'G4', 'C5'), 0.18, 0.022, 4000);
  stab(6.5, ch('E4', 'G4', 'C5'), 0.14, 0.02, 4400);
  whoosh(CUE.s2Out - 0.12, 0.55, 0.42, -0.8, 0.8, 250, 5200);
  reverseCym(6.99, 0.65, 0.22);

  // ═════════ ESCENA 3 · ingredientes (7 – 13 s) ═════════
  impact(CUE.explode, 0.7);
  crash(CUE.explode, 0.45, 1.0);
  splat(CUE.explode + 0.03, 0.62);
  crunch(CUE.explode + 0.08, 0.35, 0.85);
  const sep = ['D5', 'F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'G6', 'A6'];
  [7.0, 7.05, 7.1, 7.14, 7.19, 7.23, 7.28, 7.33, 7.4].forEach((t, i) => pop(t + 0.05, hz(sep[i]) * 0.5, 0.11, (i % 2 ? 1 : -1) * 0.45));
  textHit(CUE.header + 0.03, 0.6, 87);
  textHit(CUE.header + 0.17, 0.75, 110);

  pad(7.0, ch('G3', 'A#3', 'D4'), 1.85, 0.01, 600, 1500);
  pad(9.0, ch('A#3', 'D4', 'F4'), 1.85, 0.01, 600, 1600);
  pad(11.0, ch('A3', 'C#4', 'G4'), 1.85, 0.011, 600, 2800);
  for (const s of [7, 9, 11]) {
    kick(s, 0.75); kick(s + 1.0, 0.65);
    if (s > 7) kick(s + 1.75, 0.4);
    snare(s + 0.5, 0.3); snare(s + 1.5, 0.34);
  }
  hats(7.5, 12.75, 0.25, 0.5);
  sleighRun(7.5, 12.75, 0.5, 0.12, 0.14);
  [[7.0, 'G1'], [7.75, 'G2'], [8.0, 'G1'], [8.5, 'A#1'], [8.75, 'D2'],
    [9.0, 'A#1'], [9.75, 'A#2'], [10.0, 'A#1'], [10.5, 'D2'], [10.75, 'F2'],
    [11.0, 'A1'], [11.75, 'A2'], [12.0, 'A1'], [12.5, 'C#2'], [12.75, 'E2']]
    .forEach(([t, n]) => bass(t, hz(n) , 0.2, 0.8));
  const arp = { 7: ['G4', 'A#4', 'D5', 'G5'], 9: ['A#4', 'D5', 'F5', 'A#5'], 11: ['A4', 'C#5', 'E5', 'G5'] };
  for (const s of [7, 9, 11]) {
    [0, 1, 2, 3, 2, 1].forEach((n, i) => marimba(s + 0.5 + i * 0.25, hz(arp[s][n]), 0.085, i % 2 ? 0.4 : -0.4));
  }

  // enfoque en la carne
  whoosh(CUE.focusPatty - 0.17, 0.62, 0.36, -0.7, 0.7);
  thud(CUE.focusPatty + 0.12, 0.35);
  textHit(CUE.focusPatty + 0.14, 0.5, 82);
  sizzle(CUE.focusPatty - 0.05, CUE.cheeseLift + 0.1, 0.5);
  // cheddar: se estira, cae denso y aterriza
  squelch(CUE.cheeseLift - 0.03, 0.34, 0.95);
  textHit(CUE.cheeseLift + 0.19, 0.42, 92);
  pour(CUE.cheeseFall, CUE.cheeseLand + 0.02, 0.85);
  splat(CUE.cheeseLand, 0.72);
  squelch(CUE.cheeseLand + 0.04, 0.62, 0.85);
  for (let i = 0; i < 10; i++) bubble(CUE.cheeseLand + 0.1 + rand() * 0.6, 140 + rand() * 260, 0.06, rand() - 0.5);
  // bacon
  whoosh(CUE.focusBacon - 0.14, 0.48, 0.3, 0.7, -0.5);
  crunch(CUE.focusBacon + 0.04, 0.6, 1.15);
  crunch(CUE.focusBacon + 0.22, 0.42, 1.35);
  textHit(CUE.focusBacon + 0.1, 0.42, 98);
  sizzle(CUE.focusBacon, CUE.focusPickles, 0.3);
  // pepinillos + cebolla + salsa
  whoosh(CUE.focusPickles - 0.13, 0.45, 0.28, -0.6, 0.6);
  spin(CUE.focusPickles, 0.72, 0.42, 11);
  crunch(CUE.focusPickles + 0.06, 0.45, 1.55);
  pop(CUE.focusPickles + 0.07, 640, 0.18, -0.35);
  textHit(CUE.focusPickles + 0.07, 0.42, 104);
  splat(11.55, 0.34);
  squelch(11.72, 0.25, 0.45);
  // plano general + etiquetas
  whoosh(CUE.wide - 0.16, 0.8, 0.42, 0.8, -0.8, 220, 4600);
  ['A5', 'B5', 'C#6', 'E6', 'G6', 'A6', 'B6'].forEach((n, i) => pop(CUE.wide + 0.08 + i * 0.05, hz(n) * 0.5, 0.1, i % 2 ? 0.55 : -0.55));
  sparkle(12.3, 8, 0.6, 0.035);
  riser(12.2, 12.99, 0.15);
  reverseCym(13.0, 0.7, 0.2);

  // ═════════ ESCENA 4 · el montaje (13 – 18 s) ═════════
  whoosh(12.9, 0.55, 0.34, -0.8, 0.8);
  textHit(13.4, 0.7, 80);
  textHit(13.6, 0.8, 100);
  whoosh(13.12, 0.45, 0.2, 0.9, -0.9, 600, 5000);
  pad(13.0, ch('D3', 'F3', 'A3'), 0.95, 0.012, 700, 1800);
  pad(14.0, ch('C3', 'E3', 'G3', 'C4'), 0.95, 0.012, 800, 2200);
  pad(15.0, ch('A#2', 'D3', 'F3', 'A#3'), 0.95, 0.013, 900, 2800);
  pad(16.0, ch('A2', 'C#3', 'E3', 'G3', 'C#4'), 0.82, 0.013, 1000, 4600);
  for (let t = 13; t < 16.3; t += 0.5) kick(t, 0.8 + (t - 13) * 0.05);
  for (let t = 13.5; t < 16; t += 1) clap(t, 0.6);
  hats(13.0, 16.5, 0.125, 0.6);
  sleighRun(14.0, 16.75, 0.125, 0.06, 0.22);
  const roots = ['D2', 'D2', 'C2', 'C2', 'A#1', 'A#1', 'A1', 'A1'];
  for (let i = 0; i < 30; i++) {
    const t = 13 + i * 0.125;
    if (i % 4 === 1 || (i % 4 === 3 && i % 8 !== 7)) continue;
    bass(t, hz(roots[Math.min(7, Math.floor((t - 13) * 2))]) * (i % 8 === 6 ? 2 : 1), 0.1, 0.72);
  }
  stab(13.0, ch('D4', 'F4', 'A4'), 0.16, 0.018, 3000);
  stab(14.0, ch('E4', 'G4', 'C5'), 0.16, 0.019, 3400);
  stab(15.0, ch('F4', 'A#4', 'D5'), 0.16, 0.02, 3800);
  stab(16.0, ch('E4', 'A4', 'C#5'), 0.16, 0.022, 4400);
  roll(16.0, 16.9, 0.12, 0.75);

  // cada ingrediente aterriza con su sonido y una nota que asciende
  const L = CUE.land;
  const scale = ['D5', 'E5', 'F5', 'G5', 'A5', 'A#5', 'C6', 'D6', 'E6'];
  [L.bottomBun, L.sauceBottom, L.lettuce, L.patty, L.cheese, L.bacon, L.onion, L.pickles, L.sauceTop].forEach((t, i) => {
    marimba(t, hz(scale[i]), 0.2, (i % 2 ? 1 : -1) * 0.25);
    bell(t, hz(scale[i]) * 2, 0.035, 0.4, 0, 0.5);
    whoosh(t - 0.2, 0.22, 0.14, i % 2 ? 0.5 : -0.5, 0, 500, 2400);
  });
  thud(L.bottomBun, 0.62);
  splat(L.sauceBottom, 0.5);
  crunch(L.lettuce, 0.55, 0.8); thud(L.lettuce, 0.3);
  thud(L.patty, 0.95); impact(L.patty, 0.35); sizzle(L.patty, L.patty + 0.6, 0.45);
  splat(L.cheese, 0.45); squelch(L.cheese + 0.03, 0.35, 0.7);
  whoosh(14.72, 0.55, 0.24, -0.9, 0.9, 700, 3800);
  crunch(L.bacon, 0.62, 1.2); thud(L.bacon, 0.35);
  spin(15.35, 0.5, 0.34, 14);
  crunch(L.pickles, 0.4, 1.55); pop(L.pickles, 720, 0.16);
  thud(L.onion, 0.4); squelch(L.onion, 0.22, 0.45);
  splat(L.sauceTop, 0.6);
  // el pan superior se eleva… y cae
  whoosh(16.24, 0.34, 0.2, 0.2, -0.6, 900, 3600);
  whoosh(CUE.bunRise - 0.05, 0.5, 0.25, -0.3, 0.3, 200, 1600);
  riser(14.9, 16.96, 0.2);
  reverseCym(16.965, 0.95, 0.4);
  // respiro antes del golpe
  for (const bus of [music, drums]) {
    const v = bus.gain.value;
    automate(bus.gain, [[16.86, v], [16.95, v * 0.12, true], [16.985, v * 0.12], [16.998, v, true]]);
  }

  // ═════════ IMPACTO: hamburguesa completa (17 s) ═════════
  impact(CUE.impact, 1.0, true);
  taiko(CUE.impact, 55, 1.0);
  taiko(CUE.impact + 0.02, 82, 0.55);
  crash(CUE.impact, 1.0, 2.4);
  splat(CUE.impact + 0.02, 0.55);
  thud(CUE.impact, 0.8);
  stab(CUE.impact, ch('D3', 'A3', 'D4', 'F#4', 'A4', 'D5'), 0.85, 0.024, 5200);
  pad(17.0, ch('D3', 'F#3', 'A3', 'D4', 'F#4'), 1.9, 0.012, 1400, 3400);
  sparkle(17.05, 26, 1.2, 0.055);
  bell(17.0, hz('D6'), 0.14, 2.2, -0.2); bell(17.0, hz('A6'), 0.09, 2.0, 0.25);
  whoosh(CUE.orbit, 1.5, 0.3, -1, 1, 250, 2600);
  kick(18.0, 1); kick(18.75, 0.7);
  clap(17.5, 0.8); clap(18.5, 0.8);
  hats(17.5, 19.0, 0.125, 0.6);
  sleighRun(17.25, 19.0, 0.25, 0.2, 0.2);
  bass(17.0, hz('D1') * 2, 0.7, 1.0);
  [[18.0, 'D2'], [18.25, 'D2'], [18.5, 'F#2'], [18.75, 'A2']].forEach(([t, n]) => bass(t, hz(n), 0.16, 0.9));

  // ═════════ ESCENA 5 · hero (18 – 25 s) ═════════
  whoosh(CUE.festive - 0.16, 0.7, 0.4, -0.9, 0.9, 260, 5000);
  crash(CUE.festive, 0.45, 1.3);
  shimmer(CUE.festive + 0.08, 0.9, 0.11);
  pad(19.0, ch('G3', 'B3', 'D4', 'G4'), 0.95, 0.012, 1200, 3000);
  pad(20.0, ch('F#3', 'A3', 'D4', 'F#4'), 0.95, 0.012, 1200, 3000);
  pad(21.0, ch('E3', 'G3', 'B3', 'D4'), 0.95, 0.012, 1200, 3200);
  pad(22.0, ch('A2', 'E3', 'G3', 'C#4'), 0.9, 0.014, 1000, 4600);
  for (const s of [19, 21]) {
    kick(s, 1); kick(s + 0.75, 0.65); kick(s + 1.0, 0.95);
    if (s === 19) kick(s + 1.75, 0.55);
    clap(s + 0.5, 0.85); clap(s + 1.5, 0.85);
  }
  hats(19.0, 22.75, 0.125, 0.62);
  sleighRun(19.0, 23.0, 0.25, 0.2, 0.24);
  [[19.0, 'G1', 0.3], [19.5, 'G2', 0.12], [19.75, 'G2', 0.16], [20.0, 'F#2', 0.3], [20.5, 'D2', 0.14], [20.75, 'F#2', 0.16],
    [21.0, 'E2', 0.3], [21.5, 'E2', 0.14], [21.75, 'E3', 0.16], [22.0, 'A1', 0.3], [22.5, 'A2', 0.14], [22.75, 'C#2', 0.18]]
    .forEach(([t, n, d]) => bass(t, hz(n), d, 0.95));
  [[19.0, 'B5'], [19.25, 'D6'], [19.5, 'B5'], [20.0, 'A5'], [20.25, 'F#5'], [20.5, 'A5'], [20.75, 'D6'],
    [21.0, 'G5'], [21.25, 'B5'], [21.5, 'E6'], [22.0, 'C#6'], [22.25, 'A5'], [22.5, 'C#6'], [22.75, 'E6']]
    .forEach(([t, n], i) => { mel(t, n, 0.11, 0.6, i % 2 ? 0.25 : -0.25); marimba(t, hz(n) / 2, 0.07); });
  for (const [t, c] of [[19.0, ['D4', 'G4', 'B4']], [20.0, ['D4', 'F#4', 'A4']], [21.0, ['D4', 'G4', 'B4']], [22.0, ['C#4', 'E4', 'A4']]]) {
    stab(t, c.map(hz), 0.18, 0.019, 3600);
    stab(t + 0.75, c.map(hz), 0.1, 0.016, 3200);
  }

  // letras GRINCH: cada una cae con su nota
  ['D5', 'F#5', 'A5', 'B5', 'D6', 'E6'].forEach((n, i) => {
    const t = CUE.title + 0.2 + i * 0.06;
    pop(t, hz(n) * 0.5, 0.16, -0.55 + i * 0.22);
    thud(t, 0.22);
  });
  whoosh(CUE.title - 0.15, 0.45, 0.28, -0.5, 0.5);
  // match-cut al hero fotografico (19,05 s): barrido + destellos
  whoosh(18.92, 0.55, 0.3, -0.85, 0.85, 300, 4400);
  sparkle(19.06, 12, 0.9, 0.05);
  textHit(CUE.title + 0.22, 0.7, 73);
  textHit(CUE.the + 0.04, 0.5, 110);
  whoosh(CUE.burgerWord - 0.2, 0.36, 0.3, 0.8, -0.1, 400, 4400);
  impact(CUE.burgerWord + 0.08, 0.62);
  textHit(CUE.burgerWord + 0.08, 0.85, 87);
  whoosh(CUE.tagline1 - 0.14, 0.32, 0.18, -0.6, 0.3, 600, 4200);
  textHit(CUE.tagline1 + 0.06, 0.5, 98);
  textHit(CUE.tagline2 + 0.05, 0.85, 73);
  impact(CUE.tagline2 + 0.05, 0.4);
  sparkle(CUE.tagline2 + 0.1, 8, 0.4, 0.045);
  shimmer(21.2, 0.8, 0.1);
  // botón CTA
  whoosh(CUE.cta - 0.2, 0.34, 0.24, 0, 0, 500, 3800);
  pop(CUE.cta + 0.03, 520, 0.34);
  bell(CUE.cta + 0.07, hz('A6'), 0.14, 1.1, -0.15);
  bell(CUE.cta + 0.17, hz('E7'), 0.1, 1.1, 0.2);
  // sello y gorro
  whoosh(CUE.badge + 0.05, 0.26, 0.2, 0.9, 0.5, 500, 3000);
  stamp(CUE.badge + 0.29, 0.75);
  boing(CUE.hat + 0.2, 0.17);
  sparkle(CUE.hat + 0.2, 7, 0.3, 0.04);

  // ═════════ acento final (23 s) ═════════
  roll(22.5, 22.97, 0.15, 0.55);
  reverseCym(22.99, 0.8, 0.28);
  impact(CUE.finale, 0.82, true);
  crash(CUE.finale, 0.85, 2.2);
  taiko(CUE.finale, 73, 0.75);
  kick(CUE.finale, 1);
  stab(CUE.finale, ch('D3', 'A3', 'D4', 'F#4', 'A4', 'E5'), 1.25, 0.022, 4800);
  pad(23.0, ch('D3', 'A3', 'F#4'), 1.75, 0.012, 2200, 900);
  bass(CUE.finale, hz('D2'), 1.4, 1.0);
  ['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6', 'D7'].forEach((n, i) => bell(23.0 + i * 0.065, hz(n), 0.11 - i * 0.008, 1.8, -0.6 + i * 0.2, 0.55));
  sleighRun(23.0, 23.65, 0.085, 0.24, 0.05);
  sparkle(23.2, 14, 1.3, 0.035);
  textHit(23.5, 0.3, 147);
  kick(23.5, 0.55);
  clap(23.5, 0.45);
  bell(23.5, hz('D6'), 0.12, 1.6);

  // cola limpia
  automate(master.gain, [[24.35, master.gain.value], [DURATION + 0.55, 0, true]]);
}
