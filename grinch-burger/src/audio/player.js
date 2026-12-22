// Reproducción: la banda sonora se renderiza una vez y el reloj de audio manda sobre la imagen.
import { renderSoundtrack } from './soundtrack.js';

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, gain = null, src = null, buffer = null, startAt = 0, muted = false;
  const t0 = performance.now();
  let renderMs = 0;
  const ready = renderSoundtrack()
    .then((b) => { buffer = b; renderMs = performance.now() - t0; return true; })
    .catch((err) => { console.error('No se pudo generar el audio', err); return false; });

  function ensure() {
    if (!ctx && AC) {
      // en iPhone el anuncio suena aunque el interruptor de silencio esté activo
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* no disponible */ }
      ctx = new AC({ latencyHint: 'interactive' });
      gain = ctx.createGain();
      gain.connect(ctx.destination);
    }
    return ctx;
  }

  const api = {
    ready,
    get renderMs() { return renderMs; },
    get buffer() { return buffer; },
    get active() { return !!(ctx && src); },
    get muted() { return muted; },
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
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(gain);
      const when = ctx.currentTime + 0.08;
      startAt = when - offset;
      if (offset < buffer.duration) src.start(when, offset);
      return true;
    },
    stop() {
      if (!src) return;
      try { src.stop(); } catch { /* ya detenido */ }
      src.disconnect();
      src = null;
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
