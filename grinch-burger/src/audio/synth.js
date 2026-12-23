// Instrumentos y efectos sintetizados (Web Audio). Funcionan sobre un OfflineAudioContext.
import { mulberry32 } from '../core/util.js';

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function hz(n) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  const s = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((s + (Number(m[3]) + 1) * 12 - 69) / 12);
}

// caché de notas sintetizadas (se comparten entre tramos)
const CACHE = new Map();

/**
 * Kit para un tramo: solo crea voces cuyo inicio cae en [from, to) y las desplaza -offset.
 * Salida: canales 0-1 señal directa, 2-3 envío a reverb (se procesa una vez al final).
 */
export function createKit(ac, { offset = 0, from = 0, to = Infinity } = {}) {
  const SR = ac.sampleRate;
  const LEN = ac.length / SR;
  const rand = mulberry32(2026 + Math.round(offset * 10));
  const cached = (key, make) => {
    if (!CACHE.has(key)) CACHE.set(key, make());
    return CACHE.get(key);
  };
  /** buffer mono calculado muestra a muestra */
  const render = (dur, fn) => {
    const n = Math.ceil(dur * SR);
    const b = ac.createBuffer(1, n, SR);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / SR, i);
    return b;
  };

  // ───── nodos básicos ─────
  const G = (v = 1, dest) => { const g = ac.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; };
  const F = (type, f, q, dest) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (dest) n.connect(dest); return n; };
  const P = (p, dest) => { const n = ac.createStereoPanner(); n.pan.value = p; if (dest) n.connect(dest); return n; };
  const O = (type, f, t0, t1, dest, detune = 0) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (detune) o.detune.value = detune;
    o.connect(dest);
    o.start(t0); o.stop(t1);
    return o;
  };

  // ───── mezcla ─────
  const merger = ac.createChannelMerger(4);
  merger.connect(ac.destination);
  const toChannels = (node, first) => {
    const st = ac.createGain();
    st.channelCount = 2; st.channelCountMode = 'explicit'; st.channelInterpretation = 'speakers';
    const sp = ac.createChannelSplitter(2);
    node.connect(st); st.connect(sp);
    sp.connect(merger, 0, first); sp.connect(merger, 1, first + 1);
  };
  const master = G(0.85);
  const hp = F('highpass', 27, 0.6);
  master.connect(hp); toChannels(hp, 0);
  const reverb = G(1); toChannels(reverb, 2);

  const music = G(0.9, master);
  const duck = G(1, music); // bus con sidechain al bombo
  const drums = G(0.85, master);
  const sfx = G(1, master);

  // envíos compartidos por combinación de bus, reverb y paneo
  const routes = new Map();
  const out = (bus, send = 0, pan = 0) => {
    const q = Math.round(pan * 5) / 5, sd = Math.round(send * 20) / 20;
    const key = `${bus === duck ? 'd' : bus === music ? 'm' : bus === drums ? 'k' : 's'}|${sd}|${q}`;
    let g = routes.get(key);
    if (!g) {
      g = G(1);
      let last = g;
      if (q) { const p = P(q); g.connect(p); last = p; }
      last.connect(bus);
      if (sd) last.connect(G(sd, reverb));
      routes.set(key, g);
    }
    return g;
  };
  /** reproduce una nota precalculada */
  const hit = (buffer, t, v, dest, rate = 1) => {
    const g = G(v, dest);
    BS(buffer, t, g, rate);
  };

  const noise = cached('noise', () => {
    const b = ac.createBuffer(2, SR * 2, SR), r = mulberry32(5);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; }
    return b;
  });
  const NZ = (t0, t1, dest, rate = 1) => {
    const s = ac.createBufferSource();
    s.buffer = noise; s.loop = true; s.playbackRate.value = rate;
    s.connect(dest);
    s.start(t0, rand() * 1.5); s.stop(t1);
    return s;
  };
  const BS = (buffer, t, dest, rate = 1) => {
    const s = ac.createBufferSource();
    s.buffer = buffer; s.playbackRate.value = rate; s.connect(dest); s.start(t);
    return s;
  };
  /** envolvente percusiva */
  const perc = (g, t, peak, decay, attack = 0.002) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + attack, decay / 4.6);
  };

  // ───────── BATERÍA ─────────
  function kick(t, v = 1, side = true) {
    const o = out(drums);
    const g = G(0, o); perc(g, t, v * 0.92, 0.42, 0.003);
    const s = O('sine', 165, t, t + 0.7, g);
    s.frequency.exponentialRampToValueAtTime(54, t + 0.1);
    s.frequency.exponentialRampToValueAtTime(40, t + 0.45);
    const c = G(0, o); perc(c, t, v * 0.22, 0.014, 0.0008);
    NZ(t, t + 0.03, F('highpass', 2400, 0.5, c));
    if (side) {
      duck.gain.setTargetAtTime(1 - 0.6 * Math.min(1, v), Math.max(0, t - 0.006), 0.003);
      duck.gain.setTargetAtTime(1, t + 0.05, 0.075);
    }
  }
  function clap(t, v = 1) {
    const g = G(0, F('bandpass', 1400, 0.8, out(drums, 0.28)));
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < 3; i++) {
      g.gain.setValueAtTime(v * 0.9, t + i * 0.011);
      g.gain.linearRampToValueAtTime(0.05, t + i * 0.011 + 0.009);
    }
    g.gain.setValueAtTime(v * 0.75, t + 0.033);
    g.gain.setTargetAtTime(0, t + 0.033, 0.042);
    NZ(t, t + 0.3, g);
  }
  function snare(t, v = 1) {
    const o = out(drums, 0.18);
    const g = G(0, o); perc(g, t, v * 0.55, 0.15);
    NZ(t, t + 0.25, F('bandpass', 2500, 0.6, g));
    const g2 = G(0, o); perc(g2, t, v * 0.3, 0.09);
    const s = O('triangle', 200, t, t + 0.16, g2);
    s.frequency.exponentialRampToValueAtTime(140, t + 0.1);
  }
  const hatBus = F('highpass', 8000, 0.8, out(drums, 0, 0.28));
  function hat(t, v = 1, open = false) {
    const g = G(0, hatBus); perc(g, t, v * 0.2, open ? 0.24 : 0.045);
    NZ(t, t + (open ? 0.35 : 0.08), g);
  }
  // cascabeles: varios "tintineos" precalculados
  const sleighBufs = [0, 1, 2, 3].map((variant) => cached(`sleigh|${variant}`, () => {
    const n = Math.floor(SR * 0.22);
    const b = ac.createBuffer(2, n, SR);
    const L = b.getChannelData(0), R = b.getChannelData(1);
    const r = mulberry32(700 + variant);
    const base = [2630, 3370, 4190, 4700, 5410, 6200, 7280, 8370];
    for (let k = 0; k < 16; k++) {
      const f = base[k % 8] * (0.97 + r() * 0.06);
      const i0 = Math.floor(r() * 0.045 * SR), dec = (0.014 + r() * 0.05) * SR, amp = (0.3 + r() * 0.7) / 7, pan = r();
      const w = (2 * Math.PI * f) / SR;
      for (let i = i0; i < n; i++) {
        const v = Math.sin(w * i + k) * Math.exp(-(i - i0) / dec) * amp * Math.min(1, (i - i0) / 24);
        L[i] += v * (1 - pan * 0.7); R[i] += v * (0.3 + pan * 0.7);
      }
    }
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const x = r() * 2 - 1, d = x - prev; prev = x;
      const e = Math.exp(-i / (SR * 0.022)) * 0.07;
      L[i] += d * e; R[i] += d * e;
    }
    return b;
  }));
  const sleighBus = out(drums, 0.18);
  let sleighN = 0;
  function sleigh(t, v = 0.2) {
    BS(sleighBufs[sleighN++ % 4], t, G(v, sleighBus), 0.96 + rand() * 0.08);
  }
  function taiko(t, f = 65, v = 0.8) {
    const o = out(drums, 0.32);
    const a = G(0, o); perc(a, t, v * 0.8, 0.8, 0.004);
    const s = O('sine', f * 1.8, t, t + 1.3, a);
    s.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    s.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.7);
    const n = G(0, o); perc(n, t, v * 0.45, 0.13);
    NZ(t, t + 0.22, F('lowpass', 750, 0.8, n));
  }
  function crash(t, v = 0.8, dur = 1.6) {
    for (const p of [-0.6, 0.6]) {
      const a = G(0, out(drums, 0.3, p)); perc(a, t, v * 0.24, dur, 0.004);
      const h = F('highpass', 4200, 0.5, a);
      NZ(t, t + dur * 1.25, h);
      const m = G(0.035, h);
      for (const f of [3170, 4430, 5890]) O('square', f * (1 + p * 0.012), t, t + dur * 0.7, m);
    }
  }

  // ───────── INSTRUMENTOS ─────────
  function bass(t, f, dur = 0.22, v = 1) {
    const buf = cached(`bass|${f.toFixed(2)}|${dur}`, () => {
      // seno + sierra + cuadrada a través de un filtro resonante con envolvente
      let low = 0, band = 0;
      return render(dur + 0.16, (t) => {
        const ph = (f * t) % 1, ph2 = (f * 1.0029 * t) % 1;
        const raw = (2 * ph - 1) + 0.35 * (ph2 < 0.5 ? 1 : -1);
        const cut = 240 + 1260 * Math.exp(-t / 0.075);
        const k = 2 * Math.sin((Math.PI * Math.min(cut, SR / 6)) / SR);
        low += k * band;
        const high = raw - low - 0.32 * band;
        band += k * high;
        const env = Math.min(1, t / 0.008) * (t < dur ? 0.27 + 0.09 * Math.exp(-t / 0.12) : 0.27 * Math.exp(-(t - dur) / 0.03));
        return (Math.sin(2 * Math.PI * f * t) + 0.36 * low) * env;
      });
    });
    hit(buf, t, v, out(duck));
  }
  function drone(t0, t1, f, v) {
    const a = G(0, out(music, 0.25));
    a.gain.setValueAtTime(0, t0);
    a.gain.linearRampToValueAtTime(v, t0 + (t1 - t0) * 0.6);
    a.gain.setValueAtTime(v, t1 - 0.12);
    a.gain.linearRampToValueAtTime(0, t1);
    O('sine', f / 2, t0, t1, G(0.7, a));
    O('sine', f, t0, t1, a);
    const lp = F('lowpass', 220, 6, G(0.3, a));
    lp.frequency.setValueAtTime(140, t0);
    lp.frequency.exponentialRampToValueAtTime(520, t1);
    O('sawtooth', f, t0, t1, lp, -8);
    O('sawtooth', f * 1.5, t0, t1, G(0.4, lp), 7);
  }
  function stab(t, freqs, dur = 0.3, v = 0.03, cutoff = 3800) {
    const amp = G(0, out(duck, 0.24));
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.012);
    amp.gain.setTargetAtTime(v * 0.6, t + 0.03, 0.1);
    amp.gain.setTargetAtTime(0, t + dur, 0.08);
    const lp = F('lowpass', 800, 0.9, amp);
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(cutoff, t + 0.035);
    lp.frequency.setTargetAtTime(cutoff * 0.36, t + 0.05, 0.22);
    for (const f of freqs) for (const d of [-11, 11]) O('sawtooth', f, t, t + dur + 0.45, lp, d + (rand() - 0.5) * 5);
  }
  function pad(t, freqs, dur, v = 0.02, c0 = 500, c1 = 2000) {
    const amp = G(0, out(duck, 0.4));
    const att = Math.min(0.5, dur * 0.4);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + att);
    amp.gain.setValueAtTime(v, t + dur - 0.12);
    amp.gain.linearRampToValueAtTime(0, t + dur + 0.22);
    const lp = F('lowpass', c0, 0.6, amp);
    lp.frequency.setValueAtTime(c0, t);
    lp.frequency.exponentialRampToValueAtTime(c1, t + dur);
    for (const f of freqs) for (const d of [-9, 9]) O('sawtooth', f, t, t + dur + 0.3, lp, d);
  }
  function bell(t, f, v = 0.1, decay = 1.1, pan = 0, send = 0.4, bus = sfx) {
    const d = Math.round(decay * 4) / 4 || 0.25;
    const buf = cached(`bell|${f.toFixed(1)}|${d}`, () => render(Math.min(2.4, d * 1.15), (t) => {
      const w = 2 * Math.PI * f * t;
      const idx = 0.43 * Math.exp(-t / (d * 0.11));
      let y = Math.sin(w + idx * Math.sin(3.5 * w)) * Math.exp(-t / (d / 4.6));
      if (f * 2.76 < 15000) y += 0.16 * Math.sin(2.76 * w) * Math.exp(-t / (d * 0.076));
      return y * Math.min(1, t / 0.002);
    }));
    hit(buf, t, v, out(bus, send, pan));
  }
  function marimba(t, f, v = 0.2, pan = 0) {
    const buf = cached(`mar|${f.toFixed(1)}`, () => render(0.6, (t) => Math.min(1, t / 0.003) * (
      Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.092) + 0.3 * Math.sin(2 * Math.PI * f * 3.93 * t) * Math.exp(-t / 0.015))));
    hit(buf, t, v, out(duck, 0.2, pan));
  }
  function pluck(t, f, v = 0.2) {
    const a = G(0, out(duck, 0.22)); perc(a, t, v, 0.34, 0.003);
    const lp = F('lowpass', 2500, 2, a);
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.setTargetAtTime(280, t + 0.008, 0.065);
    O('sawtooth', f, t, t + 0.5, lp);
    O('triangle', f, t, t + 0.5, lp, 7);
  }

  // ───────── EFECTOS ─────────
  function reverseCym(tEnd, dur = 1, v = 0.25) {
    const a = G(0, out(sfx, 0.15));
    a.gain.setValueAtTime(0.0001, tEnd - dur);
    a.gain.exponentialRampToValueAtTime(v, tEnd - 0.012);
    a.gain.linearRampToValueAtTime(0, tEnd);
    NZ(tEnd - dur, tEnd, F('highpass', 3600, 0.6, a));
  }
  function riser(t0, t1, v = 0.2) {
    const a = G(0, out(sfx, 0.2));
    a.gain.setValueAtTime(0.0001, t0);
    a.gain.exponentialRampToValueAtTime(v, t1 - 0.02);
    a.gain.linearRampToValueAtTime(0, t1);
    const bp = F('bandpass', 300, 1.6, a);
    bp.frequency.setValueAtTime(300, t0);
    bp.frequency.exponentialRampToValueAtTime(6500, t1);
    NZ(t0, t1, bp);
    const trem = G(0.55, a);
    const lfo = O('sine', 6, t0, t1, G(0.42, trem.gain));
    lfo.frequency.linearRampToValueAtTime(22, t1);
    const s = O('sawtooth', 146.8, t0, t1, F('lowpass', 2200, 0.7, G(0.22, trem)));
    s.frequency.exponentialRampToValueAtTime(587, t1);
  }
  function whoosh(t, dur = 0.5, v = 0.35, p0 = -0.7, p1 = 0.7, f0 = 260, f1 = 3200) {
    const pan = P(p0, out(sfx, 0.22));
    pan.pan.setValueAtTime(p0, t);
    pan.pan.linearRampToValueAtTime(p1, t + dur);
    const a = G(0, pan);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(v, t + dur * 0.62);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const bp = F('bandpass', f0, 1.0, a);
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.64);
    bp.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + dur);
    NZ(t, t + dur + 0.04, bp);
    NZ(t, t + dur + 0.04, F('lowpass', f0 * 1.4, 0.7, G(0.5, a)));
  }
  function impact(t, v = 0.8, big = false) {
    const o = out(sfx, 0.22);
    const len = big ? 1.8 : 0.85;
    const sub = G(0, o); perc(sub, t, v * 0.85, len, 0.004);
    const s = O('sine', 118, t, t + len * 1.35, sub);
    s.frequency.exponentialRampToValueAtTime(big ? 31 : 40, t + len * 0.55);
    const body = G(0, o); perc(body, t, v * 0.42, 0.28);
    const b = O('triangle', 240, t, t + 0.5, body);
    b.frequency.exponentialRampToValueAtTime(56, t + 0.12);
    const nz = G(0, o); perc(nz, t, v * 0.42, big ? 0.65 : 0.3, 0.001);
    const lp = F('lowpass', 4200, 0.5, nz);
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + (big ? 0.6 : 0.3));
    NZ(t, t + (big ? 0.95 : 0.45), lp);
    const cr = G(0, o); perc(cr, t, v * 0.3, 0.022, 0.0008);
    NZ(t, t + 0.05, F('highpass', 1900, 0.7, cr));
  }
  function textHit(t, v = 0.6, pitch = 90) {
    const o = out(sfx, 0.3);
    const a = G(0, o); perc(a, t, v * 0.6, 0.26);
    const s = O('sine', pitch * 2.3, t, t + 0.4, a);
    s.frequency.exponentialRampToValueAtTime(pitch, t + 0.05);
    const n = G(0, o); perc(n, t, v * 0.34, 0.07, 0.001);
    NZ(t, t + 0.12, F('bandpass', 3000, 0.7, n));
    const k = G(0, o); perc(k, t, v * 0.16, 0.012, 0.0006);
    NZ(t, t + 0.03, F('highpass', 5000, 0.7, k));
  }
  function sparkle(t, count = 8, dur = 0.8, v = 0.06) {
    const set = ['D6', 'E6', 'F#6', 'A6', 'B6', 'D7', 'E7', 'F#7'];
    for (let i = 0; i < count; i++) {
      bell(t + rand() * dur, hz(set[Math.floor(rand() * set.length)]), v * (0.4 + rand() * 0.6), 0.3 + rand() * 0.35, rand() * 1.7 - 0.85, 0.6);
    }
  }
  function shimmer(t, dur = 1, v = 0.1) {
    ['A5', 'D6', 'E6', 'A6', 'D7', 'E7'].forEach((n, i) => bell(t + (i * dur) / 9, hz(n), v * 0.45, 0.7, -0.8 + i * 0.32, 0.65));
    const a = G(0, out(sfx, 0.5));
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(v * 0.55, t + dur * 0.55);
    a.gain.linearRampToValueAtTime(0, t + dur);
    NZ(t, t + dur, F('bandpass', 7600, 3, a));
  }
  const glide = (key, f0, ratio, glideT, attack, decay) => cached(key, () => {
    let ph = 0;
    return render(attack + decay * 1.3, (t) => {
      const f = f0 * Math.pow(ratio, Math.min(1, t / glideT));
      ph += (2 * Math.PI * f) / SR;
      const env = t < attack ? t / attack : Math.exp(-(t - attack) / (decay / 4.6));
      return Math.sin(ph) * env;
    });
  });
  function bubble(t, f, v = 0.1, pan = 0) {
    hit(glide('bubble', 300, 2.4, 0.075, 0.009, 0.075), t, v, out(sfx, 0.1, pan), f / 300);
  }
  /** chapoteo viscoso: ruido resonante errático */
  function squelch(t, dur = 0.4, v = 0.8) {
    const a = G(0, out(sfx, 0.12));
    const bp = F('bandpass', 600, 6.5, a);
    const steps = Math.max(2, Math.ceil(dur / 0.045));
    a.gain.setValueAtTime(0, t);
    bp.frequency.setValueAtTime(500, t);
    for (let i = 0; i < steps; i++) {
      const tt = t + i * 0.045;
      const env = Math.sin((Math.PI * (i + 0.5)) / steps);
      bp.frequency.linearRampToValueAtTime(280 + rand() * 1100, tt + 0.045);
      a.gain.linearRampToValueAtTime(v * env * (0.2 + rand() * 0.8), tt + 0.028);
    }
    a.gain.linearRampToValueAtTime(0, t + steps * 0.045 + 0.04);
    NZ(t, t + dur + 0.15, bp);
    for (let i = 0; i < Math.ceil(dur * 9); i++) bubble(t + rand() * dur, 160 + rand() * 380, v * 0.07 * (0.5 + rand()), rand() - 0.5);
  }
  /** caída densa del cheddar */
  function pour(t0, t1, v = 0.8) {
    const o = out(sfx, 0.14);
    const a = G(0, o);
    a.gain.setValueAtTime(0, t0);
    a.gain.linearRampToValueAtTime(v * 1.5, t0 + 0.14);
    a.gain.setValueAtTime(v * 1.5, t1 - 0.09);
    a.gain.linearRampToValueAtTime(0, t1);
    const bp = F('bandpass', 1300, 8, a);
    bp.frequency.setValueAtTime(1350, t0);
    bp.frequency.exponentialRampToValueAtTime(300, t1);
    NZ(t0, t1 + 0.05, bp, 0.7);
    const g = G(0, o);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v * 0.13, t0 + 0.12);
    g.gain.linearRampToValueAtTime(0, t1);
    const s = O('sine', 640, t0, t1, g);
    s.frequency.exponentialRampToValueAtTime(150, t1);
    O('sine', 13, t0, t1, G(36, s.frequency));
    for (let i = 0; i < 9; i++) bubble(t0 + rand() * (t1 - t0), 150 + rand() * 300, v * (0.06 + rand() * 0.08), rand() - 0.5);
  }
  function splat(t, v = 0.6) {
    const o = out(sfx, 0.15);
    const a = G(0, o); perc(a, t, v * 0.75, 0.17, 0.002);
    const lp = F('lowpass', 2400, 2.5, a);
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.16);
    NZ(t, t + 0.28, lp);
    const th = G(0, o); perc(th, t, v * 0.55, 0.18);
    const s = O('sine', 175, t, t + 0.32, th);
    s.frequency.exponentialRampToValueAtTime(62, t + 0.1);
    for (let i = 0; i < 8; i++) bubble(t + 0.01 + rand() * 0.24, 190 + rand() * 520, v * (0.09 + rand() * 0.16), rand() * 1.2 - 0.6);
  }
  function sizzle(t0, t1, v = 0.3) {
    const n = Math.floor((t1 - t0) * SR);
    const b = ac.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let prev = 0, crack = 0, cdec = 0.99, hiss = 0.6;
      for (let i = 0; i < n; i++) {
        if (rand() < 75 / SR) { crack = 0.35 + rand() * 0.65; cdec = Math.exp(-1 / (SR * (0.0005 + rand() * 0.0028))); }
        const x = rand() * 2 - 1, hpv = x - prev; prev = x;
        if (i % 500 === 0) hiss = 0.35 + rand() * 0.65;
        d[i] = hpv * (hiss * 0.1 + crack * 0.6);
        crack *= cdec;
      }
    }
    const a = G(0, out(sfx, 0.08));
    a.gain.setValueAtTime(0, t0);
    a.gain.linearRampToValueAtTime(v, t0 + 0.18);
    a.gain.setValueAtTime(v, t1 - 0.3);
    a.gain.linearRampToValueAtTime(0, t1);
    BS(b, t0, F('highpass', 2200, 0.6, a));
  }
  function crunch(t, v = 0.5, bright = 1) {
    const dur = 0.25, n = Math.floor(dur * SR);
    const b = ac.createBuffer(2, n, SR);
    const L = b.getChannelData(0), R = b.getChannelData(1);
    for (let g = 0; g < 30; g++) {
      const start = Math.floor(Math.pow(rand(), 1.7) * (dur - 0.02) * SR);
      const len = Math.floor(SR * (0.002 + rand() * 0.009));
      const amp = (0.35 + rand() * 0.65) * (1 - (start / n) * 0.6), pan = rand(), k = 0.3 + rand() * 0.6;
      let lp = 0;
      for (let i = 0; i < len && start + i < n; i++) {
        lp += k * (rand() * 2 - 1 - lp);
        const s = lp * amp * Math.exp(-i / (len * 0.35));
        L[start + i] += s * (1 - pan * 0.6); R[start + i] += s * (0.4 + pan * 0.6);
      }
    }
    BS(b, t, F('highpass', 650, 0.7, G(v * 1.3, out(sfx, 0.12))), bright);
  }
  function spin(t, dur = 0.6, v = 0.3, rate = 12) {
    const a = G(0, out(sfx, 0.15));
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(v, t + dur * 0.4);
    a.gain.linearRampToValueAtTime(0, t + dur);
    const am = G(0.5, a);
    const lfo = O('sine', rate, t, t + dur, G(0.5, am.gain));
    lfo.frequency.linearRampToValueAtTime(rate * 1.9, t + dur * 0.5);
    lfo.frequency.linearRampToValueAtTime(rate * 0.8, t + dur);
    NZ(t, t + dur, F('bandpass', 1150, 1.5, am));
  }
  function thud(t, v = 0.6) {
    const o = out(sfx, 0.12);
    const a = G(0, o); perc(a, t, v * 0.8, 0.17, 0.003);
    const s = O('sine', 200, t, t + 0.3, a);
    s.frequency.exponentialRampToValueAtTime(64, t + 0.09);
    const n = G(0, o); perc(n, t, v * 0.45, 0.05, 0.001);
    NZ(t, t + 0.09, F('lowpass', 1500, 0.7, n));
  }
  function pop(t, f = 600, v = 0.2, pan = 0) {
    hit(glide('pop', 600, 1.9, 0.035, 0.004, 0.1), t, v, out(sfx, 0.25, pan), f / 600);
  }
  function boing(t, v = 0.2) {
    const a = G(0, out(sfx, 0.22)); perc(a, t, v, 0.55, 0.006);
    const s = O('triangle', 250, t, t + 0.8, a);
    s.frequency.exponentialRampToValueAtTime(430, t + 0.09);
    s.frequency.exponentialRampToValueAtTime(310, t + 0.5);
    const dep = G(48); dep.gain.setTargetAtTime(0, t + 0.1, 0.12); dep.connect(s.frequency);
    O('sine', 17, t, t + 0.8, dep);
  }
  function stamp(t, v = 0.7) {
    thud(t, v);
    const o = out(sfx, 0.2);
    const n = G(0, o); perc(n, t, v * 0.7, 0.08, 0.001);
    NZ(t, t + 0.12, F('bandpass', 1500, 0.8, n));
    const c = G(0, o); perc(c, t, v * 0.3, 0.012, 0.0006);
    NZ(t, t + 0.03, F('highpass', 4200, 0.7, c));
  }

  // ───── reparto por tramos ─────
  const mine = (t) => t >= from && t < to;
  const at = (fn) => (t, ...a) => { if (mine(t)) fn(t - offset, ...a); };
  const span = (fn) => (t0, t1, ...a) => { if (mine(t0)) fn(t0 - offset, t1 - offset, ...a); };
  /** automatización en tiempo absoluto (válida en todos los tramos) */
  const automate = (param, events) => {
    for (const [t, v, ramp] of events) {
      const rt = Math.max(0, t - offset);
      if (ramp) param.linearRampToValueAtTime(v, rt);
      else param.setValueAtTime(v, rt);
    }
  };
  // el sidechain actúa en todos los tramos, aunque el bombo pertenezca a otro
  const kickAt = (t, v = 1) => {
    const rt = t - offset;
    if (rt >= 0.006 && rt < LEN) {
      duck.gain.setTargetAtTime(1 - 0.6 * Math.min(1, v), rt - 0.006, 0.003);
      duck.gain.setTargetAtTime(1, rt + 0.05, 0.075);
    }
    if (mine(t)) kick(rt, v, false);
  };

  return {
    master, music, duck, drums, sfx, automate,
    kick: kickAt,
    clap: at(clap), snare: at(snare), hat: at(hat), sleigh: at(sleigh), taiko: at(taiko), crash: at(crash),
    bass: at(bass), drone: span(drone), stab: at(stab), pad: at(pad), bell: at(bell), marimba: at(marimba), pluck: at(pluck),
    reverseCym: (tEnd, dur = 1, v = 0.25) => { if (mine(tEnd - dur)) reverseCym(tEnd - offset, dur, v); },
    riser: span(riser), whoosh: at(whoosh), impact: at(impact), textHit: at(textHit), sparkle: at(sparkle),
    shimmer: at(shimmer), bubble: at(bubble), squelch: at(squelch), pour: span(pour), splat: at(splat),
    sizzle: span(sizzle), crunch: at(crunch), spin: at(spin), thud: at(thud), pop: at(pop), boing: at(boing), stamp: at(stamp),
  };
}
