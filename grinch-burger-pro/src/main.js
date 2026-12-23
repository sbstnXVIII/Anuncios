// THE GRINCH BURGER — versión PRO (Motion Graphics con imágenes externas animadas).
//
// Dirección: las fotografías generadas con IA NO se muestran como diapositivas.
// Se extraen como recortes con alfa y viven como capas independientes dentro de
// una composición 2D animada como función pura del tiempo:
//   A · Misterio (tipografía cinética sobre la silueta entre humo)
//   B · Armado capa por capa (cada ingrediente vuela y aterriza con squash)
//   C · Exploded view con etiquetas y recomposición
//   D · Macros cinematográficos: placa con cámara lenta + recorte en primer plano
//   E · Hero shot final con título, insignia y CTA
// Todo el frame es draw(t): determinista, así la captura a MP4 es reproducible.
import { FONT_DATA } from './fonts.gen.js';
import { IMG, VOICES } from './assets.js';
import { CUE, DURATION, W, H } from './show/cues.js';
import {
  clamp, lerp, seg, mulberry32, TAU,
  easeOutCubic, easeInCubic, easeInOutCubic, easeOutBack, easeOutElastic,
} from './core/util.js';
import { renderSoundtrack } from './audio/soundtrack.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seekMode = params.has('still') || params.has('t');
let frameT = seekMode ? Number(params.get('t') || 0) : 0;
let captureScale = 1;

const CREAM = '#fff3d9';
const LIME_A = '#f2ffb0', LIME_B = '#8ed81a', LIME_C = '#57a30d';
const RED_A = '#ff8a4d', RED_B = '#e01030';
const INK = '#04230f';

/* ─────────────── utilidades de dibujo ─────────────── */
function fitCanvas() { canvas.width = Math.round(W * captureScale); canvas.height = Math.round(H * captureScale); }
const rr = (x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
function drawCover(img, mul = 1, panX = 0, panY = 0, alpha = 1) {
  const s = Math.max(W / img.width, H / img.height) * mul;
  const dw = img.width * s, dh = img.height * s;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
  ctx.restore();
}
function vGradient(y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  return g;
}

/* ─────────────── carga ─────────────── */
const IMGS = {}, SIL = {}, SIL_DARK = {}, BLUR = {};
async function loadFonts() {
  await Promise.all(FONT_DATA.map(async (f) => {
    const bin = atob(f.data); const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const face = new FontFace(f.family, buf.buffer, { weight: String(f.weight) });
    await face.load(); document.fonts.add(face);
  }));
}
async function loadImages(onp) {
  const entries = Object.entries(IMG); let done = 0;
  await Promise.all(entries.map(async ([k, src]) => {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = src; });
    IMGS[k] = im; onp(++done / entries.length * 0.85);
  }));
}
function makeSil(img, color) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
function makeBlurred(img) {
  const sw = 180, sh = 320;
  const small = document.createElement('canvas'); small.width = sw; small.height = sh;
  small.getContext('2d').drawImage(img, 0, 0, sw, sh);
  const big = document.createElement('canvas'); big.width = W; big.height = H;
  const x = big.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(small, 0, 0, W, H);
  return big;
}

/* ─────────────── capas de la hamburguesa ─────────────── */
const LAND_KEY = { bunBottom: 'bottomBun', lettuce: 'lettuce', patty: 'patty', cheese: 'cheese', bacon: 'bacon', veggie: 'pickles', tomato: 'sauceTop', bunTop: 'topBun' };
const LAYERS = [
  { key: 'bunBottom', label: 'PAN VERDE', w: 660, squash: 0.60, entry: [-540, 430], rot: -0.28, side: 1 },
  { key: 'lettuce', label: 'LECHUGA FRESCA', w: 700, squash: 0.42, entry: [-820, -60], rot: 0.32, side: -1 },
  { key: 'patty', label: 'CARNE A LA PARRILLA', w: 680, squash: 0.62, entry: [820, 160], rot: 0.24, side: 1 },
  { key: 'cheese', label: 'CHEDDAR FUNDIDO', w: 740, squash: 0.42, entry: [860, -280], rot: -0.34, side: -1 },
  { key: 'bacon', label: 'TOCINO CRUJIENTE', w: 690, squash: 0.58, entry: [-860, -40], rot: 0.30, side: 1 },
  { key: 'veggie', label: 'CEBOLLA Y PEPINILLOS', w: 630, squash: 0.48, entry: [760, -460], rot: -0.22, side: -1 },
  { key: 'tomato', label: 'TOMATE FRESCO', w: 580, squash: 0.44, entry: [-680, -560], rot: 0.36, side: 1 },
  { key: 'bunTop', label: 'PAN CON AJONJOLÍ', w: 700, squash: 0.70, entry: [260, -1020], rot: 0.20, side: -1 },
];
let CENTROID_Y = 700;
function computeSlots() {
  let cursor = 1520;
  for (const L of LAYERS) {
    const img = IMGS[L.key];
    L.h = img.height * (L.w / img.width) * L.squash;
    L.cy = cursor - L.h / 2;
    cursor -= L.h * 0.58;
  }
  const top = LAYERS[LAYERS.length - 1];
  CENTROID_Y = (1520 + (top.cy - top.h / 2)) / 2;
}

function groupAt(t) {
  let s = 1, dx = 0, dy = 0, rot = 0, alpha = 1;
  if (t < 3) {
    const p = seg(t, 1.7, 1.1, easeOutCubic);
    s = 0.62 + 0.18 * p; dy = 210 - 50 * p; alpha = p;
  } else if (t < 5.35) {
    const p = Math.min(seg(t, 3, 0.75, easeOutElastic), 1);
    s = 0.8 * (0.72 + 0.28 * p); dy = 120;
    if (t > 3) s *= 1 + 0.05 * Math.exp(-(t - 3) * 3.5) * Math.cos((t - 3) * 14);
  } else if (t < 5.6) {
    const p = seg(t, 5.35, 0.25, easeInCubic);
    s = 0.8 * (1 + p * 1.1); dy = 120; alpha = 1 - p * 0.65;
  } else if (t < 12.75) {
    s = 0.86; dy = 150;
    if (t > 12.15) s *= 1 + 0.035 * Math.exp(-(t - 12.15) * 4) * Math.cos((t - 12.15) * 16);
  } else if (t < 19.7) {
    s = 0.72; dy = 40;
    const orb = seg(t, 13, 3.2, easeInOutCubic);
    dx = Math.sin(orb * Math.PI) * 110; rot = Math.sin(orb * Math.PI) * 0.035;
  } else if (t < 20) {
    const p = seg(t, 19.7, 0.3, easeInCubic);
    s = 0.72 * (1 + p * 1.4); dy = 40 - p * 100; alpha = 1 - p;
  } else if (t < 27.8) {
    alpha = 0;
  } else {
    const p = Math.min(seg(t, 27.8, 0.9, easeOutElastic), 1);
    s = 0.62 * (0.8 + 0.2 * p); dy = 252 + Math.sin(t * 1.25) * 10; rot = Math.sin(t * 0.6) * 0.012;
    if (t > 34.1) s *= 1 + 0.025 * Math.exp(-(t - 34.1) * 2.5) * Math.cos((t - 34.1) * 9);
  }
  return { s, dx, dy, rot, alpha };
}

function landPulse(t, land) {
  if (t < land) return 0;
  const d = t - land;
  return Math.exp(-d * 5) * Math.cos(d * 15);
}
function statesAt(t) {
  return LAYERS.map((L, i) => {
    const st = { x: 540, y: L.cy, rot: 0, alpha: 1, sq: 1, sx: 1, flying: false };
    if (t >= 5.6 && t < 12.75) {
      const land = CUE.land[LAND_KEY[L.key]];
      const p = seg(t, land - 0.55, 0.55, easeOutCubic);
      st.x = 540 + L.entry[0] * (1 - p);
      st.y = L.cy + L.entry[1] * (1 - p);
      st.rot = L.rot * (1 - p);
      st.alpha = seg(t, land - 0.9, 0.3, easeOutCubic);
      st.flying = p < 1;
      const pu = landPulse(t, land);
      st.sq = 1 - 0.16 * pu; st.sx = 1 + 0.11 * pu;
      if (t > land) st.rot = Math.sin(t * 2 + i * 1.7) * 0.008;
    } else if (t >= 12.75 && t < 20) {
      const land2 = CUE.land2[LAND_KEY[L.key]];
      const ex = seg(t, 12.75 + i * 0.05, 0.8, easeOutCubic) * (1 - seg(t, land2 - 0.5, 0.5, easeInOutCubic));
      st.explode = ex;
      st.x = 540 + Math.sin(i * 2.1) * 46 * ex;
      st.y = L.cy + (L.cy - CENTROID_Y) * 0.42 * ex;
      st.rot = Math.sin(i * 2.1) * 0.07 * ex + Math.sin(t * 1.6 + i) * 0.01;
      const pu = landPulse(t, land2);
      st.sq = 1 - 0.12 * pu; st.sx = 1 + 0.08 * pu;
    } else if (t >= 27.8) {
      st.rot = Math.sin(t * 0.8 + i * 1.3) * 0.01;
      st.sq = 1 + Math.sin(t * 2 + i) * 0.008;
    }
    st.def = L;
    return st;
  });
}

function drawLayerImg(img, x, y, w, squash, rot, alpha, sx = 1, sq = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.scale((w / img.width) * sx, (w / img.width) * squash * sq);
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

function drawBurger(t, { silhouette = false } = {}) {
  const g = groupAt(t);
  if (g.alpha <= 0 && !silhouette) return [];
  const states = statesAt(t);
  ctx.save();
  ctx.translate(W / 2 + g.dx, H / 2 + g.dy);
  ctx.rotate(g.rot * (silhouette ? 0 : 1));
  ctx.scale(g.s, g.s);
  ctx.translate(-540, -960);
  if (!silhouette) {
    const sh = ctx.createRadialGradient(540, 1565, 40, 540, 1565, 460);
    sh.addColorStop(0, `rgba(0,0,0,${0.5 * g.alpha})`); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(540, 1565); ctx.scale(1, 0.18); ctx.translate(-540, -1565);
    ctx.fillStyle = sh; ctx.fillRect(60, 1330, 960, 470); ctx.restore();
  }
  const order = states.map((s, i) => i).sort((a, b) => (states[a].flying === states[b].flying ? a - b : states[a].flying ? 1 : -1));
  for (const i of order) {
    const st = states[i], L = st.def;
    const a = st.alpha * g.alpha;
    if (a <= 0.004) { st.screenX = 0; st.screenY = 0; continue; }
    if (silhouette) {
      drawLayerImg(SIL_DARK[L.key], st.x, st.y, L.w, L.squash, st.rot, a * 0.92);
    } else {
      drawLayerImg(SIL[L.key], st.x, st.y + 18, L.w, L.squash, st.rot, a * 0.3, st.sx, st.sq);
      drawLayerImg(IMGS[L.key], st.x, st.y, L.w, L.squash, st.rot, a, st.sx, st.sq);
    }
    st.screenX = W / 2 + g.dx + (st.x - 540) * g.s;
    st.screenY = H / 2 + g.dy + (st.y - 960) * g.s;
    st.screenW = L.w * g.s;
  }
  ctx.restore();
  return states;
}

/* ─────────────── partículas deterministas ─────────────── */
const rnd = mulberry32(20261225);
const SNOW = Array.from({ length: 90 }, () => ({ x: rnd() * W, y: rnd() * H, r: 1.4 + rnd() * 3.4, sp: 16 + rnd() * 32, ph: rnd() * TAU, sw: 6 + rnd() * 16 }));
const CONFETTI = Array.from({ length: 80 }, () => ({ x: rnd() * W, y: rnd() * H, w: 9 + rnd() * 13, h: 5 + rnd() * 8, sp: 60 + rnd() * 90, ph: rnd() * TAU, vr: (rnd() - 0.5) * 4, c: ['#9ad81e', '#fff3d9', '#e01030', '#ffd159'][Math.floor(rnd() * 4)] }));
const SPARKS = Array.from({ length: 46 }, () => ({ x: 60 + rnd() * (W - 120), y: 120 + rnd() * 1500, r: 6 + rnd() * 13, ph: rnd() * TAU, sp: 1.6 + rnd() * 2.4 }));
const STEAM = Array.from({ length: 12 }, () => ({ x: 240 + rnd() * 600, y: 900 + rnd() * 500, r: 60 + rnd() * 130, sp: 0.14 + rnd() * 0.12, ph: rnd() * TAU }));

function snowAlphaAt(t) {
  if (t < 3) return 0.35;
  if (t < 5.6) return 0.5;
  if (t < 12.75) return 0.22;
  if (t < 20) return 0.3;
  if (t < 27.8) return 0.16;
  return 0.8;
}
function drawSnow(t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save(); ctx.fillStyle = '#eaffea';
  for (const f of SNOW) {
    const y = ((f.y + t * f.sp) % (H + 80) + H + 80) % (H + 80) - 40;
    const x = f.x + Math.sin(t * 0.7 + f.ph) * f.sw;
    ctx.globalAlpha = alpha * (0.4 + 0.6 * Math.abs(Math.sin(f.ph)));
    ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawSparks(t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save(); ctx.fillStyle = '#d8ff9e';
  for (const s of SPARKS) {
    const tw = Math.pow(Math.max(0, Math.sin(t * s.sp + s.ph)), 3) * alpha;
    if (tw < 0.02) continue;
    const r = s.r * (0.5 + tw * 0.7);
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - r); ctx.quadraticCurveTo(s.x, s.y, s.x + r, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r); ctx.quadraticCurveTo(s.x, s.y, s.x - r, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r); ctx.fill();
  }
  ctx.restore();
}
function drawSteam(t, alpha, cyBase = 1250) {
  if (alpha <= 0.01) return;
  ctx.save();
  for (const p of STEAM) {
    const cyc = ((t * p.sp + p.ph) % 1 + 1) % 1;
    const y = cyBase + 260 - cyc * 560;
    const x = p.x + Math.sin(t * 0.8 + p.ph * 9) * 40;
    const r = p.r * (0.7 + cyc * 0.7);
    const a = alpha * 0.10 * Math.sin(cyc * Math.PI);
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(230,255,230,${a})`); g.addColorStop(1, 'rgba(230,255,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawConfetti(t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  for (const c of CONFETTI) {
    const y = ((c.y + t * c.sp) % (H + 120) + H + 120) % (H + 120) - 60;
    const x = c.x + Math.sin(t * 1.1 + c.ph) * 26;
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.ph + t * c.vr);
    ctx.globalAlpha = alpha; ctx.fillStyle = c.c;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * (0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + c.ph))));
    ctx.restore();
  }
  ctx.restore();
}

/* ─────────────── tipografía cinética ─────────────── */
const widthCache = new Map();
function textWidths(word, font, tracking) {
  const key = font + '|' + tracking + '|' + word;
  let w = widthCache.get(key);
  if (!w) {
    ctx.save(); ctx.font = font;
    const widths = [...word].map((ch) => ctx.measureText(ch).width);
    ctx.restore();
    w = { widths, total: widths.reduce((a, b) => a + b, 0) + tracking * (word.length - 1) };
    widthCache.set(key, w);
  }
  return w;
}
const FONT = (fam, size, wt = 400) => `${wt} ${size}px "${fam}", sans-serif`;

function drawKinetic(t, word, {
  x = 540, y = 500, fam = 'Anton', size = 100, wt = 400, tracking = 4,
  fill = CREAM, grad = null, stroke = null, strokeW = 0, extrude = 0, extrudeColor = INK,
  t0 = 0, stagger = 0.045, dur = 0.5, ease = (p) => easeOutBack(p, 1.5),
  exit = -1, exitDur = 0.3, rise = 130, rotAmt = 0.45, alpha = 1, align = 'center',
}) {
  const font = FONT(fam, size, wt);
  const { widths, total } = textWidths(word, font, tracking);
  const exitP = exit >= 0 ? seg(t, exit, exitDur, easeInCubic) : 0;
  if (exitP >= 1) return;
  let gradFill = fill;
  if (grad) {
    gradFill = ctx.createLinearGradient(0, y - size * 0.85, 0, y + size * 0.28);
    grad.forEach(([p, c]) => gradFill.addColorStop(p, c));
  }
  let cursorX = align === 'center' ? x - total / 2 : x;
  ctx.save();
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  [...word].forEach((ch, i) => {
    const lt = t0 + i * stagger;
    const rawP = clamp((t - lt) / dur);
    const appear = clamp((t - lt) / 0.16);
    const lx = cursorX + widths[i] / 2;
    cursorX += widths[i] + tracking;
    if (appear <= 0 && t < lt) return;
    const p = ease(rawP);
    const settle = clamp(rawP);
    const ly = y + (1 - settle) * rise * (1 - Math.max(0, p - 1) * 2) - exitP * 110;
    const rot = (1 - settle) * rotAmt * (i % 2 ? 1 : -1) + (p > 1 ? (p - 1) * (i % 2 ? -1 : 1) * 0.4 : 0);
    const sc = Math.max(0.02, p);
    ctx.save();
    ctx.translate(lx, ly); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.globalAlpha = alpha * appear * (1 - exitP);
    if (extrude > 0) {
      ctx.fillStyle = extrudeColor;
      for (let d = extrude * size / 100; d > 0; d -= 3) ctx.fillText(ch, 0, d);
    }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = strokeW || size * 0.17; ctx.strokeText(ch, 0, 0); }
    ctx.fillStyle = gradFill;
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

function drawScriptLine(t, text, { x = 540, y = 500, size = 90, fill = CREAM, t0 = 0, dur = 0.7, exit = -1, alpha = 1, stroke = null }) {
  const p = seg(t, t0, dur, easeOutCubic);
  const ex = exit >= 0 ? seg(t, exit, 0.3, easeInCubic) : 0;
  if (p <= 0 || ex >= 1) return;
  ctx.save();
  ctx.font = FONT('Yellowtail', size);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = alpha * p * (1 - ex);
  const yy = y + (1 - p) * 60 - ex * 70;
  ctx.translate(x, yy); ctx.scale(0.92 + 0.08 * p, 0.92 + 0.08 * p); ctx.translate(-x, -yy);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = size * 0.16; ctx.lineJoin = 'round'; ctx.strokeText(text, x, yy); }
  ctx.fillStyle = fill; ctx.fillText(text, x, yy);
  ctx.restore();
}

function drawStaticTracked(t, text, { x = 540, y = 200, fam = 'Montserrat', size = 30, wt = 800, tracking = 8, fill = CREAM, t0 = 0, dur = 0.6, exit = -1, alpha = 1 }) {
  const p = seg(t, t0, dur, easeOutCubic);
  const ex = exit >= 0 ? seg(t, exit, 0.3, easeInCubic) : 0;
  if (p <= 0 || ex >= 1) return;
  ctx.save();
  ctx.font = FONT(fam, size, wt); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  try { ctx.letterSpacing = tracking + 'px'; } catch (e) { /* noop */ }
  ctx.globalAlpha = alpha * p * (1 - ex);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y + (1 - p) * 24 - ex * 40);
  try { ctx.letterSpacing = '0px'; } catch (e) { /* noop */ }
  ctx.restore();
}

/* ─────────────── fondos y overlays ─────────────── */
function drawBase(t) {
  const g = ctx.createRadialGradient(540, 860, 140, 540, 980, 1520);
  g.addColorStop(0, '#12562c'); g.addColorStop(0.55, '#07331a'); g.addColorStop(1, '#02140a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function backdrop(t, key, alpha) {
  if (alpha <= 0.01 || !BLUR[key]) return;
  drawCover(BLUR[key], 1.08, Math.sin(t * 0.07) * 16, Math.cos(t * 0.05) * 10, alpha);
  ctx.fillStyle = `rgba(3,26,12,${0.55 * Math.min(1, alpha * 3)})`;
  ctx.fillRect(0, 0, W, H);
}
function drawVignette() {
  const g = ctx.createRadialGradient(540, 960, 520, 540, 960, 1380);
  g.addColorStop(0, 'rgba(0,10,4,0)'); g.addColorStop(1, 'rgba(0,10,4,0.52)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawFlashes(t) {
  const hits = [[3.0, 0.85], [5.6, 0.55], [12.15, 0.3], [20.0, 0.7], [27.8, 0.8]];
  let a = 0;
  for (const [ti, ai] of hits) if (t >= ti && t < ti + 0.6) a += ai * Math.exp(-(t - ti) * 5.5);
  if (a < 0.01) return;
  const g = ctx.createRadialGradient(540, 1000, 60, 540, 1000, 1150);
  g.addColorStop(0, `rgba(240,255,220,${a})`); g.addColorStop(1, 'rgba(240,255,220,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/* ─────────────── escenas ─────────────── */
function sceneA(t) {
  backdrop(t, 'plateBun', 0.18);
  drawBurger(t, { silhouette: true });
  drawSteam(t, seg(t, 1.7, 1, easeOutCubic), 1180);
  drawStaticTracked(t, 'THE GRINCH BURGER · NAVIDAD 2026', { y: 190, size: 30, tracking: 7, t0: 0.3, exit: 2.8, alpha: 0.85 });
  drawKinetic(t, 'ESTA NAVIDAD', { y: 430, size: 98, tracking: 8, fill: CREAM, extrude: 7, t0: 0.55, stagger: 0.05, rise: 100, exit: 2.8 });
  drawKinetic(t, 'ALGO TRAVIESO', {
    y: 600, size: 152, tracking: 3, grad: [[0, LIME_A], [0.55, LIME_B], [1, LIME_C]],
    extrude: 12, extrudeColor: '#041f0a', t0: 1.15, stagger: 0.05, rise: 170, exit: 2.85,
  });
  drawScriptLine(t, 'algo se está cocinando…', { y: 1700, size: 72, fill: '#e9ffb0', t0: 1.95, exit: 2.85 });
}

function sceneReveal(t) {
  backdrop(t, 'plateHero', 0.22);
  // rayos giratorios tenues tras el destello
  const rayA = seg(t, 3, 0.3, easeOutCubic) * (1 - seg(t, 3.7, 1.4, easeOutCubic)) * 0.1;
  if (rayA > 0.004) {
    ctx.save(); ctx.translate(540, 1080); ctx.rotate(t * 0.045);
    ctx.fillStyle = `rgba(200,255,150,${rayA})`;
    for (let k = 0; k < 12; k++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(90, -1250); ctx.lineTo(230, -1250); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawBurger(t);
  drawKinetic(t, 'NUNCA LO', { y: 252, size: 108, tracking: 5, fill: CREAM, extrude: 8, t0: 3.35, stagger: 0.045, exit: 5.3 });
  drawKinetic(t, 'PROBASTE', {
    y: 398, size: 156, tracking: 2, grad: [[0, LIME_A], [0.6, LIME_B], [1, LIME_C]],
    extrude: 12, extrudeColor: '#041f0a', t0: 4.3, stagger: 0.05, exit: 5.3,
  });
  drawScriptLine(t, '¡Irresistible!', { y: 1685, size: 158, t0: 4.95, exit: 5.3, stroke: '#fff4de' });
  const sg = ctx.createLinearGradient(0, 1520, 0, 1690);
  sg.addColorStop(0, RED_A); sg.addColorStop(1, RED_B);
  drawScriptLine(t, '¡Irresistible!', { y: 1685, size: 158, t0: 4.95, exit: 5.3, fill: sg });
}

function captionPair(t, script, big, t0, dur = 1.5) {
  drawScriptLine(t, script, { y: 1705, size: 88, fill: '#eaffa8', t0, exit: t0 + dur });
  drawKinetic(t, big, {
    y: 1820, size: 104, tracking: 4, fill: CREAM, extrude: 8,
    t0: t0 + 0.1, stagger: 0.025, dur: 0.4, rise: 90, exit: t0 + dur,
  });
}

function sceneAssembly(t) {
  backdrop(t, 'plateHero', 0.25);
  drawBurger(t);
  drawKinetic(t, 'ASÍ SE ARMA', { y: 200, size: 86, tracking: 6, fill: CREAM, extrude: 6, t0: 6.3, stagger: 0.04, exit: 11.55 });
  drawKinetic(t, 'LA TRAVESURA.', {
    y: 318, size: 112, tracking: 2, grad: [[0, LIME_A], [0.6, LIME_B], [1, LIME_C]],
    extrude: 9, extrudeColor: '#041f0a', t0: 6.55, stagger: 0.04, exit: 11.55,
  });
  const caps = [
    ['a la parrilla', 'CARNE', 7.8, 0.8], ['fundido', 'CHEDDAR', 8.5, 0.95],
    ['crujiente', 'TOCINO', 9.55, 1.0], ['agridulce', 'PEPINILLOS', 10.6, 1.3],
  ];
  for (const [s, b, t0, cd] of caps) if (t >= t0 && t < t0 + cd + 0.3) captionPair(t, s, b, t0, cd);
  // anillo de impacto al cerrar la hamburguesa
  if (t > 12.15 && t < 12.95) {
    const p = (t - 12.15) / 0.8;
    ctx.save(); ctx.globalAlpha = 0.55 * (1 - p);
    ctx.strokeStyle = '#cfff72'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(540, 1520, 120 + p * 460, 34 + p * 130, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function drawLabels(t, states) {
  const fadeIn = seg(t, 13.2, 0.5, easeOutCubic);
  const fadeOut = 1 - seg(t, 17.7, 0.6, easeOutCubic);
  const baseA = fadeIn * fadeOut;
  if (baseA <= 0.01) return;
  ctx.save();
  ctx.font = FONT('Anton', 37); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  states.forEach((st, i) => {
    const L = st.def;
    const a = baseA * seg(t, 13.2 + i * 0.18, 0.4, easeOutCubic) * clamp(st.explode ?? 1);
    if (a <= 0.01 || !st.screenX) return;
    const labelW = ctx.measureText(L.label).width + 44;
    const lx = L.side < 0 ? 58 : W - 58 - labelW;
    const ly = st.screenY - 14;
    const slide = (1 - seg(t, 13.2 + i * 0.18, 0.45, (v) => easeOutBack(v, 1.2))) * L.side * -40;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,32,14,0.78)';
    rr(lx + slide, ly - 30, labelW, 60, 30); ctx.fill();
    ctx.strokeStyle = 'rgba(204,255,114,0.85)'; ctx.lineWidth = 2.5;
    rr(lx + slide, ly - 30, labelW, 60, 30); ctx.stroke();
    ctx.fillStyle = '#eaffa8';
    ctx.fillText(L.label, lx + slide + labelW / 2, ly + 2);
    const edgeX = L.side < 0 ? lx + slide + labelW : lx + slide;
    const targetX = st.screenX + (L.side < 0 ? -1 : 1) * st.screenW * 0.4;
    ctx.strokeStyle = 'rgba(234,255,168,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(edgeX, ly); ctx.lineTo(targetX, st.screenY - 8); ctx.stroke();
    ctx.fillStyle = '#eaffa8';
    ctx.beginPath(); ctx.arc(targetX, st.screenY - 8, 8, 0, TAU); ctx.fill();
  });
  ctx.restore();
}

function sceneExploded(t) {
  backdrop(t, 'plateBun', 0.35);
  // palabra fantasma gigante en parallax
  ctx.save();
  ctx.font = FONT('Anton', 300); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.10 * seg(t, 12.75, 0.8, easeOutCubic);
  ctx.strokeStyle = '#cfff72'; ctx.lineWidth = 2;
  ctx.strokeText('CAPA POR CAPA', 540 + Math.sin(t * 0.12) * 46, 1010);
  ctx.restore();
  const states = drawBurger(t);
  drawLabels(t, states);
}

/* ── Escena D: macros vivos (placa con cámara + recorte en primer plano) ── */
const MACROS = [
  { plate: 'plateCheese', cut: 'cheese', script: 'fundido', big: 'CHEDDAR', t0: 20.0, dw: 730, tx: 325, ty: 1140, rot: -0.10 },
  { plate: 'platePatty', cut: 'patty', script: 'a la parrilla', big: 'CARNE', t0: 21.95, dw: 810, tx: 310, ty: 1110, rot: 0.05 },
  { plate: 'plateBacon', cut: 'bacon', script: 'crujiente', big: 'TOCINO', t0: 23.9, dw: 830, tx: 340, ty: 1110, rot: -0.14 },
  { plate: 'plateSauce', cut: 'lettuce', script: 'cremosa', big: 'SALSA VERDE', t0: 25.85, dw: 790, tx: 330, ty: 1075, rot: 0.12 },
];
const MACRO_DUR = 1.95;
function drawSauceSwirl(t, segDef, pIn) {
  const cx = segDef.tx, cy = segDef.ty;
  const turns = Math.PI * 4.4, pts = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * turns - Math.PI / 2;
    const r = 24 + (i / 90) * 400;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72]);
  }
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  const drawP = seg(t, segDef.t0 + 0.25, 1.15, easeInOutCubic);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash([total * drawP, total]);
  ctx.strokeStyle = 'rgba(18,60,10,0.55)'; ctx.lineWidth = 56;
  path(); ctx.save(); ctx.translate(0, 14); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = '#5cb81f'; ctx.lineWidth = 46; path(); ctx.stroke();
  ctx.strokeStyle = '#a5e364'; ctx.lineWidth = 17;
  ctx.save(); ctx.translate(-5, -7); path(); ctx.stroke(); ctx.restore();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.5 * pIn;
  ctx.fillStyle = '#c9ff8f';
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 1, r = 120 + i * 42;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, 7 + (i % 3) * 3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function sceneMacros(t) {
  for (const segDef of MACROS) {
    const lt = t - segDef.t0;
    if (lt < -0.3 || lt > MACRO_DUR + 0.3) continue;
    const p = clamp(lt / MACRO_DUR);
    const alpha = seg(t, segDef.t0, 0.28, easeOutCubic) * (1 - seg(t, segDef.t0 + MACRO_DUR - 0.26, 0.26, easeInCubic));
    if (alpha <= 0.01) continue;
    ctx.save(); ctx.globalAlpha = alpha;
    drawCover(IMGS[segDef.plate], 1.13 + 0.22 * p, lerp(-46, 46, p), lerp(34, -34, p), 1);
    // viñetas cinematográficas superior/inferior
    ctx.fillStyle = vGradient(0, 520, [[0, 'rgba(2,18,7,0.72)'], [1, 'rgba(2,18,7,0)']]); ctx.fillRect(0, 0, W, 520);
    ctx.fillStyle = vGradient(1400, H, [[0, 'rgba(2,18,7,0)'], [1, 'rgba(2,18,7,0.82)']]); ctx.fillRect(0, 1400, W, H - 1400);
    const pIn = seg(t, segDef.t0, 0.7, easeOutCubic);
    if (segDef.cut === 'sauce') {
      drawSauceSwirl(t, segDef, pIn);
    } else {
      const img = IMGS[segDef.cut];
      const ex = segDef.tx + 560, ey = segDef.ty + 700;
      const x = lerp(ex, segDef.tx, pIn) + Math.sin(t * 1.6) * 12 * pIn;
      const y = lerp(ey, segDef.ty, pIn) + Math.sin(t * 1.25) * 14 * pIn;
      const rot = lerp(0.5, segDef.rot, pIn) + Math.sin(t * 0.9) * 0.03 * pIn;
      const squashF = segDef.cut === 'cheese' ? 0.55 : segDef.cut === 'patty' ? 0.8 : segDef.cut === 'lettuce' ? 0.85 : 0.7;
      const wNow = segDef.dw * (0.8 + 0.2 * pIn);
      drawLayerImg(SIL[segDef.cut], x, y + 30, wNow, squashF, rot, 0.4 * pIn);
      drawLayerImg(img, x, y, wNow, squashF, rot, pIn);
    }
    drawSteam(t, 0.8 * pIn, 1150);
    ctx.restore();
    // rótulos (fuera del fade de la placa para que entren por su cuenta)
    drawStaticTracked(t, 'THE GRINCH BURGER', { y: 150, size: 30, tracking: 8, t0: segDef.t0 + 0.1, exit: segDef.t0 + MACRO_DUR - 0.3, alpha: 0.8 });
    drawScriptLine(t, segDef.script, { y: 1505, size: 98, fill: '#eaffa8', t0: segDef.t0 + 0.3, exit: segDef.t0 + MACRO_DUR - 0.32 });
    drawKinetic(t, segDef.big, {
      y: 1685, size: segDef.big.length > 7 ? 132 : 168, tracking: 3,
      grad: [[0, '#fff3c4'], [0.55, '#ffd159'], [1, '#e07f12']], extrude: 12, extrudeColor: '#2a1202',
      t0: segDef.t0 + 0.28, stagger: segDef.big.length > 7 ? 0.026 : 0.045, dur: 0.45, rise: 120, exit: segDef.t0 + MACRO_DUR - 0.32,
    });
  }
}

/* ── Hero final ── */
function drawBadge(t, x, y, r) {
  const p = seg(t, CUE.badge, 0.55, (v) => easeOutElastic(v));
  if (p <= 0.01) return;
  const wob = Math.exp(-Math.max(0, t - CUE.badge - 0.3) * 6) * Math.sin(Math.max(0, t - CUE.badge - 0.3) * 22) * 0.06;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.18 + wob); ctx.scale(Math.max(0.02, p), Math.max(0.02, p));
  ctx.beginPath();
  const spikes = 28;
  for (let k = 0; k <= spikes * 2; k++) {
    const a = (k / (spikes * 2)) * TAU;
    const rad = r * (k % 2 ? 0.9 : 1.0);
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#c8102e'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#7d0719'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, TAU);
  ctx.lineWidth = 6; ctx.strokeStyle = '#ffe9c9'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9c9';
  ctx.font = FONT('Anton', r * 0.38);
  ctx.fillText('EDICIÓN', 0, -r * 0.16);
  ctx.font = FONT('Anton', r * 0.44);
  ctx.fillText('LIMITADA', 0, r * 0.24);
  ctx.restore();
}
function drawCTA(t) {
  const p = Math.min(seg(t, CUE.cta, 0.7, (v) => easeOutElastic(v)), 1.08);
  if (p <= 0.01) return;
  const beat = t > CUE.cta + 1 ? Math.pow(Math.max(0, Math.cos((t - 34.1) * Math.PI * 2)), 6) * 0.04 : 0;
  const w = 560, h = 118, x = 540, y = 1832;
  ctx.save();
  ctx.translate(x, y); ctx.scale(p * (1 + beat), p * (1 + beat)); ctx.translate(-x, -y);
  const g = ctx.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  g.addColorStop(0, '#8fe01d'); g.addColorStop(0.55, '#57a30d'); g.addColorStop(1, '#2f7a06');
  rr(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#eaffa8'; ctx.stroke();
  // brillo que barre
  const shineX = ((t - CUE.cta) % 1.9) / 1.9;
  if (shineX < 0.55) {
    ctx.save(); rr(x - w / 2, y - h / 2, w, h, h / 2); ctx.clip();
    const bx = x - w / 2 + shineX * w * 1.9;
    const sg = ctx.createLinearGradient(bx - 90, 0, bx + 90, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(bx - 90, y - h / 2, 180, h);
    ctx.restore();
  }
  ctx.font = FONT('Anton', 66); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = '3px'; } catch (e) { /* noop */ }
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(4,40,8,0.55)'; ctx.lineJoin = 'round';
  ctx.strokeText('¡PÍDELA YA!', x, y + 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('¡PÍDELA YA!', x, y + 6);
  try { ctx.letterSpacing = '0px'; } catch (e) { /* noop */ }
  ctx.restore();
}
function drawHat(t) {
  const p = seg(t, CUE.hat, 0.7, (v) => easeOutBack(v, 1.6));
  if (p <= 0.01) return;
  const g = groupAt(t);
  const topDef = LAYERS[LAYERS.length - 1];
  const hx = W / 2 + g.dx + (695 - 540) * g.s;
  const topY = topDef.cy - topDef.h / 2 + 34;
  const hy = H / 2 + g.dy + (topY - 960) * g.s;
  ctx.save();
  ctx.translate(hx, hy + (1 - Math.min(p, 1)) * -150);
  ctx.rotate(-0.32); ctx.scale(Math.max(0.02, p), Math.max(0.02, p));
  const S = 1.05; ctx.scale(S, S);
  // cono rojo caído
  ctx.beginPath();
  ctx.moveTo(-165, -12);
  ctx.quadraticCurveTo(-60, -210, 150, -225);
  ctx.quadraticCurveTo(238, -232, 252, -160);
  ctx.quadraticCurveTo(190, -105, 175, -12);
  ctx.closePath();
  ctx.fillStyle = '#d1112f'; ctx.fill();
  ctx.strokeStyle = '#8d0a20'; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-120, -40); ctx.quadraticCurveTo(-30, -175, 120, -195);
  ctx.strokeStyle = 'rgba(255,120,130,0.65)'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke();
  // pompón
  ctx.beginPath(); ctx.arc(252, -158, 36, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
  // ala blanca
  rr(-182, -26, 364, 56, 28);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#c9cfc4'; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}
function sceneHero(t) {
  backdrop(t, 'plateHero', 0.35);
  const glowA = seg(t, 27.8, 0.7, easeOutCubic) * 0.5;
  const glow = ctx.createRadialGradient(540, 1180, 80, 540, 1180, 980);
  glow.addColorStop(0, `rgba(160,255,110,${glowA})`); glow.addColorStop(1, 'rgba(160,255,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  drawBurger(t);
  drawKinetic(t, 'THE', { y: 318, size: 56, fam: 'Montserrat', wt: 800, tracking: 34, fill: CREAM, t0: CUE.the, stagger: 0.06, rise: 60 });
  drawKinetic(t, 'GRINCH', {
    y: 548, size: 238, tracking: 6, grad: [[0, LIME_A], [0.55, LIME_B], [1, LIME_C]],
    extrude: 17, extrudeColor: '#041f0a', t0: CUE.title, stagger: 0.06, dur: 0.6, rise: 170,
  });
  drawKinetic(t, 'BURGER', { y: 712, size: 168, tracking: 10, fill: CREAM, extrude: 11, extrudeColor: '#052b0e', t0: CUE.burgerWord, stagger: 0.05, rise: 120 });
  // filete luminoso bajo el título
  const lp = seg(t, 29.9, 0.55, easeOutCubic);
  if (lp > 0) {
    ctx.save(); ctx.globalAlpha = lp;
    ctx.strokeStyle = '#cfff72'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(540 - 330 * lp, 762); ctx.lineTo(540 + 330 * lp, 762); ctx.stroke();
    ctx.fillStyle = '#ffd159';
    ctx.save(); ctx.translate(540, 762); ctx.rotate(Math.PI / 4); ctx.fillRect(-13, -13, 26, 26); ctx.restore();
    ctx.restore();
  }
  drawKinetic(t, 'EL BOCADO MÁS INESPERADO', { y: 1722, size: 57, tracking: 2, fill: CREAM, extrude: 5, t0: CUE.tagline1, stagger: 0.018, dur: 0.4, rise: 60 });
  drawBadge(t, 898, 602, 100);
  drawCTA(t);
}

/* ─────────────── frame maestro ─────────────── */
function draw(t) {
  ctx.setTransform(captureScale, 0, 0, captureScale, 0, 0);
  drawBase(t);
  if (t < 3) sceneA(t);
  else if (t < 5.6) sceneReveal(t);
  else if (t < 12.75) sceneAssembly(t);
  else if (t < 20) sceneExploded(t);
  else if (t < 27.8) sceneMacros(t);
  else sceneHero(t);
  drawSteam(t, t >= 5.6 && t < 12.75 ? 0.35 : 0, 1300);
  drawSnow(t, snowAlphaAt(t));
  if ((t >= 3 && t < 5.6) || t >= 27.8) drawSparks(t, t >= 27.8 ? 0.85 : 0.6);
  if (t >= 27.8) drawConfetti(t - 27.8, seg(t, 27.8, 0.8, easeOutCubic) * 0.9);
  drawFlashes(t);
  drawVignette();
}

/* ─────────────── audio: banda + voces ─────────────── */
let actx = null, musicBuf = null, voiceBufs = [], masterGain = null;
let started = false, playFrom = 0, playStartCtx = 0, liveSrcs = [], muted = false, mixedCache = null;

async function ensureBuffers() {
  if (musicBuf) return;
  musicBuf = await renderSoundtrack(44100);
  const off = new OfflineAudioContext(2, 44100, 44100);
  voiceBufs = await Promise.all(VOICES.map(async (v) => {
    const r = await fetch(v.src);
    return off.decodeAudioData(await r.arrayBuffer());
  }));
}
function scheduleAll(ac, master, mg, t0, fromT) {
  const srcs = [];
  const ms = ac.createBufferSource(); ms.buffer = musicBuf; ms.connect(mg); ms.start(t0, fromT); srcs.push(ms);
  VOICES.forEach((v, i) => {
    const buf = voiceBufs[i];
    if (!buf || v.at < fromT) return;
    const s = t0 + (v.at - fromT), e = s + buf.duration;
    mg.gain.setValueAtTime(0.8, Math.max(t0, s - 0.06));
    mg.gain.linearRampToValueAtTime(0.42, s + 0.05);
    mg.gain.setValueAtTime(0.42, Math.max(s + 0.06, e - 0.25));
    mg.gain.linearRampToValueAtTime(0.8, e + 0.05);
    const vs = ac.createBufferSource(); vs.buffer = buf;
    const vg = ac.createGain(); vg.gain.value = 0.95;
    vs.connect(vg); vg.connect(master); vs.start(s); srcs.push(vs);
  });
  return srcs;
}
function stopLive() { liveSrcs.forEach((s) => { try { s.stop(); } catch (e) { /* noop */ } }); liveSrcs = []; }
function startPlayback(fromT = 0) {
  stopLive();
  const t0 = actx.currentTime + 0.08;
  masterGain = actx.createGain(); masterGain.gain.value = muted ? 0 : 0.9;
  const comp = actx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18;
  masterGain.connect(comp); comp.connect(actx.destination);
  const mg = actx.createGain(); mg.gain.value = 0.8; mg.connect(masterGain);
  liveSrcs = scheduleAll(actx, masterGain, mg, t0, fromT);
  playStartCtx = t0; playFrom = fromT; started = true;
}
const clockT = () => (started ? clamp(playFrom + (actx.currentTime - playStartCtx), 0, DURATION) : frameT);

async function renderMix() {
  if (mixedCache) return mixedCache;
  await ensureBuffers();
  const sr = 44100;
  const oc = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr);
  const master = oc.createGain(); master.gain.value = 0.9;
  const comp = oc.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18;
  master.connect(comp); comp.connect(oc.destination);
  const mg = oc.createGain(); mg.gain.value = 0.8; mg.connect(master);
  scheduleAll(oc, master, mg, 0, 0);
  mixedCache = await oc.startRendering();
  return mixedCache;
}
function bufStats(buf) {
  if (!buf) return null;
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  let peak = 0, sum = 0, nan = 0, n = 0;
  for (let i = 0; i < L.length; i += 13) {
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    sum += L[i] * L[i] + R[i] * R[i]; n++;
    if (!isFinite(L[i]) || !isFinite(R[i])) nan++;
  }
  return { dur: +buf.duration.toFixed(2), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / Math.max(1, n * 2)).toFixed(3), nan };
}
function wavBase64(buf) {
  const nCh = 2, sr = buf.sampleRate, len = buf.length;
  const bytes = 44 + len * nCh * 2;
  const ab = new ArrayBuffer(bytes), v = new DataView(ab);
  const wstr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); v.setUint32(4, bytes - 8, true); wstr(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nCh, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nCh * 2, true); v.setUint16(32, nCh * 2, true); v.setUint16(34, 16, true);
  wstr(36, 'data'); v.setUint32(40, len * nCh * 2, true);
  const chans = [buf.getChannelData(0), buf.getChannelData(1)];
  let off = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < nCh; c++) {
      const s = clamp(chans[c][i], -1, 1);
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true); off += 2;
    }
  }
  const u8 = new Uint8Array(ab);
  let bin = '';
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
}

/* ─────────────── interfaz y arranque ─────────────── */
const loaderEl = $('loader'), barEl = $('bar'), msgEl = $('msg');
const playBtn = $('playBtn'), controlsEl = $('controls'), progressFill = $('progressFill');
let paused = false;

async function boot() {
  fitCanvas();
  try { await loadFonts(); } catch (e) { console.warn('fuentes', e); }
  await loadImages((p) => { barEl.style.transform = `scaleX(${p})`; });
  barEl.style.transform = 'scaleX(1)';
  for (const k of Object.keys(IMGS)) {
    SIL[k] = makeSil(IMGS[k], 'rgba(0,0,0,1)');
    SIL_DARK[k] = makeSil(IMGS[k], 'rgba(3,22,9,1)');
    if (k.startsWith('plate')) BLUR[k] = makeBlurred(IMGS[k]);
  }
  computeSlots();
  draw(frameT);
  loaderEl.classList.add('hide');
  setTimeout(() => loaderEl.remove(), 700);
  if (!seekMode) {
    playBtn.hidden = false;
    controlsEl.hidden = false;
    playBtn.addEventListener('click', onPlay);
    $('replayBtn').addEventListener('click', () => { if (actx) { actx.resume(); paused = false; $('pauseBtn').textContent = '⏸'; startPlayback(0); } else onPlay(); });
    $('soundBtn').addEventListener('click', (ev) => {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
      ev.currentTarget.textContent = muted ? '🔇' : '🔊';
    });
    $('pauseBtn').addEventListener('click', async (ev) => {
      if (!actx) return;
      paused = !paused;
      if (paused) await actx.suspend(); else await actx.resume();
      ev.currentTarget.textContent = paused ? '▶' : '⏸';
    });
    requestAnimationFrame(tick);
  }
  window.__pro = {
    ready: true,
    duration: DURATION,
    drawAt(t) { frameT = t; draw(t); },
    renderAt(t) { frameT = t; draw(t); },
    setScale(s) { captureScale = s; fitCanvas(); draw(frameT); },
    audioStats: async () => {
      await ensureBuffers();
      const mixed = await renderMix();
      return { music: bufStats(musicBuf), mixed: bufStats(mixed), voices: voiceBufs.map((b) => +b.duration.toFixed(2)) };
    },
    renderMixWAV: async () => {
      const mixed = await renderMix();
      return { wav: wavBase64(mixed), stats: bufStats(mixed) };
    },
  };
}
async function onPlay() {
  if (!actx) {
    playBtn.disabled = true;
    const label = playBtn.firstChild;
    if (label) label.textContent = 'Preparando el sonido… ';
    actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 });
    try { await ensureBuffers(); } catch (e) { console.warn('audio', e); }
  }
  await actx.resume();
  playBtn.style.display = 'none';
  startPlayback(0);
}
function tick() {
  const t = clockT();
  draw(t);
  progressFill.style.transform = `scaleX(${clamp(t / DURATION)})`;
  if (started && t >= DURATION - 0.02 && !seekMode) {
    started = false; stopLive();
    frameT = DURATION - 0.02;
    playBtn.style.display = '';
    playBtn.disabled = false;
    if (playBtn.firstChild) playBtn.firstChild.textContent = '↺ Ver de nuevo ';
  }
  requestAnimationFrame(tick);
}
boot().catch((e) => { console.error(e); msgEl.textContent = 'Algo salió mal cargando el anuncio.'; });
