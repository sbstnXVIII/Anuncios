// THE GRINCH BURGER — motor principal: carga, calidad adaptativa, reloj, sonido y bucle de render.
import * as THREE from 'three';
import { createBurger } from './food/burger.js';
import { createEnvironment, createLights } from './gfx/env.js';
import { createPost } from './gfx/post.js';
import { createBackground } from './decor/background.js';
import { createStage } from './show/stage.js';
import { createTypography } from './show/typography.js';
import { createDirector } from './show/director.js';
import { DURATION, W, H } from './show/cues.js';
import { loadFonts, Sprite2D } from './type/textkit.js';
import { createAudio } from './audio/player.js';
import { HERO_IMG_SRC, FESTIVE_BG_SRC } from './assets.js';
import { clamp, smooth } from './core/util.js';

const $ = (id) => document.getElementById(id);
const stageEl = $('stage'), canvas = $('gl'), soundBtn = $('sound'), replayBtn = $('replay');
const loader = $('loader'), bar = $('bar'), msg = $('msg'), controls = $('controls');
const params = new URLSearchParams(location.search);

// cede el hilo para pintar la barra de carga (también con la pestaña oculta)
const breathe = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });
const progress = async (p) => { bar.style.transform = `scaleX(${p})`; await breathe(); };

const TIERS = {
  high: { maxH: 1920, minH: 1440, samples: 4, taps: 30, shadow: 2048 },
  mid: { maxH: 1600, minH: 960, samples: 4, taps: 20, shadow: 1536 },
  low: { maxH: 960, minH: 640, samples: 0, taps: 12, shadow: 1024 },
};
function pickQuality(renderer) {
  if (TIERS[params.get('q')]) return TIERS[params.get('q')];
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return TIERS.low;
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return mobile ? TIERS.mid : TIERS.high;
}

async function boot() {
  const audio = createAudio();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (err) {
    msg.textContent = 'Este anuncio necesita WebGL 2. Ábrelo en un navegador actualizado.';
    throw err;
  }
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const quality = pickQuality(renderer);
  let post = null, pixelScale = 1, scale = 1;

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const margin = vw / vh > 0.75 ? Math.min(22, vh * 0.025) : 0;
    let h = vh - margin * 2, w = (h * 9) / 16;
    if (w > vw) { w = vw; h = (w * 16) / 9; }
    stageEl.style.width = `${w}px`;
    stageEl.style.height = `${h}px`;
    stageEl.classList.toggle('framed', margin > 0);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const target = THREE.MathUtils.clamp(h * dpr, quality.minH, quality.maxH);
    const bh = Math.round((params.has('hd') ? H : target * scale) / 2) * 2;
    const bw = Math.round((bh * 9) / 16);
    renderer.setSize(bw, bh, false);
    post?.setSize(bw, bh);
    pixelScale = bh / H;
    placeControls(vw, vh, w, h);
  }

  // controles: a un lado en escritorio, debajo en móvil; solo encima si no hay más sitio
  function placeControls(vw, vh, w, h) {
    const side = (vw - w) / 2, under = (vh - h) / 2;
    const st = controls.style;
    st.left = st.right = st.top = st.bottom = '';
    if (side >= 190) {
      controls.className = 'side';
      st.left = `${(vw + w) / 2 + 16}px`; st.bottom = `${under + 8}px`;
      st.alignItems = 'flex-start';
    } else if (under >= 50) {
      controls.className = 'below';
      st.left = '0'; st.right = '0'; st.bottom = `${Math.max(6, under / 2 - 19)}px`; st.justifyContent = 'center';
      st.alignItems = 'center';
    } else {
      controls.className = 'inside';
      st.right = `${(vw - w) / 2 + 6}px`; st.top = `${under + 5}px`;
      st.alignItems = 'center';
    }
    if (controls.className !== 'below') st.justifyContent = '';
  }
  resize();

  await progress(0.06);
  await loadFonts();
  // fotografía del hero + fondo festivo (data URI en el build; sin asset, manda el 3D)
  const loadImg = (src) => new Promise((res) => {
    if (!src) return res(null);
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
  const [heroImg, bgImg] = await Promise.all([loadImg(HERO_IMG_SRC), loadImg(FESTIVE_BG_SRC)]);
  const useHero = !!heroImg && !params.has('nohero');
  await progress(0.12);

  const scene = new THREE.Scene();
  const burger = await createBurger(renderer, (p) => progress(0.12 + p * 0.6));
  scene.add(burger.group);
  scene.environment = createEnvironment(renderer);
  const lights = createLights(scene);
  lights.key.shadow.mapSize.set(quality.shadow, quality.shadow);

  const bg = createBackground();
  const back = new THREE.Scene(), front = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, W / H, 0.5, 140);
  const ortho = new THREE.OrthographicCamera(0, W, H, 0, -100, 100);
  const set3d = createStage(scene);
  const typo = createTypography(back, front);

  // ───── capa fotográfica del acto 5: fondo festivo + hero recortado (match-cut a los 19,05 s) ─────
  let heroSprite = null, bgSprite = null;
  if (bgImg) {
    const c = document.createElement('canvas');
    c.width = 810; c.height = 1440;
    const g = c.getContext('2d');
    g.scale(0.75, 0.75);
    const s = Math.max(1080 / bgImg.naturalWidth, 1920 / bgImg.naturalHeight);
    g.drawImage(bgImg, (1080 - bgImg.naturalWidth * s) / 2, (1920 - bgImg.naturalHeight * s) / 2, bgImg.naturalWidth * s, bgImg.naturalHeight * s);
    bgSprite = new Sprite2D(c, 1080, 1920, { layer: back, order: 2 });
  }
  if (useHero) {
    const DW = 1024, DH = 1000, RS = 1.15;
    const c = document.createElement('canvas');
    c.width = Math.ceil(DW * RS); c.height = Math.ceil(DH * RS);
    const g = c.getContext('2d');
    g.scale(RS, RS);
    // sombra suave bajo el producto
    g.save();
    g.translate(DW / 2, 924);
    g.scale(1, 0.15);
    const rg = g.createRadialGradient(0, 0, 40, 0, 0, 380);
    rg.addColorStop(0, 'rgba(10,0,2,0.5)');
    rg.addColorStop(0.65, 'rgba(10,0,2,0.28)');
    rg.addColorStop(1, 'rgba(10,0,2,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(0, 0, 380, 0, Math.PI * 2); g.fill();
    g.restore();
    const s = Math.min(1004 / heroImg.naturalWidth, 896 / heroImg.naturalHeight);
    const dw = heroImg.naturalWidth * s, dh = heroImg.naturalHeight * s;
    g.drawImage(heroImg, (DW - dw) / 2, 6, dw, dh);
    heroSprite = new Sprite2D(c, DW, DH, { layer: front, order: 44 });
  }

  function updateHeroPhoto(t) {
    if (bgSprite) bgSprite.set(540, 960, { o: 0.92 * smooth(18.0, 19.3, t) });
    if (!heroSprite) return;
    const on = t >= 19.05;
    burger.group.visible = !on; // match-cut: el 3D cede el hero a la fotografía
    if (!on) { heroSprite.hide(); return; }
    const p = clamp((t - 19.05) / 0.55);
    const back = 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);
    const s = (0.95 + 0.05 * back) * (p >= 1 ? 1 + Math.sin(t * 1.25) * 0.006 : 1);
    const shine = t > 20.8 ? (((t - 20.8) % 3.4) / 0.85) * 1.9 - 0.45 : -1;
    heroSprite.set(540 + Math.sin(t * 0.8) * 4, 1046 + (p >= 1 ? Math.sin(t * 1.25) * 7 : 0), { s, o: clamp(p * 3), shine });
  }
  await progress(0.8);

  post = createPost(renderer, { bg: bg.scene, back, scene, camera, ortho }, { samples: quality.samples, taps: quality.taps });
  resize();
  const director = createDirector({ renderer, scene, camera, burger, lights, bg, post });

  function renderAt(t) {
    director.update(t);
    set3d.update(t, pixelScale);
    scene.updateMatrixWorld();
    typo.update(t, { burger, camera });
    updateHeroPhoto(t);
    post.render();
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(front, ortho);
    renderer.autoClear = true;
  }

  // precalienta shaders y texturas en los momentos clave para evitar tirones
  const warm = [0.8, 3.6, 8.3, 12.6, 17.2, 18.4, 23.3];
  for (let i = 0; i < warm.length; i++) {
    renderAt(warm[i]);
    await progress(0.8 + (0.16 * (i + 1)) / warm.length);
  }
  await audio.ready;
  await progress(1);

  // ───────── reloj y controles ─────────
  let frames = 0;
  let t0 = performance.now(), paused = false, pausedAt = 0, useAudio = false, userPaused = false;
  const clock = () => (paused ? pausedAt : useAudio ? audio.time() : (performance.now() - t0) / 1000);
  function playFrom(t) {
    paused = false; userPaused = false;
    if (useAudio) { audio.resume(); audio.play(t); }
    else t0 = performance.now() - t * 1000;
  }
  function pause() { pausedAt = clock(); paused = true; audio.suspend(); }
  function resume() {
    if (!paused) return;
    paused = false;
    if (useAudio) audio.resume();
    else t0 = performance.now() - pausedAt * 1000;
  }
  function syncUI() {
    const on = useAudio && !audio.muted;
    soundBtn.classList.toggle('playing', on);
    soundBtn.classList.toggle('invite', !useAudio);
    soundBtn.classList.toggle('compact', useAudio);
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.setAttribute('aria-label', on ? 'Silenciar' : 'Activar sonido');
    soundBtn.title = on ? 'Silenciar (M)' : 'Activar sonido (M)';
  }
  async function enableSound() {
    const unlocked = audio.unlock(); // debe invocarse dentro del gesto
    if (!(await unlocked) || !(await audio.ready)) return;
    useAudio = true;
    audio.setMuted(false);
    playFrom(0); // el anuncio arranca de nuevo, ahora con banda sonora
    syncUI();
  }
  function toggleSound() {
    if (!useAudio) { enableSound(); return; }
    audio.setMuted(!audio.muted);
    syncUI();
  }

  soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });
  replayBtn.addEventListener('click', (e) => { e.stopPropagation(); playFrom(0); });
  stageEl.addEventListener('click', () => { if (!useAudio) enableSound(); else if (clock() > DURATION - 0.5) playFrom(0); });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'm') toggleSound();
    else if (k === 'r') playFrom(0);
    else if (k === ' ') { e.preventDefault(); if (paused) { userPaused = false; resume(); } else { userPaused = true; pause(); } }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!paused) pause(); }
    else if (!userPaused) resume();
  });
  window.addEventListener('resize', () => { resize(); renderAt(clock()); });

  // ganchos para revisión fotograma a fotograma
  window.__grinch = { renderAt, audio, ready: true, duration: DURATION, clock, state: () => ({ paused, useAudio, frames }) };

  loader.classList.add('gone');
  setTimeout(() => loader.remove(), 700);
  if (params.has('still')) { renderAt(Number(params.get('t') || 0)); return; }

  // arranque: con sonido si el navegador lo permite; si no, en silencio con la invitación
  if (await audio.unlock()) useAudio = true;
  playFrom(Number(params.get('t') || 0));
  syncUI();

  let last = performance.now();
  const samples = [];
  let drops = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = now - last;
    last = now;
    if (document.hidden) return;
    const t = clock();
    renderAt(t);
    frames++;
    replayBtn.classList.toggle('show', t >= 24.2);
    // si el equipo no llega a ~30 fps, reduce resolución (máximo dos escalones)
    if (!paused && dt < 400 && drops < 2) {
      samples.push(dt);
      if (samples.length >= 60) {
        samples.sort((a, b) => a - b);
        if (samples[30] > 33) { drops++; scale *= 0.8; quality.minH *= 0.8; resize(); }
        samples.length = 0;
      }
    }
  }
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  if (msg) msg.textContent = 'No se pudo iniciar el anuncio. Recarga la página.';
});
