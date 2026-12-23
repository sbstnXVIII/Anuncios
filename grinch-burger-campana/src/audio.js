// ─────────────────────────────────────────────────────────────────────────────
// Banda sonora completa (música original + diseño sonoro + voces) mezclada en
// un único buffer offline de 35,6 s. La misma mezcla suena en el navegador y
// se exporta al MP4, así el audio nunca se desincroniza de la imagen.
// ─────────────────────────────────────────────────────────────────────────────

export const DURATION = 35;

// Cues de locución (voz es-MX, voice-00) alineados con las escenas.
export const VOICE_CUES = [
  { file: '../assets/voice/v1.mp3', at: 0.9 },   // ¡Esta Navidad llegó algo diferente!
  { file: '../assets/voice/v2.mp3', at: 5.0 },   // Verde por fuera… ¡irresistible por dentro!
  { file: '../assets/voice/v3.mp3', at: 10.3 },  // Cheddar derretido, carne jugosa…
  { file: '../assets/voice/v4.mp3', at: 15.3 },  // Tocino crujiente.
  { file: '../assets/voice/v5.mp3', at: 17.0 },  // Y esa salsa verde inconfundible…
  { file: '../assets/voice/v6.mp3', at: 21.4 },  // ¡Esta Navidad se pone verde!
  { file: '../assets/voice/v7.mp3', at: 29.2 },  // Descubre THE GRINCH BURGER. ¡Pruébala ahora!
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BPM = 116, BEAT = 60 / BPM, BAR = BEAT * 4;
const CHORDS = [
  { root: 130.81, tones: [261.63, 329.63, 392.00] },  // C
  { root: 98.00, tones: [196.00, 246.94, 293.66] },   // G
  { root: 110.00, tones: [220.00, 261.63, 329.63] },  // Am
  { root: 87.31, tones: [174.61, 220.00, 261.63] },   // F
];
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5…C6

let _noise = null;
function noiseBuf(ctx) {
  if (_noise && _noise.sampleRate === ctx.sampleRate) return _noise;
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  _noise = b;
  return b;
}
function noiseSrc(ctx) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf(ctx); s.loop = true;
  return s;
}
function env(ctx, dest, t, a, peak, dec) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  g.connect(dest);
  return g;
}

// ── Instrumentos ──────────────────────────────────────────────────────────────
function bell(ctx, dest, verb, f, t, vol = 0.2, dur = 1.4) {
  const partials = [[1, 1], [2.01, 0.55], [2.74, 0.32], [3.76, 0.18], [5.43, 0.08]];
  for (const [m, a] of partials) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * a, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (m === 1 ? 1 : 0.55));
    o.connect(g); g.connect(dest);
    if (verb) { const w = ctx.createGain(); w.gain.value = 0.22; g.connect(w); w.connect(verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
}
function kick(ctx, dest, t, v = 0.85) {
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(132, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
  const g = env(ctx, dest, t, 0.002, v, 0.24);
  o.connect(g); o.start(t); o.stop(t + 0.3);
}
function subHit(ctx, dest, t, v = 0.9, f0 = 58) {
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(32, t + 0.35);
  const g = env(ctx, dest, t, 0.004, v, 0.55);
  o.connect(g); o.start(t); o.stop(t + 0.65);
}
function hat(ctx, dest, t, open = false, v = 0.16) {
  const s = noiseSrc(ctx);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7600;
  const g = env(ctx, dest, t, 0.001, v, open ? 0.28 : 0.045);
  s.connect(hp); hp.connect(g); s.start(t); s.stop(t + (open ? 0.35 : 0.08));
}
function shaker(ctx, dest, t, v = 0.05) {
  const s = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 6100; bp.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  s.connect(bp); bp.connect(g); g.connect(dest); s.start(t); s.stop(t + 0.16);
}
function snare(ctx, dest, t, v = 0.32) {
  const s = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
  const g = env(ctx, dest, t, 0.001, v, 0.13);
  s.connect(bp); bp.connect(g); g.connect(dest); s.start(t); s.stop(t + 0.2);
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 186;
  const og = env(ctx, dest, t, 0.001, v * 0.5, 0.08);
  o.connect(og); o.start(t); o.stop(t + 0.12);
}
function bassNote(ctx, dest, f, t, dur, v = 0.3) {
  const o1 = ctx.createOscillator(); o1.type = 'square'; o1.frequency.value = f;
  const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f;
  const g2 = ctx.createGain(); g2.gain.value = 0.4;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6;
  const g = env(ctx, dest, t, 0.008, v, dur);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}
function padChord(ctx, dest, verb, freqs, t, dur, v = 0.055) {
  for (const f of freqs) for (const det of [-5, 5]) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.45);
    g.gain.setValueAtTime(v, t + dur - 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(dest);
    if (verb) { const w = ctx.createGain(); w.gain.value = 0.3; g.connect(w); w.connect(verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
}
function stab(ctx, dest, verb, freqs, t, v = 0.16) {
  for (const f of freqs) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    const g = env(ctx, dest, t, 0.004, v, 0.22);
    o.connect(lp); lp.connect(g);
    const w = ctx.createGain(); w.gain.value = 0.25; g.connect(w); if (verb) w.connect(verb);
    o.start(t); o.stop(t + 0.3);
  }
}
function whoosh(ctx, dest, t, dur = 0.5, up = true, v = 0.45) {
  const s = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
  bp.frequency.setValueAtTime(up ? 360 : 2600, t);
  bp.frequency.exponentialRampToValueAtTime(up ? 2600 : 360, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + dur * 0.45);
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(bp); bp.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.05);
}
function riser(ctx, dest, t0, t1, v = 0.16) {
  const s = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
  bp.frequency.setValueAtTime(280, t0);
  bp.frequency.exponentialRampToValueAtTime(3200, t1);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v, t1);
  g.gain.linearRampToValueAtTime(0, t1 + 0.03);
  s.connect(bp); bp.connect(g); g.connect(dest); s.start(t0); s.stop(t1 + 0.06);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(170, t0);
  o.frequency.exponentialRampToValueAtTime(920, t1);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t0);
  og.gain.linearRampToValueAtTime(v * 0.35, t1);
  og.gain.linearRampToValueAtTime(0, t1 + 0.03);
  o.connect(og); og.connect(dest); o.start(t0); o.stop(t1 + 0.06);
}

// ── Diseño sonoro de cocina ───────────────────────────────────────────────────
function sizzle(ctx, dest, t0, t1, level, seed = 7) {
  const s = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 0.6;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2700;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(bp); bp.connect(hp); hp.connect(g); g.connect(dest);
  const rnd = mulberry(seed);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(level * 0.5, t0 + 0.15);
  let tt = t0 + 0.15;
  while (tt < t1) {
    g.gain.linearRampToValueAtTime(level * (0.35 + rnd() * 0.95), tt + 0.03);
    tt += 0.05 + rnd() * 0.09;
  }
  g.gain.linearRampToValueAtTime(0, t1 + 0.08);
  s.start(t0); s.stop(t1 + 0.15);
}
function crackle(ctx, dest, t0, t1, seed = 21) {
  const rnd = mulberry(seed);
  for (let i = 0; i < 46; i++) {
    const t = t0 + rnd() * (t1 - t0);
    const s = noiseSrc(ctx);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5600;
    const g = env(ctx, dest, t, 0.001, 0.12 + rnd() * 0.25, 0.02 + rnd() * 0.03);
    s.connect(hp); hp.connect(g); s.start(t); s.stop(t + 0.08);
  }
}
function glop(ctx, dest, t, v = 0.3) {
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(270 + Math.random() * 60, t);
  o.frequency.exponentialRampToValueAtTime(85, t + 0.16);
  const g = env(ctx, dest, t, 0.006, v, 0.17);
  o.connect(g); o.start(t); o.stop(t + 0.22);
}
function schmear(ctx, dest, t0, t1) {
  const s = noiseSrc(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.16, t0 + 0.7);
  g.gain.linearRampToValueAtTime(0.05, t1);
  s.connect(lp); lp.connect(g); g.connect(dest); s.start(t0); s.stop(t1 + 0.05);
  glop(ctx, dest, t0 + 0.5, 0.22); glop(ctx, dest, t0 + 1.25, 0.26); glop(ctx, dest, t0 + 1.9, 0.2);
}
function splash(ctx, dest, verb, t) {
  const s = noiseSrc(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(5200, t);
  lp.frequency.exponentialRampToValueAtTime(420, t + 0.32);
  const g = env(ctx, dest, t, 0.002, 0.6, 0.34);
  s.connect(lp); lp.connect(g); g.connect(dest); s.start(t); s.stop(t + 0.45);
  for (let i = 0; i < 3; i++) bell(ctx, dest, verb, [1568, 2093, 2637][i], t + i * 0.045, 0.14, 0.6);
  subHit(ctx, dest, t, 0.55, 70);
}

// ── Partitura ─────────────────────────────────────────────────────────────────
function scheduleScore(ctx, voiceBufs) {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -16; master.knee.value = 18; master.ratio.value = 3.5;
  master.attack.value = 0.004; master.release.value = 0.24;
  master.connect(ctx.destination);

  // Reverb simple (impulso generado)
  const verb = ctx.createConvolver();
  {
    const len = Math.floor(ctx.sampleRate * 1.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4) * 0.5;
    }
    verb.buffer = ir;
  }
  const verbOut = ctx.createGain(); verbOut.gain.value = 0.5;
  verb.connect(verbOut); verbOut.connect(master);

  const music = ctx.createGain(); music.gain.value = 0.92; music.connect(master);
  const sfx = ctx.createGain(); sfx.gain.value = 0.95; sfx.connect(master);
  const voice = ctx.createGain(); voice.gain.value = 1.0; voice.connect(master);

  // Acto 1: campanas dispersas + pulsos graves
  const introNotes = [[0.35, 4], [0.95, 3], [1.55, 2], [2.3, 3], [3.0, 4]];
  for (const [t, n] of introNotes) bell(ctx, music, verb, PENTA[n], t, 0.13, 1.6);
  for (const t of [0.5, 1.5, 2.5, 3.5]) subHit(ctx, sfx, t, 0.16, 52);
  splash(ctx, sfx, verb, 1.4);
  whoosh(ctx, sfx, 1.55, 0.5, true, 0.3);
  riser(ctx, sfx, 3.05, 4.58, 0.15);

  // Impacto de aparición (4,6)
  whoosh(ctx, sfx, 4.0, 0.6, true, 0.4);
  subHit(ctx, sfx, 4.6, 0.95);
  stab(ctx, music, verb, CHORDS[0].tones, 4.6, 0.13);
  for (const f of [659.25, 1046.5]) bell(ctx, music, verb, f, 4.6, 0.16, 1.2);

  // Groove principal 6,5 → 33,4 (la batería sale a los 30,6)
  const G0 = 6.5, GEND = 33.4, KEND = 30.6;
  const BASS_PAT = [[0, 1], [0.5, 0], [0.75, 0.6], [1.0, 0], [1.5, 1], [2.0, 0], [2.5, 0.7], [3.0, 0.4], [3.5, 0]];
  const MEL = [[0, 2], [1.5, 3], [2, 2], [3, 1], [4, 3], [5.5, 4], [6, 3], [7, 2], [8, 4], [9.5, 5], [10, 4], [11.5, 3], [12, 2], [13, 1], [14, 2]];
  let barIdx = 0;
  for (let bs = G0; bs < GEND; bs += BAR, barIdx++) {
    const ch = CHORDS[barIdx % 4];
    padChord(ctx, music, verb, ch.tones, bs, BAR + 0.12, 0.05);
    if (bs >= KEND) continue;
    for (let b = 0; b < 4; b++) {
      const bt = bs + b * BEAT;
      kick(ctx, music, bt, 0.8);
      hat(ctx, music, bt + BEAT / 2, false, 0.13);
      if (b === 1 || b === 3) snare(ctx, music, bt, 0.26);
      if (b === 3) hat(ctx, music, bt + BEAT * 0.75, true, 0.1);
    }
    for (const [off, v] of BASS_PAT) if (v > 0) bassNote(ctx, music, ch.root, bs + off * BEAT, BEAT * 0.42, 0.24 * v + 0.05);
    for (let e = 0; e < 8; e++) shaker(ctx, music, bs + e * BEAT / 2, e % 2 ? 0.035 : 0.05);
    if (barIdx % 4 === 0) {
      for (const [off, n] of MEL) bell(ctx, music, verb, PENTA[n], bs + off * BEAT, 0.13, 1.1);
    }
    if (barIdx % 2 === 1) { // cascabeleo navideño cada 2 compases
      for (let i = 0; i < 3; i++) bell(ctx, music, verb, PENTA[4], bs + BAR - BEAT * (0.5 - i * 0.16), 0.09, 0.5);
    }
  }

  // Cocina (acto 3) y transiciones
  schmear(ctx, sfx, 10.2, 12.3);
  sizzle(ctx, sfx, 10.0, 12.5, 0.10, 3);
  sizzle(ctx, sfx, 12.5, 15.0, 0.42, 7);
  crackle(ctx, sfx, 15.0, 17.3, 21);
  sizzle(ctx, sfx, 15.0, 17.3, 0.13, 11);
  whoosh(ctx, sfx, 10.0, 0.4, true, 0.4);
  whoosh(ctx, sfx, 12.5, 0.35, false, 0.35);
  whoosh(ctx, sfx, 15.0, 0.35, true, 0.35);
  whoosh(ctx, sfx, 17.4, 0.35, false, 0.3);
  for (const t of [17.55, 18.05, 18.5, 18.9]) glop(ctx, sfx, t, 0.3);
  whoosh(ctx, sfx, 19.0, 0.7, false, 0.5);
  subHit(ctx, sfx, 19.95, 0.4, 64);

  // Impacto explosión (20,0) y acentos tipográficos
  riser(ctx, sfx, 19.2, 20.0, 0.12);
  subHit(ctx, sfx, 20.0, 1.0);
  stab(ctx, music, verb, CHORDS[3].tones, 20.0, 0.14);
  for (let i = 0; i < 5; i++) hat(ctx, sfx, 20.05 + i * 0.05, false, 0.2);
  stab(ctx, music, verb, CHORDS[0].tones, 21.3, 0.11);
  bell(ctx, music, verb, PENTA[5], 21.3, 0.15, 1.0);
  stab(ctx, music, verb, CHORDS[1].tones, 24.6, 0.09);
  whoosh(ctx, sfx, 27.9, 0.5, true, 0.35);

  // Cierre: sting final con campanas (33,6)
  riser(ctx, sfx, 32.9, 33.58, 0.07);
  const sting = [1046.5, 1318.5, 1568.0, 2093.0];
  sting.forEach((f, i) => bell(ctx, music, verb, f, 33.6 + i * 0.07, 0.17, 1.8));
  bell(ctx, music, verb, 659.25, 33.6, 0.12, 1.8);
  subHit(ctx, sfx, 33.6, 0.85);
  stab(ctx, music, verb, CHORDS[0].tones, 33.6, 0.1);

  // Voces + ducking de la música bajo cada frase
  const cues = [...VOICE_CUES].sort((a, b) => a.at - b.at);
  for (const cue of cues) {
    const buf = voiceBufs.get(cue.file);
    if (!buf) continue;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const g = ctx.createGain(); g.gain.value = 0.95;
    s.connect(g); g.connect(voice);
    s.start(cue.at);
    const e = cue.at + buf.duration;
    music.gain.setValueAtTime(0.92, Math.max(0, cue.at - 0.18));
    music.gain.linearRampToValueAtTime(0.5, cue.at + 0.06);
    music.gain.setValueAtTime(0.5, e + 0.02);
    music.gain.linearRampToValueAtTime(0.92, e + 0.38);
  }
}

// Renderiza la mezcla completa. voiceData: [{file, data:ArrayBuffer}].
export async function renderMix(voiceData) {
  const sr = 44100, dur = DURATION + 0.6;
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
  const bufs = new Map();
  for (const { file, data } of voiceData) {
    try { bufs.set(file, await ctx.decodeAudioData(data.slice(0))); }
    catch (err) { console.error('No se pudo decodificar', file, err); }
  }
  scheduleScore(ctx, bufs);
  return ctx.startRendering();
}
