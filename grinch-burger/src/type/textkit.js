// Sprites 2D en coordenadas de diseño (1080×1920) + renderizado de tipografía en canvas.
import * as THREE from 'three';
import { FONT_DATA } from './fonts.gen.js';
import { createNoise, mulberry32, TAU } from '../core/util.js';
import { W, H } from '../show/cues.js';

export async function loadFonts() {
  await Promise.all(FONT_DATA.map(async (f) => {
    const bin = atob(f.data);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const face = new FontFace(f.family, buf.buffer, { weight: String(f.weight) });
    await face.load();
    document.fonts.add(face);
  }));
}

export const RES = 1.15; // resolución de textura respecto al diseño

const GEO = new THREE.PlaneGeometry(1, 1);
const spriteVS = /* glsl */ `
  varying vec2 vUv; uniform vec2 uOffset;
  void main(){ vUv = uv + uOffset; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const spriteFS = /* glsl */ `
  uniform sampler2D map; uniform float uOpacity, uShine, uFlash, uReveal; uniform vec3 uTint;
  varying vec2 vUv;
  void main(){
    vec4 c = texture2D(map, vUv);
    float a = c.a * uOpacity;
    if (uReveal < 0.999) a *= 1.0 - smoothstep(uReveal*1.25 - 0.12, uReveal*1.25, vUv.x*0.8 + (1.0-vUv.y)*0.2);
    if (a < 0.003) discard;
    vec3 col = c.rgb * uTint;
    if (uShine > -0.9 && uShine < 1.9) {
      float s = vUv.x + (vUv.y - 0.5)*0.35 - uShine;
      col += vec3(1.0, 0.93, 0.7) * (exp(-s*s*160.0)*0.75 + exp(-s*s*18.0)*0.12);
    }
    col = mix(col, vec3(1.0), uFlash);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

export class Sprite2D {
  constructor(canvas, w, h, { layer, order = 0, repeat = false } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    if (repeat) tex.wrapS = THREE.RepeatWrapping;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, uOpacity: { value: 1 }, uShine: { value: -1 }, uFlash: { value: 0 }, uReveal: { value: 1 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uOffset: { value: new THREE.Vector2() },
      },
      vertexShader: spriteVS,
      fragmentShader: spriteFS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(GEO, this.material);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.w = w; this.h = h;
    this.x = W / 2; this.y = H / 2;
    this.mesh.visible = false;
    if (layer) layer.add(this.mesh);
  }
  /** coloca el centro en (x,y) del diseño */
  set(x, y, { s = 1, sx = s, sy = s, rot = 0, o = 1, shine = -1, flash = 0, reveal = 1 } = {}) {
    const m = this.mesh;
    m.visible = o > 0.002 && sx !== 0 && sy !== 0;
    if (!m.visible) return this;
    m.position.set(x, H - y, 0);
    m.scale.set(this.w * sx, this.h * sy, 1);
    m.rotation.z = -rot;
    const u = this.material.uniforms;
    u.uOpacity.value = Math.min(1, o);
    u.uShine.value = shine;
    u.uFlash.value = flash;
    u.uReveal.value = reveal;
    return this;
  }
  hide() { this.mesh.visible = false; return this; }
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  return c;
}

/** canvas en unidades de diseño → sprite */
export function drawSprite(w, h, draw, opts) {
  const c = makeCanvas(w * RES, h * RES);
  const g = c.getContext('2d');
  g.scale(RES, RES);
  draw(g, w, h);
  return new Sprite2D(c, w, h, opts);
}

const measureCtx = makeCanvas(8, 8).getContext('2d');
export function fontString(st) { return `${st.weight || 400} ${st.size}px "${st.family}"`; }

export function measure(text, st) {
  measureCtx.font = fontString(st);
  const tr = st.tracking || 0;
  return measureCtx.measureText(text).width + tr * Math.max(0, [...text].length - 1);
}

function drawChars(g, text, x, y, st, mode) {
  const tr = st.tracking || 0;
  if (!tr) { g[mode](text, x, y); return; }
  const chars = [...text];
  let acc = '';
  chars.forEach((ch, i) => {
    g[mode](ch, x + g.measureText(acc).width + tr * i, y);
    acc += ch;
  });
}

function makeFill(g, st, y0, y1) {
  if (Array.isArray(st.fill)) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    st.fill.forEach(([o, c]) => gr.addColorStop(o, c));
    return gr;
  }
  return st.fill || '#fff';
}

/** dibuja texto estilizado; devuelve métricas en unidades de diseño */
export function styledTextCanvas(text, st) {
  const size = st.size;
  const tw = measure(text, st);
  const ext = st.extrude || 0;
  const sw = st.strokeWidth || 0;
  const pad = Math.ceil(sw + 26 + (st.snow ? size * 0.08 : 0) + (st.glow ? 30 : 0));
  const asc = size * (st.ascent || 0.95), desc = size * (st.descent || 0.3);
  const w = tw + pad * 2 + ext * 0.4;
  const h = asc + desc + pad * 2 + ext;
  const c = makeCanvas(w * RES, h * RES);
  const g = c.getContext('2d');
  g.scale(RES, RES);
  g.font = fontString(st);
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.miterLimit = 2;
  const x = pad, y = pad + asc;

  if (st.shadow !== null) {
    g.save();
    g.shadowColor = st.shadow?.color || 'rgba(0,0,0,0.45)';
    g.shadowBlur = (st.shadow?.blur ?? 22) * RES;
    g.shadowOffsetY = (st.shadow?.y ?? 10) * RES;
    g.fillStyle = st.extrudeColor || 'rgba(0,0,0,0.35)';
    g.strokeStyle = st.extrudeColor || 'rgba(0,0,0,0.35)';
    g.lineWidth = sw * 2;
    if (sw) drawChars(g, text, x, y + ext, st, 'strokeText');
    drawChars(g, text, x, y + ext, st, 'fillText');
    g.restore();
  }
  if (ext) {
    g.fillStyle = st.extrudeColor || '#000';
    g.strokeStyle = st.extrudeColor || '#000';
    g.lineWidth = sw * 2;
    for (let i = ext; i > 0; i -= 1) {
      if (sw) drawChars(g, text, x + i * 0.18, y + i, st, 'strokeText');
      drawChars(g, text, x + i * 0.18, y + i, st, 'fillText');
    }
  }
  if (sw) {
    g.strokeStyle = st.stroke || '#000';
    g.lineWidth = sw * 2;
    drawChars(g, text, x, y, st, 'strokeText');
  }
  g.fillStyle = makeFill(g, st, y - size * 0.8, y + size * 0.05);
  drawChars(g, text, x, y, st, 'fillText');

  if (st.gloss) {
    const m = makeCanvas(c.width, c.height);
    const mg = m.getContext('2d');
    mg.scale(RES, RES);
    mg.font = g.font; mg.fillStyle = '#fff';
    drawChars(mg, text, x, y, st, 'fillText');
    mg.globalCompositeOperation = 'source-in';
    const gr = mg.createLinearGradient(0, y - size * 0.8, 0, y - size * 0.35);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0.0)');
    mg.fillStyle = gr;
    mg.fillRect(0, 0, w, h);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(m, 0, 0); g.restore();
  }
  if (st.snow) addSnow(g, c, text, x, y, st);
  return { canvas: c, w, h, textW: tw, pad, asc, desc, baseX: x, baseY: y };
}

function addSnow(g, target, text, x, y, st) {
  const m = makeCanvas(target.width, target.height);
  const mg = m.getContext('2d');
  mg.scale(RES, RES);
  mg.font = fontString(st); mg.fillStyle = '#fff'; mg.textBaseline = 'alphabetic';
  drawChars(mg, text, x, y, st, 'fillText');
  const data = mg.getImageData(0, 0, m.width, m.height).data;
  const noise = createNoise(text.length * 13 + 5);
  const capTop = (y - st.size * 0.82) * RES;
  const pts = [];
  const step = Math.max(2, Math.round(3 * RES));
  for (let px = 0; px < m.width; px += step) {
    for (let py = 0; py < m.height; py++) {
      if (data[(py * m.width + px) * 4 + 3] > 140) {
        const depth = (py - capTop) / (st.size * RES);
        if (depth < 0.34) pts.push([px / RES, py / RES, Math.max(0.35, 1 - depth * 2.2)]);
        break;
      }
    }
  }
  const T = st.size * 0.055;
  const puff = (dy, color, k) => {
    g.fillStyle = color;
    for (const [px, py, amt] of pts) {
      const r = Math.max(1.2, T * amt * (0.62 + 0.55 * noise(px * 0.035, py * 0.02)) * k);
      g.beginPath();
      g.arc(px, py + dy + r * 0.25, r, 0, TAU);
      g.fill();
    }
  };
  puff(T * 0.42, 'rgba(120,170,205,0.55)', 1.0);
  puff(0, '#eef7ff', 1.0);
  puff(-T * 0.18, '#ffffff', 0.68);
}

export function textSprite(text, st, opts) {
  const m = styledTextCanvas(text, st);
  const s = new Sprite2D(m.canvas, m.w, m.h, opts);
  s.m = m;
  // desplazamiento del centro óptico (mitad de la altura de mayúscula) respecto al centro del canvas
  s.cy = m.baseY - st.size * (st.capRatio || 0.36) - m.h / 2;
  s.cx = m.baseX + m.textW / 2 - m.w / 2;
  return s;
}

/** sprite por letra para animación individual; posiciones relativas al centro de la palabra */
export function letterSprites(text, st, opts) {
  const chars = [...text];
  const total = measure(text, st);
  const tr = st.tracking || 0;
  let acc = '';
  const out = [];
  chars.forEach((ch, i) => {
    const offset = measure(acc, { ...st, tracking: 0 }) + tr * i;
    acc += ch;
    if (ch === ' ') return;
    const s = textSprite(ch, st, opts);
    const chW = measure(ch, { ...st, tracking: 0 });
    out.push({ sprite: s, x: offset + chW / 2 - total / 2, index: i });
  });
  return { letters: out, width: total };
}

// ---------- Elementos gráficos ----------
export function santaHat(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  const red = g.createLinearGradient(-50, -80, 60, 20);
  red.addColorStop(0, '#ff3b30'); red.addColorStop(0.55, '#d0121d'); red.addColorStop(1, '#7d030b');
  g.fillStyle = red;
  g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 12; g.shadowOffsetY = 6;
  g.beginPath();
  g.moveTo(-52, 12);
  g.bezierCurveTo(-44, -40, -16, -82, 22, -76);
  g.bezierCurveTo(52, -70, 66, -40, 74, -6);
  g.bezierCurveTo(70, -2, 64, -2, 60, -4);
  g.bezierCurveTo(50, -30, 40, -44, 24, -46);
  g.bezierCurveTo(36, -26, 46, -8, 52, 12);
  g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(120,0,10,0.6)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-8, -50); g.quadraticCurveTo(14, -60, 30, -48); g.stroke();
  const fur = (cx, cy, r, seed) => {
    const rand = mulberry32(seed);
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU, d = rand() * r;
      g.fillStyle = rand() > 0.3 ? '#fffdf8' : '#e4e9f2';
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, r * (0.28 + rand() * 0.22), 0, TAU); g.fill();
    }
  };
  g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = '#f7f8fb';
  g.beginPath(); g.roundRect(-64, 4, 128, 28, 14); g.fill();
  g.shadowColor = 'transparent';
  for (let k = 0; k < 9; k++) fur(-56 + k * 14, 18, 11, 100 + k);
  fur(73, -2, 17, 7);
  g.restore();
}

export function sparkleSprite(size, color, opts) {
  return drawSprite(size, size, (g, w) => {
    const c = w / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, color); gr.addColorStop(0.18, color); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = 0.35; g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.55, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.moveTo(c + Math.cos(a) * c, c + Math.sin(a) * c);
      g.quadraticCurveTo(c, c, c + Math.cos(a + Math.PI / 2) * c * 0.12, c + Math.sin(a + Math.PI / 2) * c * 0.12);
      g.lineTo(c, c);
      g.lineTo(c + Math.cos(a - Math.PI / 2) * c * 0.12, c + Math.sin(a - Math.PI / 2) * c * 0.12);
      g.quadraticCurveTo(c, c, c + Math.cos(a) * c, c + Math.sin(a) * c);
    }
    g.fill();
    g.beginPath(); g.arc(c, c, c * 0.1, 0, TAU); g.fillStyle = '#fff'; g.fill();
  }, opts);
}

export function snowflakePath(g, r, lw) {
  g.lineWidth = lw; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.save(); g.rotate((i * Math.PI) / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    for (const [k, len] of [[0.42, 0.28], [0.68, 0.2]]) {
      g.moveTo(0, -r * k); g.lineTo(r * len * 0.8, -r * k - r * len * 0.7);
      g.moveTo(0, -r * k); g.lineTo(-r * len * 0.8, -r * k - r * len * 0.7);
    }
    g.stroke(); g.restore();
  }
}

export function badgeSprite(opts) {
  const S = 270;
  return drawSprite(S, S, (g) => {
    const c = S / 2;
    g.translate(c, c);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
    g.fillStyle = '#fff1d0';
    g.beginPath();
    for (let i = 0; i <= 56; i++) {
      const a = (i / 56) * TAU;
      const r = i % 2 ? 126 : 116;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#0f5a27'; g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, 106, 0, TAU); g.stroke();
    g.beginPath(); g.arc(0, 0, 70, 0, TAU); g.lineWidth = 3; g.stroke();
    g.fillStyle = '#0f5a27';
    g.font = '800 21px "Montserrat"';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const ring = (text, start, dir, radius) => {
      const chars = [...text];
      const widths = chars.map((ch) => g.measureText(ch).width + 2.6);
      const total = widths.reduce((a, b) => a + b, 0) / radius;
      let a = start - (dir * total) / 2;
      chars.forEach((ch, i) => {
        a += (dir * widths[i]) / radius / 2;
        g.save(); g.rotate(a); g.translate(0, -radius * dir); g.fillText(ch, 0, 0); g.restore();
        a += (dir * widths[i]) / radius / 2;
      });
    };
    ring('LIMITED EDITION', 0, 1, 88);
    ring('CHRISTMAS 2026', 0, -1, 88);
    g.fillStyle = '#c1121f';
    for (const a of [-Math.PI / 2, Math.PI / 2]) { g.save(); g.rotate(a); star(g, 0, -88, 8); g.restore(); }
    g.font = '400 62px "Luckiest Guy"';
    g.fillStyle = '#c1121f';
    g.fillText('NEW!', 2, 8);
  }, opts);
}

export function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

export function ctaSprite(opts) {
  const w = 700, h = 170;
  return drawSprite(w, h, (g) => {
    const pw = 640, ph = 122, x = (w - pw) / 2, y = 18;
    g.shadowColor = 'rgba(40,0,0,0.5)'; g.shadowBlur = 26; g.shadowOffsetY = 14;
    g.fillStyle = '#7a0a12';
    g.beginPath(); g.roundRect(x, y + 10, pw, ph, ph / 2); g.fill();
    g.shadowColor = 'transparent';
    const gr = g.createLinearGradient(0, y, 0, y + ph);
    gr.addColorStop(0, '#ff3a3f'); gr.addColorStop(0.5, '#de1724'); gr.addColorStop(1, '#b90d18');
    g.fillStyle = gr;
    g.beginPath(); g.roundRect(x, y, pw, ph, ph / 2); g.fill();
    g.strokeStyle = '#ffd36a'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(x + 9, y + 9, pw - 18, ph - 18, ph / 2 - 9); g.stroke();
    const hi = g.createLinearGradient(0, y + 12, 0, y + ph * 0.45);
    hi.addColorStop(0, 'rgba(255,255,255,0.35)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hi;
    g.beginPath(); g.roundRect(x + 24, y + 15, pw - 48, ph * 0.36, 30); g.fill();
    g.font = '400 70px "Luckiest Guy"';
    g.textBaseline = 'middle'; g.textAlign = 'left';
    const text = 'GET YOURS NOW!';
    const tw = g.measureText(text).width;
    const tx = x + (pw - tw - 56) / 2, ty = y + ph / 2 + 6;
    g.fillStyle = 'rgba(80,0,0,0.55)'; g.fillText(text, tx + 3, ty + 5);
    g.fillStyle = '#fff7e6'; g.fillText(text, tx, ty);
    g.strokeStyle = '#fff7e6'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    const ax = tx + tw + 22, ay = y + ph / 2;
    g.beginPath(); g.moveTo(ax, ay - 18); g.lineTo(ax + 24, ay); g.lineTo(ax, ay + 18); g.stroke();
  }, opts);
}

export function ribbonSprite(text, opts) {
  const w = 760, h = 190;
  return drawSprite(w, h, (g) => {
    const x0 = 80, x1 = w - 80, y0 = 30, y1 = 150;
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 18; g.shadowOffsetY = 10;
    const tail = (dir) => {
      const sx = dir < 0 ? x0 + 26 : x1 - 26;
      const ex = dir < 0 ? 10 : w - 10;
      g.fillStyle = '#0a3d1a';
      g.beginPath();
      g.moveTo(sx, y0 + 26); g.lineTo(ex, y0 + 26); g.lineTo(ex - dir * 44, (y0 + y1) / 2 + 22);
      g.lineTo(ex, y1 + 22); g.lineTo(sx, y1 + 22); g.closePath(); g.fill();
    };
    tail(-1); tail(1);
    g.shadowColor = 'transparent';
    g.fillStyle = '#06260f';
    g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0 + 26, y1 + 22); g.lineTo(x0 + 26, y1); g.fill();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - 26, y1 + 22); g.lineTo(x1 - 26, y1); g.fill();
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#1d8a3a'); gr.addColorStop(1, '#0d5a24');
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.shadowColor = 'transparent';
    g.setLineDash([16, 10]); g.strokeStyle = '#ffd36a'; g.lineWidth = 4;
    g.strokeRect(x0 + 13, y0 + 12, x1 - x0 - 26, y1 - y0 - 24);
    g.setLineDash([]);
    g.font = '400 100px "Anton"';
    g.textBaseline = 'middle'; g.textAlign = 'left';
    const tr = 26;
    const chars = [...text];
    const total = chars.reduce((a, ch) => a + g.measureText(ch).width + tr, -tr);
    let x = w / 2 - total / 2;
    for (const ch of chars) {
      g.fillStyle = '#06260f'; g.fillText(ch, x + 3, (y0 + y1) / 2 + 10);
      g.fillStyle = '#fff4de'; g.fillText(ch, x, (y0 + y1) / 2 + 5);
      x += g.measureText(ch).width + tr;
    }
  }, opts);
}

export function tickerSprite(bg, fg, accent, opts) {
  const unit = 'THE GRINCH BURGER  ★  LIMITED EDITION  ★  ';
  const st = { family: 'Anton', size: 47, tracking: 3 };
  const uw = measure(unit, st);
  const reps = Math.ceil(2200 / uw);
  const w = uw * reps, h = 80;
  const c = makeCanvas(2048, Math.round(h * (2048 / w)));
  const g = c.getContext('2d');
  g.scale(2048 / w, 2048 / w);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4);
  g.font = fontString(st); g.textBaseline = 'middle'; g.fillStyle = fg;
  for (let r = 0; r < reps; r++) drawChars(g, unit, r * uw, h / 2 + 4, st, 'fillText');
  const s = new Sprite2D(c, w, h, { ...opts, repeat: true });
  return s;
}

export function blobSprite(kind, opts) {
  const S = 620;
  return drawSprite(S, S, (g) => {
    const rand = mulberry32(kind * 31 + 3);
    const noise = createNoise(kind * 7 + 1);
    const R = (a) => 250 + noise(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0) * 75;
    const cx = S / 2, cy = S / 2;
    const path = (k) => {
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const a = (i / 80) * TAU;
        g.lineTo(cx + Math.cos(a) * R(a) * k, cy + Math.sin(a) * R(a) * k);
      }
      g.closePath();
    };
    const gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#2a9a3e'); gr.addColorStop(1, '#0a4a1d');
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 30;
    g.fillStyle = gr; path(1); g.fill();
    g.shadowColor = 'transparent';
    g.save(); path(1); g.clip();
    g.strokeStyle = 'rgba(150,230,90,0.13)'; g.lineWidth = 16;
    for (let k = -S; k < S * 2; k += 48) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k - S, S); g.stroke(); }
    g.restore();
    g.strokeStyle = '#fff4de'; g.lineWidth = 6; g.lineCap = 'round';
    g.setLineDash([46, 26, 8, 30]);
    path(1.09); g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffd36a';
    for (let i = 0; i < 7; i++) {
      const a = rand() * TAU, d = rand() * 170;
      star(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 7 + rand() * 9);
    }
  }, opts);
}

export function snowDriftSprite(opts) {
  const w = 1200, h = 380;
  return drawSprite(w, h, (g) => {
    const noise = createNoise(99);
    const rand = mulberry32(5);
    const top = (x, base, amp, k) => base + Math.sin(x * 0.0065 + k) * amp + noise(x * 0.008, k, 0) * amp * 0.7;
    const layer = (base, amp, k, c1, c2) => {
      const gr = g.createLinearGradient(0, base - amp, 0, h);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, top(x, base, amp, k));
      g.lineTo(w, h); g.fill();
    };
    g.shadowColor = 'rgba(60,0,10,0.35)'; g.shadowBlur = 30; g.shadowOffsetY = -6;
    layer(92, 34, 1.2, '#f3f8ff', '#b9cfe8');
    layer(150, 28, 4.0, '#ffffff', '#d5e4f5');
    g.shadowColor = 'transparent';
    for (let i = 0; i < 420; i++) {
      const x = rand() * w, y = 120 + rand() * (h - 130);
      g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.95)' : 'rgba(150,190,230,0.5)';
      g.beginPath(); g.arc(x, y, rand() * 2.4, 0, TAU); g.fill();
    }
  }, opts);
}

export function doodleSprite(kind, opts) {
  return drawSprite(160, 160, (g) => {
    g.translate(80, 80);
    g.strokeStyle = '#fff4de'; g.lineWidth = 9; g.lineCap = 'round';
    if (kind === 0) {
      for (const a of [-0.7, 0, 0.7]) { g.beginPath(); g.moveTo(Math.sin(a) * 26, -Math.cos(a) * 26); g.lineTo(Math.sin(a) * 62, -Math.cos(a) * 62); g.stroke(); }
    } else if (kind === 1) {
      g.beginPath(); g.moveTo(-58, 6);
      for (let x = -58; x <= 58; x += 4) g.lineTo(x, Math.sin(x * 0.11) * 16);
      g.stroke();
    } else if (kind === 2) {
      g.fillStyle = '#ffd36a'; star(g, 0, 0, 52);
    } else {
      snowflakePath(g, 62, 7);
    }
  }, opts);
}

export function captionSprite(script, big, opts) {
  const sStyle = { family: 'Yellowtail', size: 92, fill: '#ffd36a', shadow: { blur: 20, y: 6, color: 'rgba(0,0,0,0.7)' }, extrudeColor: 'rgba(0,0,0,0.25)' };
  let size = 190;
  while (measure(big, { family: 'Anton', size }) > 960) size -= 6;
  const bStyle = { family: 'Anton', size, fill: [[0, '#fffaf0'], [1, '#f2e3bf']], extrude: 12, extrudeColor: '#0b3815', strokeWidth: 0, tracking: 2 };
  return { script: textSprite(script, sStyle, opts), big: textSprite(big, bStyle, opts) };
}

export function labelSprite(text, opts) {
  const st = { family: 'Montserrat', weight: 800, size: 30, tracking: 2.5, fill: '#fff6e0', shadow: { blur: 14, y: 3, color: 'rgba(0,0,0,0.85)' }, extrudeColor: 'rgba(0,0,0,0.0)' };
  const lines = text.split('|');
  const widths = lines.map((l) => measure(l, st));
  const w = Math.max(...widths) + 40, h = lines.length * 38 + 30;
  const s = drawSprite(w, h, (g) => {
    g.font = fontString(st);
    g.fillStyle = st.fill;
    g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 12;
    lines.forEach((l, i) => drawChars(g, l, (w - widths[i]) / 2, 40 + i * 37, st, 'fillText'));
  }, opts);
  s.textW = Math.max(...widths);
  return s;
}

export function lineSprite(opts) {
  return drawSprite(64, 8, (g) => { g.fillStyle = '#e7ff9a'; g.beginPath(); g.roundRect(0, 2, 64, 4, 2); g.fill(); }, opts);
}

export function dotSprite(opts) {
  return drawSprite(36, 36, (g) => {
    g.fillStyle = 'rgba(200,255,90,0.35)'; g.beginPath(); g.arc(18, 18, 17, 0, TAU); g.fill();
    g.fillStyle = '#f4ffd0'; g.beginPath(); g.arc(18, 18, 8, 0, TAU); g.fill();
  }, opts);
}
