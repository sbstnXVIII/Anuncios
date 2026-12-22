// Reproducción: la banda sonora se renderiza una vez y el reloj de audio manda sobre la imagen.
// Las locuciones en español se mezclan en vivo sobre la música, con ducking suave en cada frase.
import { renderSoundtrack } from './soundtrack.js';

export function createAudio(voiceTracks = []) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, gain = null, musicGain = null, voiceGain = null, src = null, buffer = null, startAt = 0, muted = false;
  let voiceSrcs = [];
  const t0 = performance.now();
  let renderMs = 0;
  const ready = renderSoundtrack()
    .then((b) => { buffer = b; renderMs = performance.now() - t0; return true; })
    .catch((err) => { console.error('No se pudo generar el audio', err); return false; });

  // ───── locuciones: decodificación perezosa (data URI) ─────
  let voices = null, voicesPromise = null;
  function decodeVoices() {
    if (voicesPromise) return voicesPromise;
    voicesPromise = (async () => {
      if (!voiceTracks.length) { voices = []; return voices; }
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ac = ctx || (Offline ? new Offline(1, 44100, 44100) : null);
      if (!ac) { voices = []; return voices; }
      const out = [];
      for (const v of voiceTracks) {
        try {
          const ab = await (await fetch(v.src)).arrayBuffer();
          out.push({ at: v.at, buf: await ac.decodeAudioData(ab) });
        } catch (err) { console.warn('Voz no decodificada en', v.at, err); }
      }
      voices = out;
      return voices;
    })();
    return voicesPromise;
  }
  decodeVoices();

  /** ducking: baja la música mientras suena cada frase */
  function duckEvents(g, when, offset, list, dur) {
    g.cancelScheduledValues(when);
    g.setValueAtTime(1, when);
    for (const v of list) {
      const into = Math.max(0, offset - v.at);
      if (offset >= v.at + v.buf.duration) continue;
      const tIn = when + Math.max(0, v.at - offset);
      const tOut = tIn + (v.buf.duration - into);
      if (tIn > when + dur) continue;
      g.setTargetAtTime(0.3, Math.max(when, tIn - 0.05), 0.07);
      g.setTargetAtTime(1, tOut + 0.15, 0.2);
    }
  }

  function ensure() {
    if (!ctx && AC) {
      // en iPhone el anuncio suena aunque el interruptor de silencio esté activo
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* no disponible */ }
      ctx = new AC({ latencyHint: 'interactive' });
      gain = ctx.createGain();
      gain.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.connect(gain);
      voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.85;
      voiceGain.connect(gain);
    }
    return ctx;
  }

  const api = {
    ready,
    get renderMs() { return renderMs; },
    get buffer() { return buffer; },
    get voices() { return decodeVoices(); },
    get active() { return !!(ctx && src); },
    get muted() { return muted; },
    /** mezcla final (música + voces con ducking) para captura: devuelve un AudioBuffer */
    async mixed() {
      await ready;
      const list = await decodeVoices();
      if (!buffer) return null;
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new Offline(2, buffer.length, buffer.sampleRate);
      const mg = oc.createGain();
      mg.connect(oc.destination);
      const ms = oc.createBufferSource(); ms.buffer = buffer; ms.connect(mg);
      duckEvents(mg.gain, 0, 0, list, buffer.duration);
      ms.start(0);
      const vg = oc.createGain(); vg.gain.value = 0.85; vg.connect(oc.destination);
      for (const v of list) {
        const vs = oc.createBufferSource(); vs.buffer = v.buf; vs.connect(vg);
        vs.start(v.at);
      }
      return oc.startRendering();
    },
    /** llamar dentro de un gesto del usuario (o para probar si hay autoplay) */
    unlock() {
      if (!ensure()) return Promise.resolve(false);
      if (ctx.state === 'running') return Promise.resolve(true);
      const timeout = new Promise((r) => setTimeout(r, 350));
      return Promise.race([ctx.resume().catch(() => {}), timeout]).then(() => ctx.state === 'running');
    },
    play(offset = 0) {
      if (!ensure() || !buffer) return false;
      api.stop();
      const list = voices || [];
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(musicGain);
      const when = ctx.currentTime + 0.08;
      startAt = when - offset;
      if (offset < buffer.duration) src.start(when, offset);
      duckEvents(musicGain.gain, when, offset, list, buffer.duration);
      for (const v of list) {
        if (offset >= v.at + v.buf.duration) continue;
        const vs = ctx.createBufferSource();
        vs.buffer = v.buf;
        vs.connect(voiceGain);
        vs.start(when + Math.max(0, v.at - offset), Math.max(0, offset - v.at));
        voiceSrcs.push(vs);
      }
      return true;
    },
    stop() {
      if (src) {
        try { src.stop(); } catch { /* ya detenido */ }
        src.disconnect();
        src = null;
      }
      for (const vs of voiceSrcs) {
        try { vs.stop(); } catch { /* ya detenido */ }
        vs.disconnect();
      }
      voiceSrcs = [];
    },
    /** posición de la línea de tiempo según lo que se está oyendo */
    time() {
      const latency = ctx.outputLatency || ctx.baseLatency || 0;
      return Math.max(0, ctx.currentTime - startAt - latency);
    },
    setMuted(m) {
      muted = m;
      if (gain) gain.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.03);
    },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
  };
  return api;
}
