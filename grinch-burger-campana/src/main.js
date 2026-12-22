// ─────────────────────────────────────────────────────────────────────────────
// THE GRINCH BURGER — campaña cinematográfica (35 s, 9:16)
// Motor Canvas 2D determinista: renderAt(t) es función pura del tiempo, lo que
// permite capturar el MP4 frame a frame con sincronía exacta de audio.
// ─────────────────────────────────────────────────────────────────────────────
import { FONT_DATA } from './fonts.gen.js';
import { renderMix, VOICE_CUES, DURATION } from './audio.js';

const W = 1080, H = 1920, D = DURATION;
const $ = (id) => document.getElementById(id);
const canvas = $('gl'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const STILL = params.has('still');

// ── Utilidades ────────────────────────────────────────────────────────────────
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const ss = (a, b, x) => { const p = clamp((x - a) / (b - a), 0, 1); return p * p * (3 - 2 * p); };
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const easeInQ = (p) => p * p;
const easeInOut = (p) => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const backOut = (p, c = 1.70158) => 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
const seg = (t, t0, t1) => clamp((t - t0) / (t1 - t0), 0, 1);
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Assets ────────────────────────────────────────────────────────────────────
const IMG = {
  hero: '../assets/plates/hero-dark.jpg',
  cheese: '../assets/plates/macro-cheese.jpg',
  patty: '../assets/plates/macro-patty.jpg',
  bacon: '../assets/plates/macro-bacon.jpg',
  sauce: '../assets/plates/macro-sauce.jpg',
  bun: '../assets/plates/macro-bun.jpg',
  explosion: '../assets/plates/explosion.jpg',
  final: '../assets/plates/final-hero.jpg',
};
const images = {};
const loadImg = (src) => new Promise((res, rej) => {
  const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
});

async function loadFonts() {
  for (const f of FONT_DATA) {
    const face = new FontFace(f.family, `url(data:font/woff2;base64,${f.data})`, { weight: String(f.weight) });
    document.fonts.add(face);
    try { await face.load(); } catch { /* noop */ }
  }
  await document.fonts.ready;
}

// ── Sprites procedurales ──────────────────────────────────────────────────────
function glowSprite(r, g, b) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.4, `rgba(${r},${g},${b},0.45)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  return c;
}
const SPR = { white: null, green: null, gold: null, red: null };
function drawGlow(kind, x, y, r, alpha, comp = 'lighter') {
  ctx.save(); ctx.globalCompositeOperation = comp; ctx.globalAlpha = alpha;
  ctx.drawImage(SPR[kind], x - r, y - r, r * 2, r * 2); ctx.restore();
}
let vignette = null, grainPat = null, splatSpr = null;
function makeOverlays() {
  vignette = document.createElement('canvas'); vignette.width = 540; vignette.height = 960;
  const v = vignette.getContext('2d');
  const gr = v.createRadialGradient(270, 480, 300, 270, 480, 720);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
  v.fillStyle = gr; v.fillRect(0, 0, 540, 960);
  const gc = document.createElement('canvas'); gc.width = gc.height = 256;
  const g = gc.getContext('2d'); const img = g.createImageData(256, 256);
  const rnd = mulberry(42);
  for (let i = 0; i < img.data.length; i += 4) {
    const v2 = 110 + rnd() * 90;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v2; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainPat = ctx.createPattern(gc, 'repeat');
  // Salpicadura pre-renderizada (con blur una sola vez, no por frame)
  splatSpr = document.createElement('canvas'); splatSpr.width = 1000; splatSpr.height = 360;
  const sx = splatSpr.getContext('2d');
  try { sx.filter = 'blur(5px)'; } catch { /* noop */ }
  for (const b of SPLAT) {
    sx.fillStyle = 'rgba(35,170,80,0.5)';
    sx.beginPath(); sx.ellipse(500 + b.dx, 180 + b.dy, b.rx, b.ry, 0, 0, 6.283); sx.fill();
  }
  try { sx.filter = 'none'; } catch { /* noop */ }
  const sgg = sx.createRadialGradient(500, 180, 10, 500, 180, 300);
  sgg.addColorStop(0, 'rgba(120,240,150,0.45)'); sgg.addColorStop(1, 'rgba(120,240,150,0)');
  sx.fillStyle = sgg;
  sx.beginPath(); sx.ellipse(500, 180, 300, 100, 0, 0, 6.283); sx.fill();
}

// ── Partículas deterministas ──────────────────────────────────────────────────
const SNOW = [], SPARKS = [], STARS = [];
{
  const rnd = mulberry(1234);
  for (let i = 0; i < 120; i++) SNOW.push({ x: rnd() * W, y: rnd() * (H + 120), s: 2 + rnd() * 4, vy: 45 + rnd() * 80, ph: rnd() * 6.28, dr: 14 + rnd() * 26 });
  for (let i = 0; i < 46; i++) STARS.push({ x: 60 + rnd() * (W - 120), y: 80 + rnd() * (H - 160), s: 8 + rnd() * 20, ph: rnd() * 6.28, f: 1.4 + rnd() * 2.4 });
  for (let i = 0; i < 60; i++) SPARKS.push({ x: 120 + rnd() * (W - 240), y: 500 + rnd() * 900, ph: rnd() * 6.28, f: 6 + rnd() * 9, len: 16 + rnd() * 42 });
}
function drawSnow(t, density = 1, alpha = 0.85) {
  ctx.save(); ctx.fillStyle = '#ffffff';
  const n = Math.floor(SNOW.length * clamp(density, 0, 1));
  for (let i = 0; i < n; i++) {
    const f = SNOW[i];
    const y = ((f.y + t * f.vy) % (H + 120)) - 60;
    const x = f.x + Math.sin(t * 0.9 + f.ph) * f.dr;
    ctx.globalAlpha = alpha * (0.35 + 0.65 * ((i * 37) % 10) / 10);
    ctx.beginPath(); ctx.arc(x, y, f.s, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}
function drawStars(t, amt = 1) {
  ctx.save();
  for (const s of STARS) {
    const tw = Math.max(0, Math.sin(t * s.f + s.ph));
    if (tw < 0.55) continue;
    const r = s.s * (0.5 + tw * 0.7), a = (tw - 0.55) / 0.45 * 0.8 * amt;
    ctx.globalAlpha = a; ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - r); ctx.quadraticCurveTo(s.x, s.y, s.x + r, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r); ctx.quadraticCurveTo(s.x, s.y, s.x - r, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r); ctx.fill();
  }
  ctx.restore();
}
function drawSparks(t) {
  ctx.save(); ctx.strokeStyle = '#ffb347'; ctx.lineCap = 'round';
  for (const s of SPARKS) {
    const cyc = (t * s.f + s.ph) % 6.28;
    const a = Math.max(0, Math.sin(cyc));
    if (a < 0.72) continue;
    ctx.globalAlpha = (a - 0.72) / 0.28 * 0.75; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + 14, s.y - s.len * a); ctx.stroke();
  }
  ctx.restore();
}
const CONFETTI = [];
{
  const rnd = mulberry(777);
  const cols = ['#2ecc5a', '#ffd159', '#e0261c', '#ffffff', '#ff9500'];
  for (let i = 0; i < 120; i++) {
    const ang = rnd() * 6.283, sp = 240 + rnd() * 620;
    CONFETTI.push({ vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 260, rot: rnd() * 6.28, vr: (rnd() - 0.5) * 9, w: 9 + rnd() * 12, h: 5 + rnd() * 8, col: cols[i % cols.length], delay: rnd() * 0.12 });
  }
}
function drawConfetti(t, t0) {
  const dt = t - t0; if (dt < 0 || dt > 2.6) return;
  ctx.save();
  for (const p of CONFETTI) {
    const d = dt - p.delay; if (d < 0) continue;
    const x = W / 2 + p.vx * d, y = 980 + p.vy * d + 340 * d * d;
    if (y > H + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + p.vr * d);
    ctx.globalAlpha = clamp(1 - (d - 1.8) / 0.8, 0, 1);
    ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  ctx.restore();
}
function drawSteam(t, cx, baseY, spread, n = 10, alpha = 0.1) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const ph = (i / n + t * 0.11) % 1;
    const x = cx + Math.sin(i * 12.9 + ph * 6) * spread + ph * 40 * Math.sin(i * 3.7);
    const y = baseY - ph * 560;
    const r = 50 + ph * 150;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * alpha;
    ctx.drawImage(SPR.white, x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// ── Dibujo base ───────────────────────────────────────────────────────────────
function drawCover(img, zoom = 1, ox = 0, oy = 0, alpha = 1) {
  if (!img) return;
  const w = W * zoom, h = H * zoom;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(img, W / 2 + ox - w / 2, H / 2 + oy - h / 2, w, h);
  ctx.restore();
}
function whipCover(img, zoom, ox, oy, whipP, dir = 1) {
  // whipP: 0 = en plena entrada (desplazada), 1 = asentada
  if (whipP >= 1) { drawCover(img, zoom, ox, oy, 1); return; }
  const off = (1 - easeOut(whipP)) * 300 * dir;
  drawCover(img, zoom, ox - 150 * dir, oy, 0.28);
  drawCover(img, zoom, ox - 70 * dir, oy, 0.55);
  drawCover(img, zoom, ox + off, oy, 1);
}
function overlayVignetteGrain(t) {
  ctx.drawImage(vignette, 0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05;
  ctx.translate(-((Math.floor(t * 57) % 256)), -((Math.floor(t * 41) % 256)));
  ctx.fillStyle = grainPat;
  ctx.fillRect(-256, -256, W + 512, H + 512);
  ctx.restore();
}
function flash(color, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H); ctx.restore();
}
function shineBand(cx, cy, w, h, t, t0, dur = 0.9, rot = -0.35, alpha = 0.5, clip = null) {
  const p = seg(t, t0, t0 + dur); if (p <= 0 || p >= 1) return;
  ctx.save();
  if (clip) { clip(); }
  ctx.translate(cx, cy); ctx.rotate(rot);
  const bw = w * 0.36, x = lerp(-w / 2 - bw, w / 2 + bw, p) - bw / 2;
  const g = ctx.createLinearGradient(x, 0, x + bw, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = g; ctx.fillRect(x, -h, bw, h * 2);
  ctx.restore();
}

// ── Tipografía cinética ───────────────────────────────────────────────────────
const FONT = (fam, size, w = 400) => `${w} ${size}px "${fam}", sans-serif`;
function trackedWidth(text, size, fam, tracking, weight = 400) {
  ctx.font = FONT(fam, size, weight);
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + tracking;
  return w - tracking;
}
function drawTracked(text, cx, cy, o) {
  const { size, fam = 'Anton', weight = 400, tracking = 0, fill = '#fff', stroke = null, sw = 0,
    extrude = 0, exColor = 'rgba(6,30,12,0.9)', alpha = 1, scale = 1, rot = 0, snow = false } = o;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.globalAlpha = alpha; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = FONT(fam, size, weight);
  const total = trackedWidth(text, size, fam, tracking, weight);
  const drawPass = (dx, dy, style, doStroke) => {
    let x = -total / 2 + dx;
    for (const ch of text) {
      const cw = ctx.measureText(ch).width;
      if (style) ctx.fillStyle = style;
      ctx.fillText(ch, x, dy);
      if (doStroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeText(ch, x, dy); }
      x += cw + tracking;
    }
  };
  if (extrude > 0) {
    const steps = Math.max(2, Math.round(extrude / 3));
    for (let i = steps; i >= 1; i--) drawPass(i * 3, i * 3, exColor, false);
  }
  if (snow) drawPass(0, -size * 0.075, '#ffffff', false);
  const grad = ctx.createLinearGradient(0, -size * 0.62, 0, size * 0.62);
  if (Array.isArray(fill)) for (const [p, c] of fill) grad.addColorStop(p, c);
  drawPass(0, 0, grad, true);
  ctx.restore();
}
const slam = (t, t0, dur = 0.45) => {
  const p = seg(t, t0, t0 + dur);
  return { s: p <= 0 ? 1.38 : lerp(1.38, 1, backOut(p, 1.4)), a: clamp(p * 3, 0, 1) };
};
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const GREEN_GRAD = [[0, '#a5ffb0'], [0.45, '#4fe06a'], [1, '#14a047']];
const GOLD_GRAD = [[0, '#fff3c4'], [0.5, '#ffd159'], [1, '#e8960c']];
const WHITE_GRAD = [[0, '#ffffff'], [1, '#ffe9c9']];

function drawRibbon(cx, cy, w, h, text, t, t0, size = 96) {
  const { s, a } = slam(t, t0, 0.5);
  if (a <= 0) return;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.globalAlpha = a;
  // colas
  ctx.fillStyle = '#084d22';
  ctx.beginPath(); ctx.moveTo(-w / 2 - 64, -h * 0.28); ctx.lineTo(-w / 2, -h * 0.42); ctx.lineTo(-w / 2, h * 0.42); ctx.lineTo(-w / 2 - 64, h * 0.28); ctx.lineTo(-w / 2 - 34, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w / 2 + 64, -h * 0.28); ctx.lineTo(w / 2, -h * 0.42); ctx.lineTo(w / 2, h * 0.42); ctx.lineTo(w / 2 + 64, h * 0.28); ctx.lineTo(w / 2 + 34, 0); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#23b954'); g.addColorStop(1, '#0b6e32');
  rr(-w / 2, -h / 2, w, h, 14); ctx.fillStyle = g; ctx.fill();
  ctx.setLineDash([11, 9]); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  rr(-w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 9); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  drawTracked(text, cx, cy + 4, { size, tracking: size * 0.14, fill: WHITE_GRAD, extrude: 5, exColor: 'rgba(3,40,16,0.85)', alpha: a, scale: s });
}
function drawCircularText(text, cx, cy, r, centerAngle, flip, size, color, fam = 'Montserrat', weight = 800) {
  ctx.save(); ctx.font = FONT(fam, size, weight); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const total = trackedWidth(text, size, fam, size * 0.18, weight);
  let ang = centerAngle - (total / r) / 2;
  for (const ch of text) {
    const cw = ctx.measureText(ch).width + size * 0.18;
    const a = ang + (cw / 2) / r;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(flip ? a - Math.PI / 2 : a + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    ang += cw / r;
  }
  ctx.restore();
}
function drawBadge(cx, cy, t, t0) {
  const pop = seg(t, t0, t0 + 0.5); if (pop <= 0) return;
  const s = backOut(pop, 1.6);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 0.5) * 0.05);
  // estrella
  ctx.beginPath();
  const N = 28;
  for (let i = 0; i < N * 2; i++) {
    const r = i % 2 ? 132 : 152, a = (i / (N * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -150, 0, 150);
  g.addColorStop(0, '#ffe9a8'); g.addColorStop(0.5, '#ffd159'); g.addColorStop(1, '#eda20e');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(120,64,0,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 112, 0, 6.283); ctx.fillStyle = '#fff6e0'; ctx.fill();
  ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.strokeStyle = '#b97a0e';
  ctx.beginPath(); ctx.arc(0, 0, 96, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  drawTracked('EDICIÓN LIMITADA', cx, cy - 54, { size: 21, fam: 'Montserrat', weight: 800, tracking: 2, fill: '#0b6e32', alpha: pop, scale: s });
  drawTracked('¡NUEVO!', cx, cy + 2, { size: 62, tracking: 1, fill: [[0, '#ff7a5c'], [1, '#c40f06']], alpha: pop, scale: s });
  drawTracked('· NAVIDAD ·', cx, cy + 58, { size: 26, fam: 'Montserrat', weight: 800, tracking: 4, fill: '#0b6e32', alpha: pop, scale: s });
}
function drawCTA(cx, cy, bw, bh, text, t, t0) {
  const pop = seg(t, t0, t0 + 0.55); if (pop <= 0) return;
  const s = backOut(pop, 1.8) * (1 + 0.018 * Math.sin(Math.max(0, t - t0 - 0.55) * 3.2) * pop);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  g.addColorStop(0, '#f5402f'); g.addColorStop(0.55, '#d81f12'); g.addColorStop(1, '#a30d08');
  rr(-bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.stroke();
  ctx.restore();
  // brillo periódico (recortado a la píldora)
  const cyc = ((t - t0 - 0.5) % 2.4 + 2.4) % 2.4;
  if (cyc < 1.1) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    rr(-bw / 2, -bh / 2, bw, bh, bh / 2); ctx.clip();
    ctx.rotate(-0.4);
    const bx = lerp(-bw / 2 - 200, bw / 2 + 200, cyc / 1.1) - 90;
    const bg2 = ctx.createLinearGradient(bx, 0, bx + 180, 0);
    bg2.addColorStop(0, 'rgba(255,255,255,0)');
    bg2.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    bg2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = bg2;
    ctx.fillRect(bx, -bh, 180, bh * 2);
    ctx.restore();
  }
  drawTracked(text, cx, cy + bh * 0.04, { size: 80, tracking: 2, fill: WHITE_GRAD, extrude: 6, exColor: 'rgba(90,4,0,0.6)', alpha: pop, scale: s });
}

// ── Escena 1 · El gancho (0–4) ────────────────────────────────────────────────
function drawBauble(x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(2 - squash, squash);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.35, '#ffc94d'); g.addColorStop(0.75, '#e89a10'); g.addColorStop(1, '#9c6206');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#8a5a08'; ctx.fillRect(-r * 0.16, -r * 1.12, r * 0.32, r * 0.2);
  ctx.strokeStyle = '#8a5a08'; ctx.lineWidth = r * 0.06;
  ctx.beginPath(); ctx.arc(0, -r * 1.2, r * 0.13, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.2, r * 0.32, -0.5, 0, 6.283);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  ctx.restore();
}
const DROPS = [];
{ const rnd = mulberry(99); for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, sp = 160 + rnd() * 520; DROPS.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 300, r: 3 + rnd() * 8, green: rnd() > 0.35 }); } }
const SPLAT = [];
{ const rnd = mulberry(5); for (let i = 0; i < 18; i++) { const a = rnd() * 6.283, d = Math.pow(rnd(), 0.6); SPLAT.push({ dx: Math.cos(a) * d * 380, dy: Math.sin(a) * d * 105, rx: 30 + rnd() * 110, ry: 16 + rnd() * 46 }); } }
function scene1(t) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#051a0d'); bg.addColorStop(0.55, '#020b05'); bg.addColorStop(1, '#000');
  ctx.fillStyle = bg; ctx.fillRect(-60, -60, W + 120, H + 120);
  drawGlow('green', W / 2, 900 + Math.sin(t * 1.3) * 40, 760, 0.16 + 0.05 * Math.sin(t * 2.1));
  drawSnow(t, ss(0, 2.4, t) * 0.55, 0.7);
  // esfera dorada
  const fall = easeInQ(seg(t, 0.55, 1.35));
  let by = lerp(-220, 1492, fall);
  let squash = 1;
  if (t > 1.35 && t < 1.42) squash = 1 - 0.28 * Math.sin((t - 1.35) / 0.07 * Math.PI);
  if (t < 1.42) drawBauble(W / 2, by, 96, (t - 0.55) * 0.7, squash);
  // salpicadura al romper
  const dt = t - 1.4;
  if (dt > 0) {
    // mancha verde
    const grow = easeOut(seg(dt, 0, 0.7));
    ctx.save(); ctx.globalAlpha = 0.85 * (1 - ss(3.7, 4.05, t));
    ctx.drawImage(splatSpr, W / 2 - 500 * grow, 1520 - 180 * grow, 1000 * grow, 360 * grow);
    const gg = ctx.createRadialGradient(W / 2, 1520, 10, W / 2, 1520, 300 * grow);
    gg.addColorStop(0, 'rgba(120,240,150,0.5)'); gg.addColorStop(1, 'rgba(120,240,150,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.ellipse(W / 2, 1520, 300 * grow, 100 * grow, 0, 0, 6.283); ctx.fill();
    ctx.restore();
    // gotas
    ctx.save();
    for (const d of DROPS) {
      const x = W / 2 + d.vx * dt, y = 1492 + d.vy * dt + 900 * dt * dt;
      if (y > H + 30) continue;
      ctx.globalAlpha = clamp(1.4 - dt * 0.55, 0, 1) * (d.green ? 1 : 0.8);
      ctx.fillStyle = d.green ? '#4fe06a' : '#ffd159';
      ctx.beginPath(); ctx.arc(x, y, d.r, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    // anillo de choque
    const rp = seg(dt, 0, 0.8);
    if (rp < 1) {
      ctx.save(); ctx.globalAlpha = (1 - rp) * 0.7; ctx.strokeStyle = '#a5ffb0'; ctx.lineWidth = 8 * (1 - rp) + 2;
      ctx.beginPath(); ctx.ellipse(W / 2, 1500, 80 + rp * 560, (80 + rp * 560) * 0.36, 0, 0, 6.283); ctx.stroke();
      ctx.restore();
    }
    drawGlow('gold', W / 2, 1500, 380, clamp(0.5 - dt * 0.35, 0, 0.5));
  }
  drawStars(t, 0.7);
  // titulares
  const fadeOut = 1 - ss(3.72, 4.05, t);
  const sA = slam(t, 1.62, 0.5), sB = slam(t, 2.12, 0.5);
  if (sA.a > 0) drawTracked('ESTA NAVIDAD', W / 2, 520, { size: 158, tracking: 4, fill: WHITE_GRAD, stroke: 'rgba(6,40,18,0.9)', sw: 10, extrude: 12, scale: sA.s, alpha: sA.a * fadeOut });
  if (sB.a > 0) drawTracked('LLEGÓ ALGO DIFERENTE', W / 2, 680, { size: 88, tracking: 3, fill: GREEN_GRAD, stroke: 'rgba(3,30,10,0.9)', sw: 8, extrude: 10, scale: sB.s, alpha: sB.a * fadeOut });
}

// ── Escena 2 · La aparición (4–10) ────────────────────────────────────────────
function scene2(t) {
  const p = seg(t, 4, 10);
  const zoom = lerp(1.24, 1.07, easeInOut(p));
  drawCover(images.hero, zoom, 0, 60);
  // halo dorado tras la hamburguesa
  drawGlow('gold', W / 2, 1020, 620, 0.16 + 0.04 * Math.sin(t * 1.4));
  drawSteam(t, W / 2, 760, 150, 9, 0.09);
  // destello de impacto
  flash('#eaffea', clamp(0.42 * Math.exp(-(t - 4.6) * 6), 0, 0.42) * (t >= 4.6 ? 1 : 0));
  // wipe portal de entrada
  const wp = seg(t, 4.0, 4.65);
  if (wp < 1) {
    ctx.save();
    const rg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, lerp(1500, 180, wp));
    rg.addColorStop(0, 'rgba(3,26,12,0)');
    rg.addColorStop(0.75, `rgba(4,38,18,${0.96 * (1 - wp)})`);
    rg.addColorStop(1, `rgba(4,38,18,${0.96 * (1 - wp)})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  shineBand(W / 2, 560, 1300, 520, t, 5.3, 1.1, -0.3, 0.4);
  drawSnow(t, 0.35, 0.6);
  drawStars(t, 0.8);
  // titular
  const aTHE = ss(6.0, 6.45, t);
  if (aTHE > 0) drawTracked('T H E', W / 2, 198, { size: 54, fam: 'Montserrat', weight: 800, tracking: 26, fill: GOLD_GRAD, alpha: aTHE });
  const sG = slam(t, 6.2, 0.5);
  if (sG.a > 0) drawTracked('GRINCH', W / 2, 466, { size: 300, tracking: 2, fill: GREEN_GRAD, stroke: 'rgba(4,42,16,0.95)', sw: 16, extrude: 16, exColor: 'rgba(3,34,12,0.95)', snow: true, scale: sG.s, alpha: sG.a });
  drawRibbon(W / 2, 668, 620, 136, 'BURGER', t, 6.55, 92);
}

// ── Escena 3 · El antojo: macros (10–20) ──────────────────────────────────────
const MACROS = [
  { img: 'cheese', t0: 10.0, t1: 12.5, label: 'CHEDDAR DERRETIDO', z0: 1.16, z1: 1.3, oy: -170, steam: 0.10 },
  { img: 'patty', t0: 12.5, t1: 15.0, label: 'CARNE JUGOSA · RECIÉN HECHA', z0: 1.24, z1: 1.1, oy: 40, steam: 0.13 },
  { img: 'bacon', t0: 15.0, t1: 17.4, label: 'TOCINO CRUJIENTE', z0: 1.12, z1: 1.22, ox: 0, steam: 0.08 },
  { img: 'sauce', t0: 17.4, t1: 19.0, label: 'SALSA VERDE DE LA CASA', z0: 1.07, z1: 1.2, oy: 130, steam: 0.05 },
  { img: 'bun', t0: 19.0, t1: 20.0, label: 'PAN VERDE ARTESANAL', z0: 1.34, z1: 1.14, oy: 190, steam: 0.12 },
];
function macroLabel(text, pSeg, fadeIn, fadeOut) {
  const a = clamp(Math.min(fadeIn, fadeOut), 0, 1);
  if (a <= 0) return;
  const x = 72, y = 1696;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = '#4fe06a';
  ctx.beginPath(); ctx.arc(x + 9, y - 4, 9, 0, 6.283); ctx.fill();
  ctx.restore();
  const tw2 = trackedWidth(text, 37, 'Montserrat', 5, 800);
  drawTracked(text, x + 26 + tw2 / 2, y, { size: 37, fam: 'Montserrat', weight: 800, tracking: 5, fill: WHITE_GRAD, alpha: a });
  // subrayado de progreso
  ctx.save(); ctx.globalAlpha = a * 0.9;
  ctx.fillStyle = '#ffd159';
  ctx.fillRect(x + 2, y + 34, 300 * clamp(pSeg, 0, 1), 5);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 2 + 300 * clamp(pSeg, 0, 1), y + 34, 300 * (1 - clamp(pSeg, 0, 1)), 5);
  ctx.restore();
}
function scene3(t) {
  const m = MACROS.find((s) => t >= s.t0 && t < s.t1) || MACROS[MACROS.length - 1];
  const p = seg(t, m.t0, m.t1);
  const zoom = lerp(m.z0, m.z1, easeInOut(p));
  const ox = m.ox ? lerp(-m.ox, m.ox, easeInOut(p)) : 0;
  const oy = (m.oy || 0) + Math.sin(t * 0.7) * 6;
  const whipIn = seg(t, m.t0, m.t0 + 0.24);
  whipCover(images[m.img], zoom, ox, oy, whipIn, 1);
  if (m === MACROS[1]) drawSparks(t);
  if (m.steam) drawSteam(t, W / 2, 1150, 240, 9, m.steam);
  // viñeta cálida inferior para la etiqueta
  const lg = ctx.createLinearGradient(0, H - 420, 0, H);
  lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = lg; ctx.fillRect(0, H - 420, W, 420);
  macroLabel(m.label, p, ss(m.t0 + 0.25, m.t0 + 0.6, t), 1 - ss(m.t1 - 0.22, m.t1, t));
  // destello de salida hacia la explosión
  if (t > 19.85) flash('#ffffff', clamp((t - 19.85) / 0.15, 0, 1) * 0.85);
}

// ── Escena 4 · Explosión visual (20–28) ───────────────────────────────────────
function scene4(t) {
  const settle = seg(t, 20.0, 20.65);
  const zoom = lerp(lerp(1.26, 1.1, backOut(settle, 1.1)), 1.04, easeInOut(seg(t, 20.65, 28)));
  const oy = Math.sin(t * 0.85) * 10;
  const aIn = ss(19.95, 20.2, t);
  drawCover(images.explosion, zoom, 0, oy, aIn);
  flash('#ffffff', clamp(0.55 * Math.exp(-(t - 20.05) * 7), 0, 0.55) * (t >= 20.05 ? 1 : 0));
  drawConfetti(t, 20.15);
  drawSnow(t, 0.85, 0.9);
  drawStars(t, 1);
  drawGlow('gold', W / 2, 940, 700, 0.14 + 0.05 * Math.sin(t * 1.7));
  // anillo de choque
  const rp = seg(t, 20.08, 20.9);
  if (rp < 1 && rp > 0) {
    ctx.save(); ctx.globalAlpha = (1 - rp) * 0.6; ctx.strokeStyle = '#ffd159'; ctx.lineWidth = 7 * (1 - rp) + 2;
    ctx.beginPath(); ctx.ellipse(W / 2, 980, 100 + rp * 760, (100 + rp * 760) * 0.55, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
  }
  const fadeOut = 1 - ss(27.5, 28.15, t);
  const s1 = slam(t, 21.3, 0.45), s2 = slam(t, 21.55, 0.45);
  if (s1.a > 0) drawTracked('ESTA NAVIDAD', W / 2, 392, { size: 134, tracking: 3, fill: WHITE_GRAD, stroke: 'rgba(40,14,2,0.9)', sw: 12, extrude: 12, scale: s1.s, alpha: s1.a * fadeOut });
  if (s2.a > 0) drawTracked('SE PONE VERDE', W / 2, 590, { size: 172, tracking: 2, fill: GREEN_GRAD, stroke: 'rgba(4,42,16,0.95)', sw: 14, extrude: 14, exColor: 'rgba(3,34,12,0.95)', snow: true, scale: s2.s, alpha: s2.a * fadeOut });
  const l1 = seg(t, 24.6, 25.05), l2 = seg(t, 24.78, 25.23);
  if (l1 > 0) drawTracked('EL ANTOJO MÁS GRINCH', W / 2, 1408, { size: 98, tracking: 3, fill: GOLD_GRAD, stroke: 'rgba(40,20,2,0.9)', sw: 9, extrude: 9, scale: lerp(1.25, 1, backOut(l1, 1.4)), alpha: clamp(l1 * 3, 0, 1) * fadeOut });
  if (l2 > 0) drawTracked('DE LA TEMPORADA', W / 2, 1528, { size: 98, tracking: 3, fill: WHITE_GRAD, stroke: 'rgba(40,14,2,0.9)', sw: 9, extrude: 9, scale: lerp(1.25, 1, backOut(l2, 1.4)), alpha: clamp(l2 * 3, 0, 1) * fadeOut });
}

// ── Escena 5 · Presentación final (28–35) ─────────────────────────────────────
function scene5(t) {
  const xf = ss(28.0, 28.85, t);
  if (xf < 1) drawCover(images.explosion, lerp(1.05, 1.02, seg(t, 28, 35)), 0, 0, 1 - xf);
  const zoom = lerp(1.1, 1.0, easeInOut(seg(t, 28, 34.5)));
  drawCover(images.final, zoom, 0, 30, Math.max(xf, 0.001));
  drawSnow(t, 0.6, 0.85);
  drawStars(t, 0.7);
  drawGlow('gold', W / 2, 980, 640, 0.1 + 0.03 * Math.sin(t * 1.2));
  const aTHE = ss(29.1, 29.55, t);
  if (aTHE > 0) drawTracked('T H E', W / 2, 138, { size: 50, fam: 'Montserrat', weight: 800, tracking: 24, fill: GOLD_GRAD, alpha: aTHE });
  const sG = slam(t, 29.35, 0.5);
  if (sG.a > 0) drawTracked('GRINCH', W / 2, 404, { size: 288, tracking: 2, fill: GREEN_GRAD, stroke: 'rgba(4,42,16,0.95)', sw: 16, extrude: 16, exColor: 'rgba(3,34,12,0.95)', snow: true, scale: sG.s, alpha: sG.a });
  drawRibbon(W / 2, 596, 620, 136, 'BURGER', t, 29.75, 92);
  drawBadge(888, 1372, t, 30.15);
  // tagline (VERDE en dorado)
  const aTag = seg(t, 30.4, 30.9);
  if (aTag > 0) {
    const rise = (1 - easeOut(aTag)) * 46;
    const parts = [['EL SABOR MÁS ', WHITE_GRAD], ['VERDE', GOLD_GRAD], [' DE LA NAVIDAD', WHITE_GRAD]];
    let size = 52; const tracking = 2;
    let total = 0;
    for (const [txt] of parts) total += trackedWidth(txt, size, 'Montserrat', tracking, 800);
    if (total > 980) { size = Math.floor(size * 980 / total); total = 0; for (const [txt] of parts) total += trackedWidth(txt, size, 'Montserrat', tracking, 800); }
    let x = W / 2 - total / 2;
    ctx.save(); ctx.globalAlpha = clamp(aTag * 2.4, 0, 1);
    for (const [txt, fill] of parts) {
      const w = trackedWidth(txt, size, 'Montserrat', tracking, 800);
      drawTracked(txt, x + w / 2, 1586 + rise, { size, fam: 'Montserrat', weight: 800, tracking, fill, extrude: 5, exColor: 'rgba(20,8,2,0.8)' });
      // drawTracked centra: compensamos con translate manual vía x
      x += w;
    }
    ctx.restore();
  }
  drawCTA(W / 2, 1748, 780, 152, '¡PRUÉBALA AHORA!', t, 31.6);
}

// ── Render principal ──────────────────────────────────────────────────────────
let curT = 0;
function draw(t) {
  const S = canvas.height / H;
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#020b05'; ctx.fillRect(-80, -80, W + 160, H + 160);
  if (t < 4) scene1(t);
  else if (t < 10) scene2(t);
  else if (t < 20) scene3(t);
  else if (t < 28) scene4(t);
  else scene5(t);
  overlayVignetteGrain(t);
  curT = t;
}

// ── Arranque: assets, fuentes y mezcla de audio ───────────────────────────────
const bar = $('bar'), msg = $('msg'), loader = $('loader');
const progress = async (p, label) => {
  bar.style.transform = `scaleX(${p})`;
  if (label) msg.textContent = label;
  await new Promise((r) => setTimeout(r, 30));
};
let mixBuffer = null, ready = false;

async function boot() {
  await progress(0.08, 'Tipografía…');
  await loadFonts();
  SPR.white = glowSprite(255, 255, 255);
  SPR.green = glowSprite(110, 255, 150);
  SPR.gold = glowSprite(255, 210, 110);
  SPR.red = glowSprite(255, 90, 70);
  makeOverlays();
  const names = Object.keys(IMG);
  let done = 0;
  await Promise.all(names.map(async (k) => {
    images[k] = await loadImg(IMG[k]);
    done++;
    await progress(0.12 + 0.5 * (done / names.length), 'Fotografía…');
  }));
  await progress(0.68, 'Mezclando audio…');
  const voiceData = [];
  for (const cue of VOICE_CUES) {
    const res = await fetch(cue.file);
    voiceData.push({ file: cue.file, data: await res.arrayBuffer() });
  }
  mixBuffer = await renderMix(voiceData);
  await progress(1, '¡Listo!');
  loader.classList.add('hide');
  fit();
  const t0p = params.get('t');
  draw(t0p ? parseFloat(t0p) : 0);
  ready = true;
  if (!STILL) startVisualClock();
}

// ── Transporte y audio en vivo ────────────────────────────────────────────────
let actx = null, srcNode = null, gainNode = null, startAt = 0;
let audioActive = false, muted = false;
let visT = 0, lastTs = 0, paused = false, visPlaying = false;

function ensureCtx() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100, latencyHint: 'interactive' });
    gainNode = actx.createGain(); gainNode.gain.value = muted ? 0 : 1;
    gainNode.connect(actx.destination);
  }
  return actx;
}
function startAudioAt(offset) {
  stopAudio();
  if (!mixBuffer) return;
  ensureCtx();
  srcNode = actx.createBufferSource(); srcNode.buffer = mixBuffer;
  srcNode.connect(gainNode);
  startAt = actx.currentTime + 0.06 - offset;
  srcNode.start(actx.currentTime + 0.06, Math.max(0, offset));
  audioActive = true;
}
function stopAudio() {
  if (srcNode) { try { srcNode.stop(); } catch { /* noop */ } srcNode.disconnect(); srcNode = null; }
  audioActive = false;
}
const audioNow = () => (audioActive && actx ? actx.currentTime - startAt : -1);

function unlockAudio() {
  if (audioActive || !mixBuffer) return;
  ensureCtx();
  if (actx.state === 'suspended' && !paused) actx.resume().catch(() => {});
  startAudioAt(visT);
  updatePlayIcon();
}
function restart() {
  visT = 0;
  if (audioActive) startAudioAt(0);
  if (paused) setPaused(false, true);
  draw(0);
}
function setPaused(p, silent = false) {
  if (p === paused && !silent) return;
  paused = p;
  if (actx && audioActive) { p ? actx.suspend().catch(() => {}) : actx.resume().catch(() => {}); }
  lastTs = performance.now();
  updatePlayIcon();
}
function updatePlayIcon() {
  $('playBtn').textContent = paused ? '▶' : '❚❚';
  $('muteBtn').textContent = muted ? '🔇' : '🔊';
}
function startVisualClock() {
  visPlaying = true;
  lastTs = performance.now();
  const t0p = params.get('t');
  visT = t0p ? parseFloat(t0p) : 0;
  const loop = (ts) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!paused) {
      const at = audioNow();
      if (audioActive && at >= 0) visT = at;
      else visT += dt;
      if (visT >= D) { restart(); return; }
      draw(visT);
    }
  };
  requestAnimationFrame(loop);
}

function fit() {
  const stage = $('stage');
  const r = stage.getBoundingClientRect();
  let th;
  const resP = params.get('res');
  if (resP) th = clamp(parseInt(resP, 10) || 960, 480, 1920);
  else th = clamp(Math.round((window.devicePixelRatio || 1) * r.height), 540, 1920);
  const tw = Math.max(2, Math.round((th * 9 / 16) / 2) * 2);
  if (canvas.width !== tw || canvas.height !== th) { canvas.width = tw; canvas.height = th; }
  draw(curT);
}
let fitTimer = null;
window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fit, 120); });

$('playBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  unlockAudio();
  setPaused(!paused);
});
$('muteBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  muted = !muted;
  if (gainNode) gainNode.gain.value = muted ? 0 : 1;
  updatePlayIcon();
});
$('restartBtn').addEventListener('click', (e) => { e.stopPropagation(); restart(); });
canvas.addEventListener('pointerdown', () => { unlockAudio(); });
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); unlockAudio(); setPaused(!paused); }
  else if (e.key === 'm' || e.key === 'M') { muted = !muted; if (gainNode) gainNode.gain.value = muted ? 0 : 1; updatePlayIcon(); }
  else if (e.key === 'r' || e.key === 'R') restart();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused) setPaused(true);
});

boot().catch((err) => {
  console.error(err);
  msg.textContent = 'Error al cargar el anuncio';
});

window.__campana = {
  renderAt: (t) => { draw(clamp(t, 0, D)); },
  get ready() { return ready; },
  get audioBuffer() { return mixBuffer; },
  duration: D,
  state: () => ({ t: curT, paused, audioActive, muted }),
};
